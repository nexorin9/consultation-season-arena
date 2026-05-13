/**
 * 会诊请求数据模型
 */

import type {
  ConsultationRequest,
  CreateConsultationRequest,
  WaitingCost,
  Urgency,
  RequestStatus
} from '../types/index.js';

/**
 * 紧急程度权重配置
 */
export const URGENCY_WEIGHTS: Record<Urgency, number> = {
  emergent: 3.0,
  urgent: 2.0,
  normal: 1.0
};

/**
 * 紧急程度阈值（分钟）
 */
export const URGENCY_THRESHOLDS: Record<Urgency, number> = {
  emergent: 30,
  urgent: 60,
  normal: 120
};

/**
 * 默认等待成本配置
 */
export interface WaitingCostConfig {
  timeCostPerMinute: number;
  urgencyMultiplier: Record<Urgency, number>;
  maxWaitingCost: number;
}

export const DEFAULT_WAITING_COST_CONFIG: WaitingCostConfig = {
  timeCostPerMinute: 1.0,
  urgencyMultiplier: URGENCY_WEIGHTS,
  maxWaitingCost: 1000
};

/**
 * 会诊请求工厂类
 */
export class ConsultationRequestFactory {
  /**
   * 创建会诊请求实例
   */
  static createRequest(params: CreateConsultationRequest): ConsultationRequest {
    const now = new Date().toISOString();
    return {
      id: params.patientId
        ? `req-${params.patientId}-${Date.now()}`
        : `req-${Date.now()}`,
      patientId: params.patientId,
      requestingDeptId: params.requestingDeptId,
      targetDeptId: params.targetDeptId,
      urgency: params.urgency ?? 'normal',
      estimatedDuration: params.estimatedDuration ?? 30,
      requestTime: params.requestTime ?? now,
      status: 'pending',
      createdAt: now,
      updatedAt: now
    };
  }

  /**
   * 从数据源创建会诊请求
   */
  static fromData(data: Record<string, unknown>): ConsultationRequest {
    const now = new Date().toISOString();
    return {
      id: String(data.id || data.requestId || data.reqId || ''),
      patientId: String(data.patientId || data.patient_id || 'UNKNOWN'),
      requestingDeptId: String(data.requestingDeptId || data.requesting_dept_id || data.fromDeptId || data.requestingDept || ''),
      targetDeptId: String(data.targetDeptId || data.target_dept_id || data.toDeptId || data.targetDept || ''),
      urgency: (data.urgency || data.priority || 'normal') as Urgency,
      estimatedDuration: Number(data.estimatedDuration || data.duration || data.estimated_time || 30),
      requestTime: String(data.requestTime || data.request_time || data.createdAt || now),
      status: (data.status || 'pending') as RequestStatus,
      createdAt: String(data.createdAt || now),
      updatedAt: String(data.updatedAt || now)
    };
  }

  /**
   * 计算请求优先级分数
   */
  static calculatePriorityScore(request: ConsultationRequest): number {
    const urgencyWeight = URGENCY_WEIGHTS[request.urgency];
    const waitingTime = this.getWaitingMinutes(request);
    const durationFactor = 1 / (request.estimatedDuration / 30); // 时长越短，分数越高

    return urgencyWeight * 10 + durationFactor * 5 - (waitingTime / 60) * 0.5;
  }

  /**
   * 获取等待分钟数
   */
  static getWaitingMinutes(request: ConsultationRequest, atTime?: Date): number {
    const requestTime = new Date(request.requestTime).getTime();
    const now = atTime ? atTime.getTime() : Date.now();
    return Math.floor((now - requestTime) / 60000);
  }

  /**
   * 判断请求是否超时
   */
  static isTimeout(request: ConsultationRequest, thresholdMinutes?: number): boolean {
    const threshold = thresholdMinutes ?? URGENCY_THRESHOLDS[request.urgency];
    const waitingMinutes = this.getWaitingMinutes(request);
    return waitingMinutes > threshold;
  }

  /**
   * 更新请求状态
   */
  static updateStatus(request: ConsultationRequest, status: RequestStatus): ConsultationRequest {
    return {
      ...request,
      status,
      updatedAt: new Date().toISOString()
    };
  }
}

/**
 * 等待成本计算器
 */
export class WaitingCostCalculator {
  private config: WaitingCostConfig;

  constructor(config: Partial<WaitingCostConfig> = {}) {
    this.config = {
      ...DEFAULT_WAITING_COST_CONFIG,
      ...config,
      urgencyMultiplier: {
        ...DEFAULT_WAITING_COST_CONFIG.urgencyMultiplier,
        ...(config.urgencyMultiplier || {})
      }
    };
  }

  /**
   * 计算等待成本
   */
  calculate(request: ConsultationRequest, actualWaitingMinutes: number): WaitingCost {
    const timeCost = actualWaitingMinutes * this.config.timeCostPerMinute;
    const urgencyMultiplier = this.config.urgencyMultiplier[request.urgency];
    const totalCost = Math.min(
      timeCost * urgencyMultiplier,
      this.config.maxWaitingCost
    );

    return {
      timeCost,
      urgencyMultiplier,
      totalCost
    };
  }

  /**
   * 计算累积等待成本（随时间增长）
   */
  calculateAccrued(request: ConsultationRequest, atTime: Date): WaitingCost {
    const waitingMinutes = ConsultationRequestFactory.getWaitingMinutes(request, atTime);
    return this.calculate(request, waitingMinutes);
  }

  /**
   * 计算超时惩罚
   */
  calculateTimeoutPenalty(request: ConsultationRequest, thresholdMinutes: number): number {
    const waitingMinutes = ConsultationRequestFactory.getWaitingMinutes(request);
    if (waitingMinutes <= thresholdMinutes) return 0;

    const excessMinutes = waitingMinutes - thresholdMinutes;
    const urgencyMultiplier = this.config.urgencyMultiplier[request.urgency];
    return excessMinutes * this.config.timeCostPerMinute * urgencyMultiplier * 1.5;
  }

  /**
   * 预估最终等待成本
   */
  estimateFinalCost(request: ConsultationRequest, estimatedEndTime: Date): WaitingCost {
    const totalWaitingMinutes = ConsultationRequestFactory.getWaitingMinutes(request, estimatedEndTime);
    return this.calculate(request, totalWaitingMinutes);
  }
}

/**
 * 请求优先级比较器
 */
export class RequestPriorityComparator {
  /**
   * 比较两个请求的优先级
   * 返回正数表示 a 优先级高于 b
   */
  static compare(a: ConsultationRequest, b: ConsultationRequest): number {
    // 1. 紧急程度优先
    const urgencyOrder: Record<Urgency, number> = { emergent: 0, urgent: 1, normal: 2 };
    const urgencyDiff = urgencyOrder[a.urgency] - urgencyOrder[b.urgency];
    if (urgencyDiff !== 0) return -urgencyDiff; // 紧急程度高优先

    // 2. 等待时间长的优先
    const waitingDiff = ConsultationRequestFactory.getWaitingMinutes(b)
      - ConsultationRequestFactory.getWaitingMinutes(a);
    if (waitingDiff !== 0) return waitingDiff;

    // 3. 预估时长短的优先
    return a.estimatedDuration - b.estimatedDuration;
  }

  /**
   * 排序请求列表（按优先级降序）
   */
  static sort(requests: ConsultationRequest[]): ConsultationRequest[] {
    return [...requests].sort(this.compare);
  }

  /**
   * 按优先级分组
   */
  static groupByPriority(requests: ConsultationRequest[]): Map<Urgency, ConsultationRequest[]> {
    const groups = new Map<Urgency, ConsultationRequest[]>();

    for (const urgency of ['emergent', 'urgent', 'normal'] as Urgency[]) {
      groups.set(urgency, requests.filter(r => r.urgency === urgency));
    }

    return groups;
  }
}

export default {
  URGENCY_WEIGHTS,
  URGENCY_THRESHOLDS,
  DEFAULT_WAITING_COST_CONFIG,
  ConsultationRequestFactory,
  WaitingCostCalculator,
  RequestPriorityComparator
};