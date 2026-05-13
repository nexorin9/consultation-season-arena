/**
 * 策略对比引擎
 * 实现多策略并行仿真对比，Pareto 前沿计算
 */

import type {
  Department,
  ConsultationRequest,
  StrategyType,
  StrategyMix,
  StrategyMetrics,
  StrategyComparison,
  ParetoPoint,
  SimulationResult,
  DepartmentStats
} from '../types/index.js';
import { SimulationEngine } from '../sim/simulator.js';
import { createResultCollector, ResultCollector } from '../sim/result-collector.js';

/**
 * 策略对比结果
 */
export interface StrategyComparisonResult {
  comparison: StrategyComparison;
  paretoFront: ParetoPoint[];
  bestStrategy: StrategyType | null;
  recommendations: StrategyRecommendation[];
}

/**
 * 策略推荐
 */
export interface StrategyRecommendation {
  strategy: StrategyType;
  avgWaitingTime: number;
  completionRate: number;
  score: number;
  reason: string;
}

/**
 * 仿真运行结果
 */
interface SimulationRunResult {
  strategy: StrategyType;
  metrics: StrategyMetrics;
  deptStats: Map<string, DepartmentStats>;
}

/**
 * 策略对比引擎
 */
export class StrategyComparator {
  private departments: Department[];
  private requests: ConsultationRequest[];
  private strategyMix: StrategyMix;
  private simulationRuns: SimulationRunResult[] = [];

  constructor(
    departments: Department[],
    requests: ConsultationRequest[],
    strategyMix?: StrategyMix
  ) {
    this.departments = departments;
    this.requests = requests;
    this.strategyMix = strategyMix ?? {
      aggressive: 0.33,
      conservative: 0.33,
      balanced: 0.34
    };
  }

  /**
   * 运行多策略对比仿真
   */
  async runComparisons(): Promise<StrategyComparisonResult> {
    const strategies: StrategyType[] = ['aggressive', 'conservative', 'balanced'];
    const results: StrategyComparison = {
      aggressive: this.createEmptyMetrics(),
      conservative: this.createEmptyMetrics(),
      balanced: this.createEmptyMetrics()
    };

    // 为每个策略运行仿真
    for (const strategy of strategies) {
      const runResult = await this.runSingleStrategySimulation(strategy);
      this.simulationRuns.push(runResult);
      results[strategy] = runResult.metrics;
    }

    // 计算 Pareto 前沿
    const paretoFront = this.calculateParetoFront();

    // 确定最佳策略
    const bestStrategy = this.determineBestStrategy(results);

    // 生成策略推荐
    const recommendations = this.generateRecommendations(results, paretoFront);

    return {
      comparison: results,
      paretoFront,
      bestStrategy,
      recommendations
    };
  }

  /**
   * 运行单一策略仿真
   */
  private async runSingleStrategySimulation(strategy: StrategyType): Promise<SimulationRunResult> {
    // 克隆科室数据并设置统一策略
    const departmentsForSim = this.departments.map(dept => ({
      ...dept,
      strategyType: strategy
    }));

    // 创建并运行仿真引擎
    const engine = new SimulationEngine(departmentsForSim, this.requests, {
      strategies: [strategy],
      enableStrategyComparison: false,
      enableParetoAnalysis: false,
      randomSeed: 42,
      maxTime: 1440,
      speed: 60,
      enableRealTimeOutput: false
    });

    const result = await engine.run();

    // 计算该策略的指标
    const metrics = this.calculateStrategyMetrics(result, strategy);

    // 收集科室级统计
    const deptStats = new Map<string, DepartmentStats>();
    for (const dept of departmentsForSim) {
      const stat = result.rawData.departmentStats.find(s => s.deptId === dept.id);
      if (stat) {
        deptStats.set(dept.id, stat);
      }
    }

    return {
      strategy,
      metrics,
      deptStats
    };
  }

  /**
   * 计算策略指标
   */
  private calculateStrategyMetrics(result: SimulationResult, strategy: StrategyType): StrategyMetrics {
    return {
      avgWaitingTime: result.avgWaitingTime,
      completionRate: result.totalRequests > 0
        ? result.completedRequests / result.totalRequests
        : 0,
      timeoutRate: result.timeoutRate,
      avgScore: this.calculateStrategyScore(result)
    };
  }

  /**
   * 计算策略综合得分
   */
  private calculateStrategyScore(result: SimulationResult): number {
    const completionWeight = 0.4;
    const waitingWeight = 0.3;
    const timeoutWeight = 0.3;

    const completionScore = (result.completedRequests / Math.max(result.totalRequests, 1)) * 100;
    const waitingScore = Math.max(0, 100 - result.avgWaitingTime / 2);
    const timeoutScore = Math.max(0, 100 - result.timeoutRate * 100);

    return (
      completionScore * completionWeight +
      waitingScore * waitingWeight +
      timeoutScore * timeoutWeight
    );
  }

  /**
   * 创建空指标
   */
  private createEmptyMetrics(): StrategyMetrics {
    return {
      avgWaitingTime: 0,
      completionRate: 0,
      timeoutRate: 0,
      avgScore: 0
    };
  }

  /**
   * 计算 Pareto 前沿
   */
  private calculateParetoFront(): ParetoPoint[] {
    const points: ParetoPoint[] = [];

    for (const run of this.simulationRuns) {
      points.push({
        waitingTime: run.metrics.avgWaitingTime,
        completionRate: run.metrics.completionRate,
        strategy: run.strategy,
        deptId: 'aggregate'
      });
    }

    // 添加各科室的数据点
    if (this.simulationRuns.length > 0) {
      const firstRun = this.simulationRuns[0];
      for (const [deptId, stats] of firstRun.deptStats) {
        points.push({
          waitingTime: stats.avgWaitingTime,
          completionRate: stats.completionRate,
          strategy: firstRun.strategy,
          deptId
        });
      }
    }

    // 提取 Pareto 最优解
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
   * 确定最佳策略
   */
  private determineBestStrategy(comparison: StrategyComparison): StrategyType | null {
    let bestStrategy: StrategyType | null = null;
    let bestScore = -Infinity;

    for (const [strategy, metrics] of Object.entries(comparison)) {
      if (metrics.avgScore > bestScore) {
        bestScore = metrics.avgScore;
        bestStrategy = strategy as StrategyType;
      }
    }

    return bestStrategy;
  }

  /**
   * 生成策略推荐
   */
  private generateRecommendations(
    comparison: StrategyComparison,
    paretoFront: ParetoPoint[]
  ): StrategyRecommendation[] {
    const recommendations: StrategyRecommendation[] = [];

    // 分析每种策略
    if (comparison.aggressive.avgScore > 0) {
      recommendations.push({
        strategy: 'aggressive',
        avgWaitingTime: comparison.aggressive.avgWaitingTime,
        completionRate: comparison.aggressive.completionRate,
        score: comparison.aggressive.avgScore,
        reason: comparison.aggressive.completionRate >= comparison.conservative.completionRate
          ? '高完成率，适合紧急会诊处理'
          : '响应快，但可能牺牲完成率'
      });
    }

    if (comparison.conservative.avgScore > 0) {
      recommendations.push({
        strategy: 'conservative',
        avgWaitingTime: comparison.conservative.avgWaitingTime,
        completionRate: comparison.conservative.completionRate,
        score: comparison.conservative.avgScore,
        reason: comparison.conservative.timeoutRate < comparison.aggressive.timeoutRate
          ? '低超时率，适合高价值会诊'
          : '稳定性好，但响应较慢'
      });
    }

    if (comparison.balanced.avgScore > 0) {
      recommendations.push({
        strategy: 'balanced',
        avgWaitingTime: comparison.balanced.avgWaitingTime,
        completionRate: comparison.balanced.completionRate,
        score: comparison.balanced.avgScore,
        reason: '综合表现均衡，适合大多数场景'
      });
    }

    // 按得分排序
    return recommendations.sort((a, b) => b.score - a.score);
  }

  /**
   * 获取仿真运行结果
   */
  getSimulationRuns(): SimulationRunResult[] {
    return this.simulationRuns;
  }

  /**
   * 导出对比结果为 JSON
   */
  exportToJSON(comparisonResult: StrategyComparisonResult): string {
    return JSON.stringify({
      comparison: comparisonResult.comparison,
      paretoFront: comparisonResult.paretoFront,
      bestStrategy: comparisonResult.bestStrategy,
      recommendations: comparisonResult.recommendations,
      exportedAt: new Date().toISOString()
    }, null, 2);
  }
}

/**
 * 创建策略对比引擎
 */
export function createStrategyComparator(
  departments: Department[],
  requests: ConsultationRequest[],
  strategyMix?: StrategyMix
): StrategyComparator {
  return new StrategyComparator(departments, requests, strategyMix);
}

export default {
  StrategyComparator,
  createStrategyComparator
};
