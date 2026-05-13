/**
 * 稳定匹配算法模块
 * 基于 Gale-Shapley 算法实现会诊请求-科室的稳定匹配
 */

import type {
  ConsultationRequest,
  Department,
  StableMatchingResult,
  MatchedPair,
  Urgency
} from '../types/index.js';

/**
 * 偏好列表（科室对请求的偏好）
 */
interface PreferenceList {
  deptId: string;
  requests: string[]; // 按偏好排序的请求ID列表
}

/**
 * 请求偏好列表（请求对科室的偏好）
 */
interface RequestPreferenceList {
  requestId: string;
  departments: string[]; // 按偏好排序的科室ID列表
}

/**
 * 自由请求队列中的请求
 */
interface FreeRequest {
  requestId: string;
  currentPrefIndex: number; // 当前偏好科室的索引
}

/**
 * Gale-Shapley 稳定匹配变体实现
 * 用于会诊请求在多科室之间的最优分配
 */
export class StableMatchingSolver {
  private departments: Map<string, Department>;
  private requests: ConsultationRequest[];
  private deptPreferences: Map<string, PreferenceList>;
  private requestPreferences: Map<string, RequestPreferenceList>;
  private urgencyPriority: Record<Urgency, number> = {
    emergent: 3,
    urgent: 2,
    normal: 1
  };

  constructor(
    departments: Department[],
    requests: ConsultationRequest[],
    deptPreferences?: Map<string, PreferenceList>,
    requestPreferences?: Map<string, RequestPreferenceList>
  ) {
    this.departments = new Map(departments.map(d => [d.id, d]));
    this.requests = requests;
    this.deptPreferences = deptPreferences || new Map();
    this.requestPreferences = requestPreferences || new Map();
  }

  /**
   * 构建科室对请求的偏好列表
   * 科室偏好：紧急程度 > 等待时间 > 请求ID
   */
  buildDepartmentPreferences(): void {
    // 将请求按目标科室分组
    const requestsByDept = new Map<string, ConsultationRequest[]>();
    for (const request of this.requests) {
      if (!requestsByDept.has(request.targetDeptId)) {
        requestsByDept.set(request.targetDeptId, []);
      }
      requestsByDept.get(request.targetDeptId)!.push(request);
    }

    for (const dept of Array.from(this.departments.values())) {
      // 按紧急程度和等待时间排序请求
      const sortedRequests = [...this.requests]
        .filter(r => r.targetDeptId === dept.id && r.status === 'pending')
        .sort((a, b) => {
          // 首先按紧急程度排序
          const urgencyDiff = this.urgencyPriority[b.urgency] - this.urgencyPriority[a.urgency];
          if (urgencyDiff !== 0) return urgencyDiff;

          // 然后按请求时间排序（早的优先）
          return new Date(a.requestTime).getTime() - new Date(b.requestTime).getTime();
        });

      this.deptPreferences.set(dept.id, {
        deptId: dept.id,
        requests: sortedRequests.map(r => r.id)
      });
    }
  }

  /**
   * 构建请求对科室的偏好列表
   * 请求偏好：响应速度 > 科室负载
   */
  buildRequestPreferences(): void {
    for (const request of this.requests) {
      // 按科室响应速度和当前负载排序
      const allDepts = Array.from(this.departments.values());
      const targetDepts = allDepts
        .filter(d => d.id === request.targetDeptId)
        .sort((a, b) => {
          // 首先按响应速度排序
          const speedDiff = b.responseSpeed - a.responseSpeed;
          if (speedDiff !== 0) return speedDiff;

          // 然后按超时阈值排序（宽容度高的优先）
          return a.timeoutThreshold - b.timeoutThreshold;
        });

      this.requestPreferences.set(request.id, {
        requestId: request.id,
        departments: targetDepts.map(d => d.id)
      });
    }
  }

  /**
   * 执行 Gale-Shapley 算法（医院-最优版本）
   * 每轮请求向最优科室申请，科室在有新申请时决定接受或拒绝
   */
  solve(): StableMatchingResult {
    if (this.deptPreferences.size === 0) {
      this.buildDepartmentPreferences();
    }
    if (this.requestPreferences.size === 0) {
      this.buildRequestPreferences();
    }

    // 初始化所有请求为自由状态
    const freeRequests: FreeRequest[] = this.requests
      .filter(r => r.status === 'pending')
      .map(r => ({
        requestId: r.id,
        currentPrefIndex: 0
      }));

    // 当前匹配结果：请求ID -> 科室ID
    const matchedPairs = new Map<string, string>();

    // 已匹配到某请求的科室集合
    const deptMatchedRequests = new Map<string, string[]>(); // deptId -> requestIds[]

    // 迭代直到没有自由请求或达到最大迭代次数
    const maxIterations = this.requests.length * this.departments.size;
    let iterations = 0;

    while (freeRequests.length > 0 && iterations < maxIterations) {
      iterations++;

      // 取出第一个自由请求
      const freeReq = freeRequests.shift()!;
      const request = this.requests.find(r => r.id === freeReq.requestId);
      if (!request) continue;

      const requestPrefs = this.requestPreferences.get(freeReq.requestId);
      if (!requestPrefs || freeReq.currentPrefIndex >= requestPrefs.departments.length) {
        // 请求已尝试所有科室，仍然自由
        continue;
      }

      // 获取请求偏好的下一个科室
      const targetDeptId = requestPrefs.departments[freeReq.currentPrefIndex];
      const dept = this.departments.get(targetDeptId);
      if (!dept) continue;

      // 请求向科室发起申请
      const currentMatchedOfDept = deptMatchedRequests.get(dept.id) || [];

      // 检查科室是否已有匹配
      if (currentMatchedOfDept.length === 0) {
        // 科室空闲，直接接受
        matchedPairs.set(freeReq.requestId, dept.id);
        deptMatchedRequests.set(dept.id, [freeReq.requestId]);
      } else {
        // 科室已有匹配，检查是否需要替换
        const currentMatchedRequestId = currentMatchedOfDept[0];
        const currentMatchedRequest = this.requests.find(r => r.id === currentMatchedRequestId);

        if (currentMatchedRequest && this.shouldReplace(currentMatchedRequest, request, dept)) {
          // 替换为新请求
          matchedPairs.delete(currentMatchedRequestId);
          matchedPairs.set(freeReq.requestId, dept.id);
          deptMatchedRequests.set(dept.id, [freeReq.requestId]);

          // 被替换的请求重新变为自由
          freeRequests.push({
            requestId: currentMatchedRequestId,
            currentPrefIndex: 0
          });
        } else {
          // 被拒绝，请求尝试下一个偏好科室
          freeReq.currentPrefIndex++;
          freeRequests.push(freeReq);
        }
      }
    }

    // 转换为结果格式
    const matched: MatchedPair[] = [];
    const matchedPairsArray = Array.from(matchedPairs.entries());
    for (const [requestId, deptId] of matchedPairsArray) {
      const request = this.requests.find(r => r.id === requestId)!;
      const waitingTime = this.calculateWaitingTime(request, deptId);
      matched.push({
        requestId,
        deptId,
        waitingTime,
        priority: this.urgencyPriority[request.urgency]
      });
    }

    // 未匹配到的请求
    const unmatchedRequests = this.requests.filter(
      r => r.status === 'pending' && !matchedPairs.has(r.id)
    );

    // 计算匹配质量（基于紧急程度加权）
    const matchingQuality = this.calculateMatchingQuality(matched);

    return {
      matchedPairs: matched,
      unmatchedRequests,
      matchingQuality
    };
  }

  /**
   * 判断是否应该替换当前匹配
   * 规则：紧急程度高的请求优先，同紧急程度时按等待时间排序
   */
  private shouldReplace(
    currentRequest: ConsultationRequest,
    newRequest: ConsultationRequest,
    dept: Department
  ): boolean {
    // 紧急程度高的优先
    const currentUrgency = this.urgencyPriority[currentRequest.urgency];
    const newUrgency = this.urgencyPriority[newRequest.urgency];

    if (newUrgency > currentUrgency) {
      return true;
    }

    if (newUrgency < currentUrgency) {
      return false;
    }

    // 紧急程度相同时，先到先得
    return new Date(newRequest.requestTime) < new Date(currentRequest.requestTime);
  }

  /**
   * 计算预估等待时间
   */
  private calculateWaitingTime(request: ConsultationRequest, deptId: string): number {
    const dept = this.departments.get(deptId);
    if (!dept) return 0;

    // 基于请求紧急程度和科室响应速度计算
    const baseWaitingTime = 30; // 基础等待时间
    const urgencyMultiplier = this.urgencyPriority[request.urgency];
    const speedFactor = 1 / dept.responseSpeed;

    return Math.round(baseWaitingTime * urgencyMultiplier * speedFactor);
  }

  /**
   * 计算匹配质量
   */
  private calculateMatchingQuality(matched: MatchedPair[]): number {
    if (matched.length === 0) return 0;

    // 基于紧急程度加权计算质量
    const totalUrgency = matched.reduce((sum, pair) => sum + pair.priority, 0);
    const maxPossibleUrgency = matched.length * this.urgencyPriority.emergent;

    return totalUrgency / maxPossibleUrgency;
  }

  /**
   * 多轮匹配迭代（用于赛季模式）
   */
  solveMultiRound(numRounds: number = 5): StableMatchingResult[] {
    const results: StableMatchingResult[] = [];
    let currentRequests = [...this.requests];

    for (let round = 0; round < numRounds; round++) {
      // 每轮添加一些新请求模拟真实场景
      // 这里简化处理，实际可以从数据源加载新请求
      const solver = new StableMatchingSolver(
        Array.from(this.departments.values()),
        currentRequests,
        this.deptPreferences
      );
      const result = solver.solve();
      results.push(result);

      // 更新请求状态为已处理（模拟）
      const matchedIds = new Set(result.matchedPairs.map(p => p.requestId));
      currentRequests = currentRequests.filter(r => !matchedIds.has(r.id) && r.status === 'pending');
    }

    return results;
  }

  /**
   * 获取匹配统计
   */
  getMatchingStats(result: StableMatchingResult): {
    totalRequests: number;
    matchedCount: number;
    unmatchedCount: number;
    avgWaitingTime: number;
    matchRate: number;
  } {
    const totalRequests = this.requests.filter(r => r.status === 'pending').length;
    const matchedCount = result.matchedPairs.length;
    const unmatchedCount = result.unmatchedRequests.length;

    const avgWaitingTime = matchedCount > 0
      ? result.matchedPairs.reduce((sum, p) => sum + p.waitingTime, 0) / matchedCount
      : 0;

    return {
      totalRequests,
      matchedCount,
      unmatchedCount,
      avgWaitingTime,
      matchRate: totalRequests > 0 ? matchedCount / totalRequests : 0
    };
  }
}

/**
 * 创建稳定匹配求解器
 */
export function createStableMatchingSolver(
  departments: Department[],
  requests: ConsultationRequest[]
): StableMatchingSolver {
  return new StableMatchingSolver(departments, requests);
}

export default {
  StableMatchingSolver,
  createStableMatchingSolver
};