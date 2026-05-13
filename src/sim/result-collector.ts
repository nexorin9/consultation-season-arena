/**
 * 仿真结果收集器
 * 收集仿真过程中的各类指标
 */

import type {
  ConsultationRequest,
  ConsultationResponse,
  DepartmentStats,
  SimulationEvent,
  RequestStatus,
  Urgency
} from '../types/index.js';

/**
 * 等待时间统计
 */
export interface WaitingTimeStats {
  min: number;
  max: number;
  avg: number;
  median: number;
  percentile95: number;
  count: number;
}

/**
 * 通过率统计
 */
export interface CompletionRateStats {
  total: number;
  completed: number;
  failed: number;
  timeout: number;
  cancelled: number;
  rate: number;
}

/**
 * 超时率统计
 */
export interface TimeoutStats {
  total: number;
  timeout: number;
  rate: number;
  avgWaitingTimeBeforeTimeout: number;
}

/**
 * 科室汇总统计
 */
export interface DepartmentSummary {
  deptId: string;
  deptName: string;
  waitingTime: WaitingTimeStats;
  completionRate: CompletionRateStats;
  timeout: TimeoutStats;
  urgencyBreakdown: Map<Urgency, { total: number; completed: number; rate: number }>;
}

/**
 * 全局统计摘要
 */
export interface GlobalSummary {
  totalRequests: number;
  totalDepartments: number;
  avgWaitingTime: number;
  avgCompletionRate: number;
  avgTimeoutRate: number;
  topPerformer: string | null;
  worstPerformer: string | null;
}

/**
 * 结果收集器类
 */
export class ResultCollector {
  private requests: ConsultationRequest[];
  private responses: Map<string, ConsultationResponse>;
  private eventLog: SimulationEvent[];
  private departmentSummaries: Map<string, DepartmentSummary>;
  private waitingTimes: Map<string, number[]>;  // deptId -> waiting times array
  private completionRates: Map<string, { total: number; completed: number }>;
  private timeoutRates: Map<string, { total: number; timeout: number }>;

  constructor(
    requests: ConsultationRequest[],
    responses: ConsultationResponse[],
    eventLog: SimulationEvent[]
  ) {
    this.requests = requests;
    this.responses = new Map(responses.map(r => [r.requestId, r]));
    this.eventLog = eventLog;
    this.departmentSummaries = new Map();
    this.waitingTimes = new Map();
    this.completionRates = new Map();
    this.timeoutRates = new Map();

    // 初始化科室统计
    this.initializeStats();
  }

  /**
   * 初始化统计结构
   */
  private initializeStats(): void {
    const deptIds = new Set<string>();

    // 从请求中收集所有科室ID
    for (const request of this.requests) {
      deptIds.add(request.targetDeptId);
      deptIds.add(request.requestingDeptId);
    }

    // 初始化每个科室的统计结构
    for (const deptId of deptIds) {
      this.waitingTimes.set(deptId, []);
      this.completionRates.set(deptId, { total: 0, completed: 0 });
      this.timeoutRates.set(deptId, { total: 0, timeout: 0 });

      this.departmentSummaries.set(deptId, {
        deptId,
        deptName: deptId,  // 稍后填充实际名称
        waitingTime: this.createEmptyWaitingTimeStats(),
        completionRate: this.createEmptyCompletionRateStats(),
        timeout: this.createEmptyTimeoutStats(),
        urgencyBreakdown: new Map()
      });
    }
  }

  /**
   * 创建空的等待时间统计
   */
  private createEmptyWaitingTimeStats(): WaitingTimeStats {
    return {
      min: 0,
      max: 0,
      avg: 0,
      median: 0,
      percentile95: 0,
      count: 0
    };
  }

  /**
   * 创建空的通过率统计
   */
  private createEmptyCompletionRateStats(): CompletionRateStats {
    return {
      total: 0,
      completed: 0,
      failed: 0,
      timeout: 0,
      cancelled: 0,
      rate: 0
    };
  }

  /**
   * 创建空的超时率统计
   */
  private createEmptyTimeoutStats(): TimeoutStats {
    return {
      total: 0,
      timeout: 0,
      rate: 0,
      avgWaitingTimeBeforeTimeout: 0
    };
  }

  /**
   * 收集仿真结果
   */
  collect(): Map<string, DepartmentSummary> {
    this.processEventLog();
    this.calculateWaitingTimes();
    this.calculateCompletionRates();
    this.calculateTimeoutRates();

    return this.departmentSummaries;
  }

  /**
   * 处理事件日志，提取关键数据
   */
  private processEventLog(): void {
    // 按请求ID分组事件
    const eventsByRequest = new Map<string, SimulationEvent[]>();

    for (const event of this.eventLog) {
      const requestId = this.extractRequestId(event);
      if (requestId) {
        if (!eventsByRequest.has(requestId)) {
          eventsByRequest.set(requestId, []);
        }
        eventsByRequest.get(requestId)!.push(event);
      }
    }

    // 分析每个请求的事件序列
    for (const [requestId, events] of eventsByRequest) {
      const request = this.requests.find(r => r.id === requestId);
      if (!request) continue;

      const deptId = request.targetDeptId;
      const response = this.responses.get(requestId);

      // 计算等待时间
      const assignedEvent = events.find(e => e.type === 'request_assigned');
      const startedEvent = events.find(e => e.type === 'response_started');
      const completedEvent = events.find(e => e.type === 'response_completed');
      const timeoutEvent = events.find(e => e.type === 'request_timeout');

      if (assignedEvent && startedEvent) {
        const assignedTime = assignedEvent.time;
        const startTime = startedEvent.time;
        const waitingTime = startTime - assignedTime;

        const waitingTimes = this.waitingTimes.get(deptId) || [];
        waitingTimes.push(waitingTime);
        this.waitingTimes.set(deptId, waitingTimes);
      }

      // 更新完成率
      const completionRate = this.completionRates.get(deptId) || { total: 0, completed: 0 };
      completionRate.total++;

      if (completedEvent) {
        completionRate.completed++;
      }

      this.completionRates.set(deptId, completionRate);

      // 更新超时率
      const timeoutRate = this.timeoutRates.get(deptId) || { total: 0, timeout: 0 };
      timeoutRate.total++;

      if (timeoutEvent) {
        timeoutRate.timeout++;
      }

      this.timeoutRates.set(deptId, timeoutRate);
    }
  }

  /**
   * 计算等待时间统计
   */
  private calculateWaitingTimes(): void {
    for (const [deptId, times] of this.waitingTimes) {
      if (times.length === 0) continue;

      const sorted = [...times].sort((a, b) => a - b);
      const sum = sorted.reduce((a, b) => a + b, 0);

      const summary = this.departmentSummaries.get(deptId);
      if (!summary) continue;

      summary.waitingTime = {
        min: sorted[0],
        max: sorted[sorted.length - 1],
        avg: sum / sorted.length,
        median: this.percentile(sorted, 50),
        percentile95: this.percentile(sorted, 95),
        count: sorted.length
      };
    }
  }

  /**
   * 计算完成率
   */
  private calculateCompletionRates(): void {
    for (const [deptId, stats] of this.completionRates) {
      const summary = this.departmentSummaries.get(deptId);
      if (!summary) continue;

      summary.completionRate = {
        total: stats.total,
        completed: stats.completed,
        failed: stats.total - stats.completed,
        timeout: 0,  // 稍后填充
        cancelled: 0,
        rate: stats.total > 0 ? stats.completed / stats.total : 0
      };
    }
  }

  /**
   * 计算超时率
   */
  private calculateTimeoutRates(): void {
    for (const [deptId, stats] of this.timeoutRates) {
      const summary = this.departmentSummaries.get(deptId);
      if (!summary) continue;

      summary.timeout = {
        total: stats.total,
        timeout: stats.timeout,
        rate: stats.total > 0 ? stats.timeout / stats.total : 0,
        avgWaitingTimeBeforeTimeout: 0  // 简化实现
      };
    }
  }

  /**
   * 计算百分位数
   */
  private percentile(sortedArray: number[], p: number): number {
    if (sortedArray.length === 0) return 0;

    const index = (p / 100) * (sortedArray.length - 1);
    const lower = Math.floor(index);
    const upper = Math.ceil(index);

    if (lower === upper) {
      return sortedArray[lower];
    }

    const fraction = index - lower;
    return sortedArray[lower] * (1 - fraction) + sortedArray[upper] * fraction;
  }

  /**
   * 从事件中提取请求ID
   */
  private extractRequestId(event: SimulationEvent): string | null {
    return event.data?.requestId as string || null;
  }

  /**
   * 获取科室汇总
   */
  getDepartmentSummary(deptId: string): DepartmentSummary | undefined {
    return this.departmentSummaries.get(deptId);
  }

  /**
   * 获取所有科室汇总
   */
  getAllSummaries(): Map<string, DepartmentSummary> {
    return this.departmentSummaries;
  }

  /**
   * 计算全局统计摘要
   */
  calculateGlobalSummary(): GlobalSummary {
    const allSummaries = Array.from(this.departmentSummaries.values());

    let totalRequests = 0;
    let totalWaitingTime = 0;
    let totalCompleted = 0;
    let totalTimeout = 0;
    let bestAvgWaitingTime = Infinity;
    let worstAvgWaitingTime = -Infinity;
    let topPerformer: string | null = null;
    let worstPerformer: string | null = null;

    for (const summary of allSummaries) {
      totalRequests += summary.completionRate.total;
      totalWaitingTime += summary.waitingTime.avg * summary.waitingTime.count;
      totalCompleted += summary.completionRate.completed;
      totalTimeout += summary.timeout.timeout;

      if (summary.waitingTime.avg > 0 && summary.waitingTime.avg < bestAvgWaitingTime) {
        bestAvgWaitingTime = summary.waitingTime.avg;
        topPerformer = summary.deptId;
      }

      if (summary.waitingTime.avg > worstAvgWaitingTime) {
        worstAvgWaitingTime = summary.waitingTime.avg;
        worstPerformer = summary.deptId;
      }
    }

    return {
      totalRequests,
      totalDepartments: allSummaries.length,
      avgWaitingTime: totalCompleted > 0 ? totalWaitingTime / totalCompleted : 0,
      avgCompletionRate: totalRequests > 0 ? totalCompleted / totalRequests : 0,
      avgTimeoutRate: totalRequests > 0 ? totalTimeout / totalRequests : 0,
      topPerformer,
      worstPerformer
    };
  }

  /**
   * 获取等待时间分布直方图数据
   */
  getWaitingTimeHistogram(deptId: string, bucketCount: number = 10): { bucket: string; count: number }[] {
    const times = this.waitingTimes.get(deptId) || [];
    if (times.length === 0) return [];

    const min = Math.min(...times);
    const max = Math.max(...times);
    const bucketSize = (max - min) / bucketCount || 1;

    const histogram: { bucket: string; count: number }[] = [];

    for (let i = 0; i < bucketCount; i++) {
      const bucketStart = min + i * bucketSize;
      const bucketEnd = bucketStart + bucketSize;
      const bucketLabel = `${Math.round(bucketStart)}-${Math.round(bucketEnd)}`;

      const count = times.filter(t => t >= bucketStart && t < bucketEnd).length;
      histogram.push({ bucket: bucketLabel, count });
    }

    return histogram;
  }

  /**
   * 导出统计数据为 JSON 格式
   */
  exportToJSON(): string {
    const data = {
      departmentSummaries: Object.fromEntries(this.departmentSummaries),
      globalSummary: this.calculateGlobalSummary(),
      exportedAt: new Date().toISOString()
    };

    return JSON.stringify(data, null, 2);
  }

  /**
   * 清除所有收集的数据
   */
  clear(): void {
    this.departmentSummaries.clear();
    this.waitingTimes.clear();
    this.completionRates.clear();
    this.timeoutRates.clear();
  }
}

/**
 * 创建结果收集器
 */
export function createResultCollector(
  requests: ConsultationRequest[],
  responses: ConsultationResponse[],
  eventLog: SimulationEvent[]
): ResultCollector {
  return new ResultCollector(requests, responses, eventLog);
}

export default {
  ResultCollector,
  createResultCollector
};