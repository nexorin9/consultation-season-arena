/**
 * 博弈模型模块
 * 将科室建模为博弈玩家，定义玩家属性和博弈行为
 */

import type {
  Department,
  GamePlayer,
  GameResult,
  StrategyType,
  PayoffMatrix
} from '../types/index.js';
import { PayoffFunction } from './收益函数.js';
import { DEFAULT_STRATEGY_PARAMS } from '../models/department.js';

/**
 * 科室玩家封装
 */
export class DepartmentPlayer implements GamePlayer {
  deptId: string;
  name: string;
  currentStrategy: StrategyType;
  historicalPayoffs: number[];
  equilibriumReached: boolean;
  private payoffHistory: number[] = [];
  private strategyHistory: StrategyType[] = [];

  constructor(dept: Department) {
    this.deptId = dept.id;
    this.name = dept.name;
    this.currentStrategy = dept.strategyType;
    this.historicalPayoffs = [];
    this.equilibriumReached = false;
  }

  /**
   * 更新策略
   */
  updateStrategy(strategy: StrategyType): void {
    if (strategy !== this.currentStrategy) {
      this.strategyHistory.push(this.currentStrategy);
      this.currentStrategy = strategy;
    }
  }

  /**
   * 记录收益
   */
  recordPayoff(payoff: number): void {
    this.payoffHistory.push(payoff);
    this.historicalPayoffs.push(payoff);

    // 保持历史记录不超过100条
    if (this.payoffHistory.length > 100) {
      this.payoffHistory.shift();
    }
  }

  /**
   * 获取平均收益
   */
  getAveragePayoff(): number {
    if (this.payoffHistory.length === 0) return 0;
    const sum = this.payoffHistory.reduce((a, b) => a + b, 0);
    return sum / this.payoffHistory.length;
  }

  /**
   * 获取策略历史
   */
  getStrategyHistory(): StrategyType[] {
    return [...this.strategyHistory];
  }

  /**
   * 检查是否达到均衡
   */
  checkEquilibrium(tolerance: number = 0.01): boolean {
    if (this.payoffHistory.length < 10) return false;

    const recent = this.payoffHistory.slice(-10);
    const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
    const variance = recent.reduce((sum, p) => sum + Math.pow(p - avg, 2), 0) / recent.length;

    // 方差小于容忍度，认为达到均衡
    return variance < tolerance;
  }

  /**
   * 决定是否切换策略（基于收益对比）
   */
  decideStrategySwitch(
    alternativeStrategies: StrategyType[],
    payoffFunction: PayoffFunction,
    currentPayoff: number,
    requests: unknown[]
  ): StrategyType {
    let bestStrategy = this.currentStrategy;
    let bestPayoff = currentPayoff;

    for (const strategy of alternativeStrategies) {
      if (strategy === this.currentStrategy) continue;

      // 计算切换到新策略的预期收益
      let expectedPayoff = currentPayoff;

      // 考虑切换成本
      const switchCost = payoffFunction.calculateStrategySwitchCost(
        this.currentStrategy,
        strategy
      );

      // 简单估计：假设新策略收益为当前收益的1.1倍
      expectedPayoff = currentPayoff * 1.1 - switchCost;

      if (expectedPayoff > bestPayoff) {
        bestPayoff = expectedPayoff;
        bestStrategy = strategy;
      }
    }

    return bestStrategy;
  }
}

/**
 * 博弈游戏管理器
 */
export class GameModel {
  private players: Map<string, DepartmentPlayer> = new Map();
  private payoffFunction: PayoffFunction;
  private maxIterations: number = 100;
  private convergenceThreshold: number = 0.01;

  constructor(config?: { maxIterations?: number; convergenceThreshold?: number }) {
    this.payoffFunction = new PayoffFunction();
    if (config?.maxIterations) this.maxIterations = config.maxIterations;
    if (config?.convergenceThreshold) this.convergenceThreshold = config.convergenceThreshold;
  }

  /**
   * 添加玩家（科室）
   */
  addPlayer(dept: Department): void {
    const player = new DepartmentPlayer(dept);
    this.players.set(dept.id, player);
  }

  /**
   * 批量添加玩家
   */
  addPlayers(departments: Department[]): void {
    for (const dept of departments) {
      this.addPlayer(dept);
    }
  }

  /**
   * 获取玩家
   */
  getPlayer(deptId: string): DepartmentPlayer | undefined {
    return this.players.get(deptId);
  }

  /**
   * 获取所有玩家
   */
  getAllPlayers(): DepartmentPlayer[] {
    return Array.from(this.players.values());
  }

  /**
   * 获取玩家数量
   */
  getPlayerCount(): number {
    return this.players.size;
  }

  /**
   * 执行一轮博弈（每个玩家根据当前状态更新策略）
   */
  runIteration(
    payoffMatrix: Map<string, number[]>,
    requests: unknown[]
  ): GameResult {
    const equilibriumStrategies = new Map<string, StrategyType>();
    let convergenceIteration = 0;

    // 计算每个玩家的收益并决定是否切换策略
    for (const [deptId, player] of this.players) {
      const payoffs = payoffMatrix.get(deptId) || [];
      const avgPayoff = payoffs.length > 0
        ? payoffs.reduce((a, b) => a + b, 0) / payoffs.length
        : 0;

      player.recordPayoff(avgPayoff);

      // 获取其他策略选项
      const alternativeStrategies: StrategyType[] = ['aggressive', 'conservative', 'balanced']
        .filter(s => s !== player.currentStrategy) as StrategyType[];

      // 决定是否切换策略
      const newStrategy = player.decideStrategySwitch(
        alternativeStrategies,
        this.payoffFunction,
        avgPayoff,
        requests
      );

      player.updateStrategy(newStrategy);
      equilibriumStrategies.set(deptId, newStrategy);

      // 检查是否达到均衡
      if (player.checkEquilibrium(this.convergenceThreshold)) {
        player.equilibriumReached = true;
      }
    }

    // 检查所有玩家是否都达到均衡
    const allEquilibrium = Array.from(this.players.values())
      .every(p => p.equilibriumReached);

    if (allEquilibrium) {
      convergenceIteration = this.maxIterations; // 标记为已收敛
    }

    // 计算最终收益
    const finalPayoffs = new Map<string, number>();
    for (const [deptId, player] of this.players) {
      finalPayoffs.set(deptId, player.getAveragePayoff());
    }

    return {
      players: this.getAllPlayers().map(p => ({
        deptId: p.deptId,
        name: p.name,
        currentStrategy: p.currentStrategy,
        historicalPayoffs: p.historicalPayoffs,
        equilibriumReached: p.equilibriumReached
      })),
      equilibriumStrategies,
      convergenceIteration,
      finalPayoffs
    };
  }

  /**
   * 运行多轮博弈直到收敛
   */
  runUntilConvergence(
    payoffMatrix: Map<string, number[]>,
    requests: unknown[]
  ): GameResult {
    let result: GameResult = this.createInitialResult();

    for (let i = 0; i < this.maxIterations; i++) {
      result = this.runIteration(payoffMatrix, requests);

      // 检查是否收敛
      const allEquilibrium = result.players.every(p => p.equilibriumReached);
      if (allEquilibrium) {
        result.convergenceIteration = i + 1;
        break;
      }
    }

    return result;
  }

  /**
   * 创建初始博弈结果
   */
  private createInitialResult(): GameResult {
    const equilibriumStrategies = new Map<string, StrategyType>();
    const finalPayoffs = new Map<string, number>();

    for (const [deptId, player] of this.players) {
      equilibriumStrategies.set(deptId, player.currentStrategy);
      finalPayoffs.set(deptId, 0);
    }

    return {
      players: this.getAllPlayers().map(p => ({
        deptId: p.deptId,
        name: p.name,
        currentStrategy: p.currentStrategy,
        historicalPayoffs: [],
        equilibriumReached: false
      })),
      equilibriumStrategies,
      convergenceIteration: 0,
      finalPayoffs
    };
  }

  /**
   * 计算收益矩阵
   */
  calculatePayoffMatrix(
    requests: unknown[],
    responses: Map<string, unknown>
  ): Map<string, number[]> {
    const payoffMatrix = new Map<string, number[]>();

    for (const [deptId, player] of this.players) {
      const payoffs: number[] = [];

      for (const request of requests as { id: string; targetDeptId: string }[]) {
        if (request.targetDeptId === deptId) {
          const response = responses.get(request.id);
          const waitingMinutes = (response as { waitingTime?: number })?.waitingTime || 0;
          // 简化计算
          payoffs.push(this.payoffFunction.calculateWaitingCost(
            request as never,
            waitingMinutes
          ));
        }
      }

      payoffMatrix.set(deptId, payoffs);
    }

    return payoffMatrix;
  }

  /**
   * 重置博弈状态
   */
  reset(): void {
    for (const player of this.players.values()) {
      player.historicalPayoffs = [];
      player.equilibriumReached = false;
    }
  }

  /**
   * 获取当前策略配置
   */
  getStrategyParams(strategyType: StrategyType) {
    return DEFAULT_STRATEGY_PARAMS[strategyType];
  }
}

/**
 * 博弈观察器 - 用于观察博弈过程
 */
export class GameObserver {
  private history: GameResult[] = [];
  private payoffRecords: Map<string, number[]> = new Map();

  /**
   * 记录博弈结果
   */
  record(result: GameResult): void {
    this.history.push(result);

    // 记录每个玩家的收益历史
    for (const [deptId, payoff] of result.finalPayoffs) {
      if (!this.payoffRecords.has(deptId)) {
        this.payoffRecords.set(deptId, []);
      }
      this.payoffRecords.get(deptId)!.push(payoff);
    }
  }

  /**
   * 获取博弈历史
   */
  getHistory(): GameResult[] {
    return [...this.history];
  }

  /**
   * 获取玩家的收益历史
   */
  getPayoffHistory(deptId: string): number[] {
    return this.payoffRecords.get(deptId) || [];
  }

  /**
   * 获取收敛轮次
   */
  getConvergenceRound(): number {
    for (let i = 0; i < this.history.length; i++) {
      const result = this.history[i];
      if (result.players.every(p => p.equilibriumReached)) {
        return i + 1;
      }
    }
    return -1; // 未收敛
  }

  /**
   * 获取最佳策略
   */
  getBestStrategies(): Map<string, { strategy: StrategyType; avgPayoff: number }> {
    const bestStrategies = new Map<string, { strategy: StrategyType; avgPayoff: number }>();

    for (const result of this.history) {
      for (const player of result.players) {
        const avgPayoff = player.historicalPayoffs.length > 0
          ? player.historicalPayoffs.reduce((a, b) => a + b, 0) / player.historicalPayoffs.length
          : 0;

        const existing = bestStrategies.get(player.deptId);
        if (!existing || avgPayoff > existing.avgPayoff) {
          bestStrategies.set(player.deptId, {
            strategy: player.currentStrategy,
            avgPayoff
          });
        }
      }
    }

    return bestStrategies;
  }

  /**
   * 清除历史记录
   */
  clear(): void {
    this.history = [];
    this.payoffRecords.clear();
  }
}

export default {
  DepartmentPlayer,
  GameModel,
  GameObserver
};