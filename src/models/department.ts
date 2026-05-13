/**
 * 科室数据模型和人员配置
 */

import type { Department, DepartmentConfig, StrategyType } from '../types/index.js';

/**
 * 默认科室配置
 */
export const DEFAULT_DEPARTMENT_CONFIG: DepartmentConfig = {
  baseResponseTime: 30,      // 基础响应时间（分钟）
  maxWaitingTime: 120,      // 最大等待时间（分钟）
  priorityWeight: 1.0,       // 紧急程度权重
  workloadLimit: 5           // 最大并行处理数
};

/**
 * 策略响应参数
 */
export interface StrategyParams {
  aggressive: {
    minResponseTime: number;   // 最小响应时间（分钟）
    maxConcurrent: number;      // 最大并发数
    timeoutThreshold: number;  // 超时阈值（分钟）
  };
  conservative: {
    minResponseTime: number;
    maxConcurrent: number;
    timeoutThreshold: number;
  };
  balanced: {
    minResponseTime: number;
    maxConcurrent: number;
    timeoutThreshold: number;
  };
}

/**
 * 默认策略参数
 */
export const DEFAULT_STRATEGY_PARAMS: StrategyParams = {
  aggressive: {
    minResponseTime: 5,
    maxConcurrent: 8,
    timeoutThreshold: 45
  },
  conservative: {
    minResponseTime: 45,
    maxConcurrent: 3,
    timeoutThreshold: 90
  },
  balanced: {
    minResponseTime: 20,
    maxConcurrent: 5,
    timeoutThreshold: 60
  }
};

/**
 * 科室工厂类
 */
export class DepartmentFactory {
  /**
   * 创建科室实例
   */
  static createDepartment(params: {
    id: string;
    name: string;
    code: string;
    responseSpeed?: number;
    timeoutThreshold?: number;
    strategyType?: StrategyType;
  }): Department {
    const now = new Date().toISOString();
    return {
      id: params.id,
      name: params.name,
      code: params.code,
      responseSpeed: params.responseSpeed ?? 1.0,
      timeoutThreshold: params.timeoutThreshold ?? 60,
      strategyType: params.strategyType ?? 'balanced',
      createdAt: now,
      updatedAt: now
    };
  }

  /**
   * 从数据源创建科室
   */
  static fromData(data: Record<string, unknown>): Department {
    return this.createDepartment({
      id: String(data.id || data.deptId || data.departmentId || ''),
      name: String(data.name || data.departmentName || data.deptName || ''),
      code: String(data.code || data.deptCode || ''),
      responseSpeed: data.responseSpeed !== undefined ? Number(data.responseSpeed) : undefined,
      timeoutThreshold: data.timeoutThreshold !== undefined ? Number(data.timeoutThreshold) : undefined,
      strategyType: (data.strategyType || data.strategy || 'balanced') as StrategyType
    });
  }
}

/**
 * 科室配置管理器
 */
export class DepartmentConfigManager {
  private configs: Map<string, DepartmentConfig> = new Map();
  private strategyParams: Map<string, StrategyParams['aggressive' | 'conservative' | 'balanced']> = new Map();

  constructor() {
    // 初始化默认配置
    this.setConfig('default', DEFAULT_DEPARTMENT_CONFIG);
    this.setStrategyParams('aggressive', DEFAULT_STRATEGY_PARAMS.aggressive);
    this.setStrategyParams('conservative', DEFAULT_STRATEGY_PARAMS.conservative);
    this.setStrategyParams('balanced', DEFAULT_STRATEGY_PARAMS.balanced);
  }

  /**
   * 设置科室配置
   */
  setConfig(deptId: string, config: DepartmentConfig): void {
    this.configs.set(deptId, config);
  }

  /**
   * 获取科室配置
   */
  getConfig(deptId: string): DepartmentConfig {
    return this.configs.get(deptId) ?? DEFAULT_DEPARTMENT_CONFIG;
  }

  /**
   * 设置策略参数
   */
  setStrategyParams(strategyType: StrategyType, params: StrategyParams['aggressive']): void {
    this.strategyParams.set(strategyType, params);
  }

  /**
   * 获取策略参数
   */
  getStrategyParams(strategyType: StrategyType): StrategyParams['aggressive'] {
    return this.strategyParams.get(strategyType) ?? DEFAULT_STRATEGY_PARAMS.balanced;
  }

  /**
   * 根据策略类型和响应速度计算实际响应时间
   */
  calculateResponseTime(dept: Department, baseLoad: number = 0): number {
    const strategyParams = this.getStrategyParams(dept.strategyType);
    const baseResponseTime = this.getConfig(dept.id).baseResponseTime;

    // 响应时间 = 基础时间 * (1 / 响应速度) * (1 + 负载因子)
    const loadFactor = 1 + (baseLoad / strategyParams.maxConcurrent) * 0.5;
    return Math.max(
      strategyParams.minResponseTime,
      baseResponseTime * (1 / dept.responseSpeed) * loadFactor
    );
  }

  /**
   * 检查是否超时
   */
  isTimeout(dept: Department, waitingTime: number): boolean {
    const strategyParams = this.getStrategyParams(dept.strategyType);
    return waitingTime > strategyParams.timeoutThreshold;
  }

  /**
   * 检查是否可接受新请求
   */
  canAcceptRequest(dept: Department, currentLoad: number): boolean {
    const strategyParams = this.getStrategyParams(dept.strategyType);
    return currentLoad < strategyParams.maxConcurrent;
  }
}

/**
 * 人员配置
 */
export interface PersonnelConfig {
  deptId: string;
  headCount: number;           // 主任数量
  seniorCount: number;         // 高级医师数量
  regularCount: number;        // 普通医师数量
  maxConsultationsPerDay: number;  // 每日最大会诊数
}

/**
 * 人员配置管理器
 */
export class PersonnelManager {
  private personnelConfigs: Map<string, PersonnelConfig> = new Map();

  /**
   * 设置人员配置
   */
  setPersonnelConfig(deptId: string, config: PersonnelConfig): void {
    this.personnelConfigs.set(deptId, config);
  }

  /**
   * 获取人员配置
   */
  getPersonnelConfig(deptId: string): PersonnelConfig | undefined {
    return this.personnelConfigs.get(deptId);
  }

  /**
   * 计算科室每日最大处理能力
   */
  calculateDailyCapacity(deptId: string): number {
    const config = this.getPersonnelConfig(deptId);
    if (!config) {
      return 10; // 默认每日10个会诊
    }

    // 假设每个主任每天可处理5个会诊，高级医师3个，普通医师2个
    return config.headCount * 5 + config.seniorCount * 3 + config.regularCount * 2;
  }

  /**
   * 计算可用人员数量
   */
  getAvailablePersonnel(deptId: string, date: Date): number {
    const config = this.getPersonnelConfig(deptId);
    if (!config) {
      return 3; // 默认3人
    }

    // 简化计算：周末减半
    const dayOfWeek = date.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    if (isWeekend) {
      return Math.floor((config.headCount + config.seniorCount + config.regularCount) * 0.5);
    }

    return config.headCount + config.seniorCount + config.regularCount;
  }
}

export default {
  DepartmentFactory,
  DepartmentConfigManager,
  PersonnelManager,
  DEFAULT_DEPARTMENT_CONFIG,
  DEFAULT_STRATEGY_PARAMS
};