/**
 * 收益函数模块
 * 定义会诊博弈中的收益计算
 */

import type {
  GameTheoryConfig,
  Department,
  ConsultationRequest,
  ConsultationResponse,
  StrategyType,
  DEFAULT_GAME_CONFIG
} from '../types/index.js';
import { URGENCY_WEIGHTS } from '../models/consultation-request.js';
import { DEFAULT_STRATEGY_PARAMS } from '../models/department.js';

/**
 * 默认博弈配置
 */
export const DEFAULT_PAYOFF_CONFIG: GameTheoryConfig = {
  waitingCostPerMinute: 1.0,
  urgencyMultipliers: {
    emergent: 3.0,
    urgent: 2.0,
    normal: 1.0
  },
  responseReward: 10.0,
  timeoutPenalty: -5.0,
  completionBonus: 15.0
};

/**
 * 收益函数类
 */
export class PayoffFunction {
  private config: GameTheoryConfig;

  constructor(config: Partial<GameTheoryConfig> = {}) {
    this.config = { ...DEFAULT_PAYOFF_CONFIG, ...config };
  }

  /**
   * 计算响应收益（科室接受会诊请求的即时收益）
   */
  calculateResponseReward(
    dept: Department,
    request: ConsultationRequest
  ): number {
    const strategyParams = DEFAULT_STRATEGY_PARAMS[dept.strategyType];
    const baseReward = this.config.responseReward;

    // 紧急程度加成
    const urgencyBonus = this.config.urgencyMultipliers[request.urgency];

    // 响应速度加成（响应越快收益越高）
    const speedBonus = dept.responseSpeed > 1.0 ? 1.2 : 0.8;

    return baseReward * urgencyBonus * speedBonus;
  }

  /**
   * 计算等待成本（请求在队列中等待的成本）
   */
  calculateWaitingCost(
    request: ConsultationRequest,
    waitingMinutes: number
  ): number {
    const timeCost = waitingMinutes * this.config.waitingCostPerMinute;
    const urgencyMultiplier = this.config.urgencyMultipliers[request.urgency];

    return timeCost * urgencyMultiplier;
  }

  /**
   * 计算超时惩罚
   */
  calculateTimeoutPenalty(
    request: ConsultationRequest,
    thresholdMinutes: number,
    actualWaitingMinutes: number
  ): number {
    if (actualWaitingMinutes <= thresholdMinutes) {
      return 0;
    }

    const excessMinutes = actualWaitingMinutes - thresholdMinutes;
    const urgencyMultiplier = this.config.urgencyMultipliers[request.urgency];

    // 超时惩罚 = 超时分钟数 * 每分钟成本 * 紧急程度乘数 * 惩罚系数
    return excessMinutes * this.config.waitingCostPerMinute * urgencyMultiplier * 1.5;
  }

  /**
   * 计算完成奖励（会诊完成后的最终奖励）
   */
  calculateCompletionBonus(
    dept: Department,
    request: ConsultationRequest,
    actualDuration: number
  ): number {
    const baseBonus = this.config.completionBonus;
    const urgencyMultiplier = this.config.urgencyMultipliers[request.urgency];

    // 时效奖励：提前完成有额外奖励
    const timeEfficiency = request.estimatedDuration / Math.max(actualDuration, 1);
    const efficiencyBonus = Math.min(timeEfficiency, 1.5); // 最多1.5倍奖励

    return baseBonus * urgencyMultiplier * efficiencyBonus;
  }

  /**
   * 计算拒绝惩罚（科室拒绝会诊请求的惩罚）
   */
  calculateRejectionPenalty(request: ConsultationRequest): number {
    const basePenalty = Math.abs(this.config.timeoutPenalty);
    const urgencyMultiplier = this.config.urgencyMultipliers[request.urgency];

    return basePenalty * urgencyMultiplier;
  }

  /**
   * 计算科室在单个会诊请求上的总收益
   */
  calculateTotalPayoff(
    dept: Department,
    request: ConsultationRequest,
    response: ConsultationResponse | null,
    waitingMinutes: number,
    thresholdMinutes: number
  ): number {
    let totalPayoff = 0;

    if (!response) {
      // 无响应 - 计算等待成本
      totalPayoff -= this.calculateWaitingCost(request, waitingMinutes);
      return totalPayoff;
    }

    // 计算响应收益
    totalPayoff += this.calculateResponseReward(dept, request);

    // 计算等待成本（从请求到响应）
    totalPayoff -= this.calculateWaitingCost(request, waitingMinutes);

    // 计算超时惩罚
    totalPayoff += this.calculateTimeoutPenalty(request, thresholdMinutes, waitingMinutes);

    // 如果完成，计算完成奖励
    if (response.status === 'completed' && response.actualDuration) {
      totalPayoff += this.calculateCompletionBonus(dept, request, response.actualDuration);
    }

    return totalPayoff;
  }

  /**
   * 计算策略切换成本
   */
  calculateStrategySwitchCost(fromStrategy: StrategyType, toStrategy: StrategyType): number {
    if (fromStrategy === toStrategy) return 0;

    // 切换策略有切换成本（模拟组织惯性）
    const switchCosts: Record<string, number> = {
      'aggressive-conservative': 3.0,
      'aggressive-balanced': 1.5,
      'conservative-aggressive': 3.0,
      'conservative-balanced': 1.5,
      'balanced-aggressive': 1.0,
      'balanced-conservative': 1.0
    };

    const key = `${fromStrategy}-${toStrategy}`;
    return switchCosts[key] ?? 2.0;
  }

  /**
   * 计算多维度收益向量（用于Pareto分析）
   */
  calculatePayoffVector(
    dept: Department,
    request: ConsultationRequest,
    response: ConsultationResponse | null,
    waitingMinutes: number
  ): { timeCost: number; completionReward: number; urgencyBonus: number; speedBonus: number } {
    const urgencyMultiplier = this.config.urgencyMultipliers[request.urgency];
    const timeCost = this.calculateWaitingCost(request, waitingMinutes);
    const completionReward = response?.status === 'completed'
      ? this.calculateCompletionBonus(dept, request, response.actualDuration || request.estimatedDuration)
      : 0;
    const urgencyBonus = this.config.urgencyMultipliers[request.urgency];
    const speedBonus = dept.responseSpeed;

    return { timeCost, completionReward, urgencyBonus, speedBonus };
  }
}

/**
 * 收益矩阵计算器
 */
export class PayoffMatrixCalculator {
  private payoffFunction: PayoffFunction;

  constructor(payoffFunction?: PayoffFunction) {
    this.payoffFunction = payoffFunction || new PayoffFunction();
  }

  /**
   * 计算两个科室之间的收益矩阵
   */
  calculatePairwisePayoffMatrix(
    deptA: Department,
    deptB: Department,
    requests: ConsultationRequest[],
    responses: Map<string, ConsultationResponse>
  ): { deptAPayoffs: number[]; deptBPayoffs: number[] } {
    const deptAPayoffs: number[] = [];
    const deptBPayoffs: number[] = [];

    for (const request of requests) {
      if (request.targetDeptId === deptA.id) {
        const response = responses.get(request.id) ?? null;
        const waitingMinutes = response?.waitingTime || 0;
        const payoff = this.payoffFunction.calculateTotalPayoff(
          deptA,
          request,
          response,
          waitingMinutes,
          deptA.timeoutThreshold
        );
        deptAPayoffs.push(payoff);
        deptBPayoffs.push(0); // B科室未参与此请求
      } else if (request.targetDeptId === deptB.id) {
        const response = responses.get(request.id) ?? null;
        const waitingMinutes = response?.waitingTime || 0;
        const payoff = this.payoffFunction.calculateTotalPayoff(
          deptB,
          request,
          response,
          waitingMinutes,
          deptB.timeoutThreshold
        );
        deptBPayoffs.push(payoff);
        deptAPayoffs.push(0); // A科室未参与此请求
      }
    }

    return { deptAPayoffs, deptBPayoffs };
  }

  /**
   * 计算策略组合的收益矩阵
   */
  calculateStrategyPayoffMatrix(
    departments: Department[],
    requests: ConsultationRequest[],
    responses: Map<string, ConsultationResponse>
  ): Map<string, number[]> {
    const result = new Map<string, number[]>();

    for (const dept of departments) {
      const payoffs: number[] = [];

      for (const request of requests) {
        if (request.targetDeptId === dept.id) {
          const response = responses.get(request.id) ?? null;
          const waitingMinutes = response?.waitingTime || 0;
          const payoff = this.payoffFunction.calculateTotalPayoff(
            dept,
            request,
            response,
            waitingMinutes,
            dept.timeoutThreshold
          );
          payoffs.push(payoff);
        }
      }

      result.set(dept.id, payoffs);
    }

    return result;
  }
}

/**
 * 均衡策略计算器
 */
export class EquilibriumCalculator {
  /**
   * 计算纯策略纳什均衡（简化版）
   */
  findPureStrategyNashEquilibrium(
    payoffMatrix: number[][]
  ): { rowStrategy: number; colStrategy: number } | null {
    const numRows = payoffMatrix.length;
    const numCols = payoffMatrix[0]?.length || 0;

    if (numRows === 0 || numCols === 0) return null;

    // 简化方法：寻找每个玩家的最优反应
    let rowBest = 0;
    let colBest = 0;

    // 行玩家最优反应
    for (let i = 1; i < numRows; i++) {
      if (payoffMatrix[i][colBest] > payoffMatrix[rowBest][colBest]) {
        rowBest = i;
      }
    }

    // 列玩家最优反应
    for (let j = 1; j < numCols; j++) {
      if (payoffMatrix[rowBest][j] > payoffMatrix[rowBest][colBest]) {
        colBest = j;
      }
    }

    // 检查是否是均衡（行玩家对列最佳反应，列玩家对行最佳反应）
    let isRowBestResponse = true;
    let isColBestResponse = true;

    for (let i = 0; i < numRows; i++) {
      if (payoffMatrix[i][colBest] > payoffMatrix[rowBest][colBest]) {
        isRowBestResponse = false;
        break;
      }
    }

    for (let j = 0; j < numCols; j++) {
      if (payoffMatrix[rowBest][j] > payoffMatrix[rowBest][colBest]) {
        isColBestResponse = false;
        break;
      }
    }

    if (isRowBestResponse && isColBestResponse) {
      return { rowStrategy: rowBest, colStrategy: colBest };
    }

    return null;
  }

  /**
   * 计算混合策略均衡（简化版）
   */
  calculateMixedStrategyEquilibrium(
    payoffMatrix: number[][]
  ): { rowProbs: number[]; colProbs: number[] } | null {
    const numRows = payoffMatrix.length;
    const numCols = payoffMatrix[0]?.length || 0;

    if (numRows === 0 || numCols === 0) return null;

    // 简化实现：均匀分布作为起点
    const rowProbs = new Array(numRows).fill(1 / numRows);
    const colProbs = new Array(numCols).fill(1 / numCols);

    // 迭代优化（简化版）
    for (let iter = 0; iter < 10; iter++) {
      // 简化的迭代过程
      const newRowProbs = rowProbs.map((_, i) => {
        let expectedPayoff = 0;
        for (let j = 0; j < numCols; j++) {
          expectedPayoff += payoffMatrix[i][j] * colProbs[j];
        }
        return Math.max(0, expectedPayoff);
      });

      const sum = newRowProbs.reduce((a, b) => a + b, 0);
      if (sum > 0) {
        for (let i = 0; i < numRows; i++) {
          rowProbs[i] = newRowProbs[i] / sum;
        }
      }

      const newColProbs = colProbs.map((_, j) => {
        let expectedPayoff = 0;
        for (let i = 0; i < numRows; i++) {
          expectedPayoff += payoffMatrix[i][j] * rowProbs[i];
        }
        return Math.max(0, expectedPayoff);
      });

      const colSum = newColProbs.reduce((a, b) => a + b, 0);
      if (colSum > 0) {
        for (let j = 0; j < numCols; j++) {
          colProbs[j] = newColProbs[j] / colSum;
        }
      }
    }

    return { rowProbs, colProbs };
  }
}

export default {
  PayoffFunction,
  PayoffMatrixCalculator,
  EquilibriumCalculator,
  DEFAULT_PAYOFF_CONFIG
};