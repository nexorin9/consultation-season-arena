/**
 * 离散事件仿真引擎
 * 实现多策略推演、事件调度、仿真时钟管理
 */

import type {
  ConsultationRequest,
  Department,
  SimulationConfig,
  SimulationResult,
  SimulationRawData,
  SimulationEvent,
  StrategyType,
  DepartmentStats,
  StrategyComparison,
  StrategyMetrics,
  ParetoPoint,
  GameResult
} from '../types/index.js';
import { EventQueue, EventScheduler } from './event-queue.js';
import { EventFactory } from './event.js';
import { PayoffFunction } from '../game/收益函数.js';
import { StableMatchingSolver } from '../game/stable-matching.js';
import { createStableMatchingSolver } from '../game/stable-matching.js';

/**
 * 仿真状态
 */
export enum SimulationStatus {
  IDLE = 'idle',
  RUNNING = 'running',
  PAUSED = 'paused',
  COMPLETED = 'completed',
  ABORTED = 'aborted'
}

/**
 * 仿真引擎配置
 */
export interface SimulatorConfig {
  speed: number;               // 仿真速度（每真实秒等于多少仿真分钟）
  maxTime: number;             // 最大仿真时间（分钟）
  enableRealTimeOutput: boolean;
  randomSeed?: number;
  strategies: StrategyType[];   // 要测试的策略列表
  enableParetoAnalysis: boolean;
  enableStrategyComparison: boolean;
}

/**
 * 默认仿真引擎配置
 */
export const DEFAULT_SIMULATOR_CONFIG: SimulatorConfig = {
  speed: 60,                   // 1秒 = 60仿真分钟
  maxTime: 1440,              // 最大24小时
  enableRealTimeOutput: false,
  randomSeed: 42,
  strategies: ['aggressive', 'conservative', 'balanced'],
  enableParetoAnalysis: true,
  enableStrategyComparison: true
};

/**
 * 仿真过程中的中间状态
 */
interface SimulationState {
  currentTime: number;        // 仿真时间（分钟）
  eventQueue: EventQueue;
  pendingRequests: Map<string, ConsultationRequest>;
  activeResponses: Map<string, { requestId: string; deptId: string; startTime: number }>;
  departmentLoads: Map<string, number>;
  statistics: DepartmentStatistics;
}

/**
 * 科室统计
 */
interface DepartmentStatistics {
  [deptId: string]: {
    totalRequests: number;
    completedRequests: number;
    timeoutCount: number;
    totalWaitingTime: number;
    totalResponseTime: number;
    responseCount: number;
  };
}

/**
 * 仿真引擎主类
 */
export class SimulationEngine {
  private config: SimulatorConfig;
  private departments: Department[];
  private requests: ConsultationRequest[];
  private state: SimulationState;
  private status: SimulationStatus;
  private eventLog: SimulationEvent[];
  private payoffFunction: PayoffFunction;
  private strategies: StrategyType[];

  constructor(
    departments: Department[],
    requests: ConsultationRequest[],
    config: Partial<SimulatorConfig> = {}
  ) {
    this.config = { ...DEFAULT_SIMULATOR_CONFIG, ...config };
    this.departments = departments;
    this.requests = requests;
    this.eventLog = [];
    this.status = SimulationStatus.IDLE;
    this.payoffFunction = new PayoffFunction();
    this.strategies = this.config.strategies;

    // 初始化仿真状态
    this.state = this.createInitialState();
  }

  /**
   * 创建初始仿真状态
   */
  private createInitialState(): SimulationState {
    const eventQueue = new EventQueue();
    const pendingRequests = new Map<string, ConsultationRequest>();
    const activeResponses = new Map<string, { requestId: string; deptId: string; startTime: number }>();
    const departmentLoads = new Map<string, number>();
    const statistics: DepartmentStatistics = {};

    // 初始化科室负载和统计
    for (const dept of this.departments) {
      departmentLoads.set(dept.id, 0);
      statistics[dept.id] = {
        totalRequests: 0,
        completedRequests: 0,
        timeoutCount: 0,
        totalWaitingTime: 0,
        totalResponseTime: 0,
        responseCount: 0
      };
    }

    // 将所有请求加入待处理队列
    for (const request of this.requests) {
      if (request.status === 'pending') {
        pendingRequests.set(request.id, request);

        // 创建请求创建事件
        const requestCreatedEvent = EventFactory.createRequestCreated(
          request,
          0  // 初始时间为0
        );
        eventQueue.enqueue(requestCreatedEvent);
      }
    }

    return {
      currentTime: 0,
      eventQueue,
      pendingRequests,
      activeResponses,
      departmentLoads,
      statistics
    };
  }

  /**
   * 运行仿真
   */
  async run(onProgress?: (progress: number) => void): Promise<SimulationResult> {
    this.status = SimulationStatus.RUNNING;
    this.eventLog = [];

    // 设置随机种子
    if (this.config.randomSeed !== undefined) {
      this.seedRandom(this.config.randomSeed);
    }

    const startTime = Date.now();
    const maxTime = this.config.maxTime;

    while (this.status === SimulationStatus.RUNNING) {
      // 检查是否到达最大仿真时间
      if (this.state.currentTime >= maxTime) {
        this.status = SimulationStatus.COMPLETED;
        break;
      }

      // 获取下一个事件
      const event = this.state.eventQueue.dequeue();
      if (!event) {
        // 没有更多事件，仿真完成
        this.status = SimulationStatus.COMPLETED;
        break;
      }

      // 更新仿真时间
      this.state.currentTime = event.time;

      // 记录事件日志
      this.eventLog.push(event);

      // 处理事件
      await this.processEvent(event);

      // 进度回调
      if (onProgress && this.config.maxTime > 0) {
        const progress = Math.min(100, (this.state.currentTime / this.config.maxTime) * 100);
        onProgress(progress);
      }

      // 如果启用实时输出，打印事件信息
      if (this.config.enableRealTimeOutput && this.state.currentTime % 60 === 0) {
        this.printProgress();
      }
    }

    // 计算仿真结果
    return this.calculateResult();
  }

  /**
   * 处理单个事件
   */
  private async processEvent(event: SimulationEvent): Promise<void> {
    switch (event.type) {
      case 'request_created':
        await this.handleRequestCreated(event);
        break;
      case 'request_assigned':
        await this.handleRequestAssigned(event);
        break;
      case 'response_started':
        await this.handleResponseStarted(event);
        break;
      case 'response_completed':
        await this.handleResponseCompleted(event);
        break;
      case 'request_timeout':
        await this.handleRequestTimeout(event);
        break;
      case 'strategy_changed':
        await this.handleStrategyChanged(event);
        break;
    }
  }

  /**
   * 处理请求创建事件
   */
  private async handleRequestCreated(event: SimulationEvent): Promise<void> {
    const data = event.data as { requestId: string; targetDeptId: string };
    const request = this.state.pendingRequests.get(data.requestId);
    if (!request) return;

    // 使用稳定匹配算法分配请求
    const solver = createStableMatchingSolver(this.departments, this.requests);
    const matchingResult = solver.solve();

    // 找到匹配的科室
    const matchedPair = matchingResult.matchedPairs.find(p => p.requestId === request.id);
    if (matchedPair) {
      // 创建分配事件
      const assignEvent = EventFactory.createRequestAssigned(
        request.id,
        matchedPair.deptId,
        this.state.currentTime,
        matchedPair.waitingTime
      );
      this.state.eventQueue.enqueue(assignEvent);
    } else {
      // 无法分配，设置超时
      const timeoutEvent = EventFactory.createRequestTimeout(
        request.id,
        null,
        this.state.currentTime + 60,  // 60分钟后超时
        0
      );
      this.state.eventQueue.enqueue(timeoutEvent);
    }
  }

  /**
   * 处理请求分配事件
   */
  private async handleRequestAssigned(event: SimulationEvent): Promise<void> {
    const data = event.data as { requestId: string; targetDeptId: string; waitingTimeEstimate: number };
    const dept = this.departments.find(d => d.id === data.targetDeptId);
    if (!dept) return;

    // 检查科室负载
    const currentLoad = this.state.departmentLoads.get(dept.id) || 0;
    const maxLoad = 5;  // 最大并行处理数

    if (currentLoad >= maxLoad) {
      // 科室繁忙，延迟处理
      const delayEvent = EventFactory.createRequestAssigned(
        data.requestId,
        data.targetDeptId,
        this.state.currentTime + 30,  // 30分钟后重试
        data.waitingTimeEstimate + 30
      );
      this.state.eventQueue.enqueue(delayEvent);
      return;
    }

    // 更新科室负载
    this.state.departmentLoads.set(dept.id, currentLoad + 1);

    // 更新统计
    const stats = this.state.statistics[dept.id];
    stats.totalRequests++;

    // 创建响应开始事件
    const startEvent = EventFactory.createResponseStarted(
      data.requestId,
      dept.id,
      this.state.currentTime,
      60  // 默认处理时间60分钟
    );
    this.state.eventQueue.enqueue(startEvent);
  }

  /**
   * 处理响应开始事件
   */
  private async handleResponseStarted(event: SimulationEvent): Promise<void> {
    const data = event.data as { requestId: string; deptId: string; expectedDuration: number };
    const dept = this.departments.find(d => d.id === data.deptId);
    if (!dept) return;

    // 记录活动响应
    this.state.activeResponses.set(data.requestId, {
      requestId: data.requestId,
      deptId: data.deptId,
      startTime: this.state.currentTime
    });

    // 调度完成事件
    const completionTime = this.state.currentTime + data.expectedDuration;
    const completeEvent = EventFactory.createResponseCompleted(
      data.requestId,
      data.deptId,
      completionTime,
      data.expectedDuration,
      true
    );
    this.state.eventQueue.enqueue(completeEvent);

    // 调度超时检查事件
    const timeoutThreshold = dept.timeoutThreshold;
    if (timeoutThreshold > 0) {
      const timeoutEvent = EventFactory.createRequestTimeout(
        data.requestId,
        data.deptId,
        this.state.currentTime + timeoutThreshold,
        timeoutThreshold
      );
      this.state.eventQueue.enqueue(timeoutEvent);
    }
  }

  /**
   * 处理响应完成事件
   */
  private async handleResponseCompleted(event: SimulationEvent): Promise<void> {
    const data = event.data as { requestId: string; deptId: string; actualDuration: number; success: boolean };

    // 清除活动响应记录
    const activeResponse = this.state.activeResponses.get(data.requestId);
    if (activeResponse) {
      const waitingTime = this.state.currentTime - activeResponse.startTime;
      const stats = this.state.statistics[data.deptId];

      stats.completedRequests++;
      stats.totalWaitingTime += waitingTime;
      stats.totalResponseTime += data.actualDuration;
      stats.responseCount++;

      this.state.activeResponses.delete(data.requestId);

      // 减少科室负载
      const currentLoad = this.state.departmentLoads.get(data.deptId) || 0;
      this.state.departmentLoads.set(data.deptId, Math.max(0, currentLoad - 1));
    }

    // 从待处理请求中移除
    this.state.pendingRequests.delete(data.requestId);
  }

  /**
   * 处理请求超时事件
   */
  private async handleRequestTimeout(event: SimulationEvent): Promise<void> {
    const data = event.data as { requestId: string; deptId: string | null; waitedMinutes: number };

    // 检查请求是否仍在处理中
    if (this.state.pendingRequests.has(data.requestId)) {
      const stats = this.state.statistics[data.deptId || ''];
      if (stats) {
        stats.timeoutCount++;
      }

      // 从待处理中移除
      this.state.pendingRequests.delete(data.requestId);

      // 如果有活动响应，清除它
      if (this.state.activeResponses.has(data.requestId)) {
        this.state.activeResponses.delete(data.requestId);

        // 减少科室负载
        if (data.deptId) {
          const currentLoad = this.state.departmentLoads.get(data.deptId) || 0;
          this.state.departmentLoads.set(data.deptId, Math.max(0, currentLoad - 1));
        }
      }
    }
  }

  /**
   * 处理策略变更事件
   */
  private async handleStrategyChanged(event: SimulationEvent): Promise<void> {
    // 策略变更事件用于日志记录
    // 实际策略切换逻辑在均衡计算器中处理
  }

  /**
   * 计算仿真结果
   */
  private calculateResult(): SimulationResult {
    const departmentStats: DepartmentStats[] = [];
    let totalRequests = 0;
    let completedRequests = 0;
    let totalWaitingTime = 0;
    let totalResponseTime = 0;
    let totalTimeoutCount = 0;

    for (const dept of this.departments) {
      const stats = this.state.statistics[dept.id];
      totalRequests += stats.totalRequests;
      completedRequests += stats.completedRequests;
      totalWaitingTime += stats.totalWaitingTime;
      totalResponseTime += stats.totalResponseTime;
      totalTimeoutCount += stats.timeoutCount;

      departmentStats.push({
        deptId: dept.id,
        totalRequests: stats.totalRequests,
        completedRequests: stats.completedRequests,
        avgWaitingTime: stats.responseCount > 0 ? stats.totalWaitingTime / stats.responseCount : 0,
        avgResponseTime: stats.responseCount > 0 ? stats.totalResponseTime / stats.responseCount : 0,
        timeoutCount: stats.timeoutCount,
        completionRate: stats.totalRequests > 0 ? stats.completedRequests / stats.totalRequests : 0
      });
    }

    // 计算策略对比
    const strategyComparison = this.calculateStrategyComparison();

    // 计算 Pareto 前沿
    const paretoFront = this.calculateParetoFront();

    return {
      id: this.generateId(),
      seasonId: '',  // 稍后填充
      simulationDate: new Date().toISOString(),
      totalRequests,
      completedRequests,
      avgWaitingTime: completedRequests > 0 ? totalWaitingTime / completedRequests : 0,
      avgResponseTime: completedRequests > 0 ? totalResponseTime / completedRequests : 0,
      timeoutRate: totalRequests > 0 ? totalTimeoutCount / totalRequests : 0,
      paretoFront,
      strategyComparison,
      rawData: {
        requests: this.requests,
        responses: [],  // 稍后填充
        departmentStats,
        eventLog: this.eventLog
      },
      createdAt: new Date().toISOString()
    };
  }

  /**
   * 计算策略对比
   */
  private calculateStrategyComparison(): StrategyComparison {
    const comparison: StrategyComparison = {
      aggressive: this.createEmptyStrategyMetrics(),
      conservative: this.createEmptyStrategyMetrics(),
      balanced: this.createEmptyStrategyMetrics()
    };

    // 基于仿真结果填充策略对比数据
    // 这里简化处理，实际应该运行多次仿真对比不同策略
    for (const [strategy, metrics] of Object.entries(comparison)) {
      const relevantStats = this.state.statistics;
      let totalWaitingTime = 0;
      let totalRequests = 0;
      let totalCompleted = 0;
      let totalTimeout = 0;

      for (const dept of this.departments) {
        if (dept.strategyType === strategy) {
          const stats = relevantStats[dept.id];
          totalWaitingTime += stats.totalWaitingTime;
          totalRequests += stats.totalRequests;
          totalCompleted += stats.completedRequests;
          totalTimeout += stats.timeoutCount;
        }
      }

      metrics.avgWaitingTime = totalCompleted > 0 ? totalWaitingTime / totalCompleted : 0;
      metrics.completionRate = totalRequests > 0 ? totalCompleted / totalRequests : 0;
      metrics.timeoutRate = totalRequests > 0 ? totalTimeout / totalRequests : 0;
      metrics.avgScore = this.calculateAverageScore(strategy as StrategyType);
    }

    return comparison;
  }

  /**
   * 计算 Pareto 前沿
   */
  private calculateParetoFront(): ParetoPoint[] {
    const points: ParetoPoint[] = [];

    for (const dept of this.departments) {
      const stats = this.state.statistics[dept.id];
      const completionRate = stats.totalRequests > 0
        ? stats.completedRequests / stats.totalRequests
        : 0;
      const avgWaitingTime = stats.responseCount > 0
        ? stats.totalWaitingTime / stats.responseCount
        : this.config.maxTime;

      points.push({
        waitingTime: avgWaitingTime,
        completionRate,
        strategy: dept.strategyType,
        deptId: dept.id
      });
    }

    // 提取 Pareto 最优解（最大化完成率，最小化等待时间）
    return this.extractParetoFront(points);
  }

  /**
   * 提取 Pareto 前沿
   */
  private extractParetoFront(points: ParetoPoint[]): ParetoPoint[] {
    const sorted = [...points].sort((a, b) => {
      // 首先按完成率降序
      if (b.completionRate !== a.completionRate) {
        return b.completionRate - a.completionRate;
      }
      // 然后按等待时间升序
      return a.waitingTime - b.waitingTime;
    });

    const paretoFront: ParetoPoint[] = [];
    let maxCompletionRate = -Infinity;

    for (const point of sorted) {
      if (point.completionRate > maxCompletionRate) {
        paretoFront.push(point);
        maxCompletionRate = point.completionRate;
      }
    }

    return paretoFront;
  }

  /**
   * 创建空策略指标
   */
  private createEmptyStrategyMetrics(): StrategyMetrics {
    return {
      avgWaitingTime: 0,
      completionRate: 0,
      timeoutRate: 0,
      avgScore: 0
    };
  }

  /**
   * 计算策略平均分
   */
  private calculateAverageScore(strategy: StrategyType): number {
    const strategyDepts = this.departments.filter(d => d.strategyType === strategy);
    if (strategyDepts.length === 0) return 0;

    let totalScore = 0;
    let count = 0;

    for (const dept of strategyDepts) {
      const stats = this.state.statistics[dept.id];
      if (stats.completedRequests > 0) {
        const avgWaitingTime = stats.totalWaitingTime / stats.completedRequests;
        const completionRate = stats.completedRequests / stats.totalRequests;
        // 简化的评分：完成率 * 100 - 平均等待时间 / 10
        totalScore += completionRate * 100 - avgWaitingTime / 10;
        count++;
      }
    }

    return count > 0 ? totalScore / count : 0;
  }

  /**
   * 获取当前仿真状态
   */
  getStatus(): SimulationStatus {
    return this.status;
  }

  /**
   * 获取当前仿真时间
   */
  getCurrentTime(): number {
    return this.state.currentTime;
  }

  /**
   * 获取事件日志
   */
  getEventLog(): SimulationEvent[] {
    return this.eventLog;
  }

  /**
   * 打印进度
   */
  private printProgress(): void {
    const progress = `T=${this.state.currentTime} | Pending: ${this.state.pendingRequests.size} | Active: ${this.state.activeResponses.size}`;
    console.log(progress);
  }

  /**
   * 设置随机种子
   */
  private seedRandom(seed: number): void {
    // 使用线性同余生成器
    let current = seed;
    Math.random = () => {
      current = (current * 1103515245 + 12345) & 0x7fffffff;
      return current / 0x7fffffff;
    };
  }

  /**
   * 生成唯一ID
   */
  private generateId(): string {
    return `sim_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 暂停仿真
   */
  pause(): void {
    if (this.status === SimulationStatus.RUNNING) {
      this.status = SimulationStatus.PAUSED;
    }
  }

  /**
   * 恢复仿真
   */
  resume(): void {
    if (this.status === SimulationStatus.PAUSED) {
      this.status = SimulationStatus.RUNNING;
    }
  }

  /**
   * 终止仿真
   */
  abort(): void {
    this.status = SimulationStatus.ABORTED;
  }

  /**
   * 重置仿真引擎
   */
  reset(): void {
    this.status = SimulationStatus.IDLE;
    this.state = this.createInitialState();
    this.eventLog = [];
  }
}

/**
 * 创建仿真引擎
 */
export function createSimulationEngine(
  departments: Department[],
  requests: ConsultationRequest[],
  config?: Partial<SimulatorConfig>
): SimulationEngine {
  return new SimulationEngine(departments, requests, config);
}