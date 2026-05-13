/**
 * 仿真事件定义
 * 定义离散事件仿真中的各种事件类型
 */

import type {
  EventType,
  ConsultationRequest,
  Department,
  SimulationEvent
} from '../types/index.js';

/**
 * 事件优先级枚举
 */
export enum EventPriority {
  EMERGENT = 0,   // 紧急事件（最高优先级）
  URGENT = 1,     // 重要事件
  NORMAL = 2,     // 普通事件
  LOW = 3         // 低优先级事件
}

/**
 * 事件数据联合类型
 */
export type EventData =
  | RequestCreatedEvent
  | RequestAssignedEvent
  | ResponseStartedEvent
  | ResponseCompletedEvent
  | RequestTimeoutEvent
  | StrategyChangedEvent;

/**
 * 请求创建事件
 */
export interface RequestCreatedEvent {
  type: 'request_created';
  requestId: string;
  patientId: string;
  requestingDeptId: string;
  targetDeptId: string;
  urgency: 'normal' | 'urgent' | 'emergent';
  estimatedDuration: number;
  requestTime: string;
}

/**
 * 请求分配事件
 */
export interface RequestAssignedEvent {
  type: 'request_assigned';
  requestId: string;
  targetDeptId: string;
  assignedAt: string;
  waitingTimeEstimate: number;
}

/**
 * 响应开始事件
 */
export interface ResponseStartedEvent {
  type: 'response_started';
  requestId: string;
  deptId: string;
  startTime: string;
  expectedDuration: number;
}

/**
 * 响应完成事件
 */
export interface ResponseCompletedEvent {
  type: 'response_completed';
  requestId: string;
  deptId: string;
  endTime: string;
  actualDuration: number;
  success: boolean;
}

/**
 * 请求超时事件
 */
export interface RequestTimeoutEvent {
  type: 'request_timeout';
  requestId: string;
  deptId: string | null;
  timeoutAt: string;
  waitedMinutes: number;
}

/**
 * 策略变更事件
 */
export interface StrategyChangedEvent {
  type: 'strategy_changed';
  deptId: string;
  previousStrategy: string;
  newStrategy: string;
  changedAt: string;
  reason: string;
}

/**
 * 事件工厂类
 */
export class EventFactory {
  /**
   * 创建请求创建事件
   */
  static createRequestCreated(
    request: ConsultationRequest,
    currentTime: number
  ): SimulationEvent {
    return {
      type: 'request_created',
      time: currentTime,
      requestId: request.id,
      data: {
        requestId: request.id,
        patientId: request.patientId,
        requestingDeptId: request.requestingDeptId,
        targetDeptId: request.targetDeptId,
        urgency: request.urgency,
        estimatedDuration: request.estimatedDuration,
        requestTime: request.requestTime
      }
    };
  }

  /**
   * 创建请求分配事件
   */
  static createRequestAssigned(
    requestId: string,
    targetDeptId: string,
    currentTime: number,
    waitingTimeEstimate: number
  ): SimulationEvent {
    return {
      type: 'request_assigned',
      time: currentTime,
      deptId: targetDeptId,
      requestId,
      data: {
        requestId,
        targetDeptId,
        assignedAt: new Date().toISOString(),
        waitingTimeEstimate
      }
    };
  }

  /**
   * 创建响应开始事件
   */
  static createResponseStarted(
    requestId: string,
    deptId: string,
    currentTime: number,
    expectedDuration: number
  ): SimulationEvent {
    return {
      type: 'response_started',
      time: currentTime,
      deptId,
      requestId,
      data: {
        requestId,
        deptId,
        startTime: new Date().toISOString(),
        expectedDuration
      }
    };
  }

  /**
   * 创建响应完成事件
   */
  static createResponseCompleted(
    requestId: string,
    deptId: string,
    currentTime: number,
    actualDuration: number,
    success: boolean = true
  ): SimulationEvent {
    return {
      type: 'response_completed',
      time: currentTime,
      deptId,
      requestId,
      data: {
        requestId,
        deptId,
        endTime: new Date().toISOString(),
        actualDuration,
        success
      }
    };
  }

  /**
   * 创建请求超时事件
   */
  static createRequestTimeout(
    requestId: string,
    deptId: string | null,
    currentTime: number,
    waitedMinutes: number
  ): SimulationEvent {
    return {
      type: 'request_timeout',
      time: currentTime,
      deptId: deptId ?? undefined,
      requestId,
      data: {
        requestId,
        deptId,
        timeoutAt: new Date().toISOString(),
        waitedMinutes
      }
    };
  }

  /**
   * 创建策略变更事件
   */
  static createStrategyChanged(
    deptId: string,
    previousStrategy: string,
    newStrategy: string,
    currentTime: number,
    reason: string
  ): SimulationEvent {
    return {
      type: 'strategy_changed',
      time: currentTime,
      deptId,
      data: {
        deptId,
        previousStrategy,
        newStrategy,
        changedAt: new Date().toISOString(),
        reason
      }
    };
  }

  /**
   * 获取事件的优先级
   */
  static getEventPriority(eventType: EventType): EventPriority {
    switch (eventType) {
      case 'request_timeout':
        return EventPriority.EMERGENT;
      case 'response_completed':
        return EventPriority.URGENT;
      case 'response_started':
        return EventPriority.NORMAL;
      case 'request_created':
      case 'request_assigned':
        return EventPriority.NORMAL;
      case 'strategy_changed':
        return EventPriority.LOW;
      default:
        return EventPriority.NORMAL;
    }
  }

  /**
   * 从事件数据中提取请求ID（如果存在）
   */
  static extractRequestId(data: Record<string, unknown>): string | undefined {
    return data.requestId as string | undefined;
  }

  /**
   * 从事件数据中提取科室ID（如果存在）
   */
  static extractDeptId(data: Record<string, unknown>): string | undefined {
    return data.deptId as string | undefined;
  }
}

/**
 * 事件序列化工具
 */
export function serializeEvent(event: SimulationEvent): string {
  return JSON.stringify(event);
}

/**
 * 事件反序列化工具
 */
export function deserializeEvent(json: string): SimulationEvent {
  return JSON.parse(json) as SimulationEvent;
}

/**
 * 比较两个事件的优先级
 * 返回负数表示 a 优先级低于 b
 */
export function compareEventPriority(a: SimulationEvent, b: SimulationEvent): number {
  const priorityA = EventFactory.getEventPriority(a.type);
  const priorityB = EventFactory.getEventPriority(b.type);

  if (priorityA !== priorityB) {
    return priorityA - priorityB;
  }

  // 优先级相同时，按时间排序
  return a.time - b.time;
}

export default {
  EventPriority,
  EventFactory,
  serializeEvent,
  deserializeEvent,
  compareEventPriority
};