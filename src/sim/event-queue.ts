/**
 * 事件优先级队列
 * 基于最小堆实现，支持按时间和优先级排序
 */

import type { SimulationEvent, EventType } from '../types/index.js';
import { EventPriority, EventFactory, compareEventPriority } from './event.js';

/**
 * 优先级队列节点
 */
interface QueueNode {
  event: SimulationEvent;
  priority: number;  // 综合优先级（时间 + EventPriority）
  sequence: number;  // 序列号，保证相同优先级时按入队顺序
}

/**
 * 事件优先级队列类
 * 使用最小堆实现，O(log n) 的插入和删除
 */
export class EventQueue {
  private heap: QueueNode[];
  private sequenceCounter: number;
  private size: number;

  constructor() {
    this.heap = [];
    this.sequenceCounter = 0;
    this.size = 0;
  }

  /**
   * 获取队列大小
   */
  get length(): number {
    return this.size;
  }

  /**
   * 检查队列是否为空
   */
  isEmpty(): boolean {
    return this.size === 0;
  }

  /**
   * 清空队列
   */
  clear(): void {
    this.heap = [];
    this.size = 0;
    this.sequenceCounter = 0;
  }

  /**
   * 入队：添加事件到队列
   */
  enqueue(event: SimulationEvent): void {
    const priority = this.calculatePriority(event);
    const node: QueueNode = {
      event,
      priority,
      sequence: this.sequenceCounter++
    };

    this.heap.push(node);
    this.size++;
    this.bubbleUp(this.heap.length - 1);
  }

  /**
   * 出队：取出最高优先级的事件
   */
  dequeue(): SimulationEvent | null {
    if (this.isEmpty()) {
      return null;
    }

    const result = this.heap[0].event;
    const last = this.heap.pop()!;
    this.size--;

    if (!this.isEmpty()) {
      this.heap[0] = last;
      this.bubbleDown(0);
    }

    return result;
  }

  /**
   * 查看最高优先级事件（不取出）
   */
  peek(): SimulationEvent | null {
    return this.isEmpty() ? null : this.heap[0].event;
  }

  /**
   * 查看指定类型的事件（不取出）
   */
  peekByType(type: EventType): SimulationEvent | null {
    let earliest: SimulationEvent | null = null;
    let earliestTime = Infinity;

    for (const node of this.heap) {
      if (node.event.type === type && node.event.time < earliestTime) {
        earliest = node.event;
        earliestTime = node.event.time;
      }
    }

    return earliest;
  }

  /**
   * 移除指定事件
   */
  remove(predicate: (event: SimulationEvent) => boolean): SimulationEvent[] {
    const removed: SimulationEvent[] = [];
    const remaining: QueueNode[] = [];

    for (const node of this.heap) {
      if (predicate(node.event)) {
        removed.push(node.event);
        this.size--;
      } else {
        remaining.push(node);
      }
    }

    this.heap = remaining;
    this.rebuildHeap();

    return removed;
  }

  /**
   * 获取所有事件（不改变队列）
   */
  getAllEvents(): SimulationEvent[] {
    return this.heap.map(node => node.event);
  }

  /**
   * 获取指定时间范围内的事件
   */
  getEventsInTimeRange(startTime: number, endTime: number): SimulationEvent[] {
    return this.heap
      .map(node => node.event)
      .filter(event => event.time >= startTime && event.time <= endTime);
  }

  /**
   * 按事件类型统计数量
   */
  countByType(): Map<EventType, number> {
    const counts = new Map<EventType, number>();

    for (const node of this.heap) {
      const type = node.event.type;
      counts.set(type, (counts.get(type) || 0) + 1);
    }

    return counts;
  }

  /**
   * 计算事件优先级
   * 优先级 = 时间 * 10 + EventPriority
   * 这样可以保证：时间相同时按 EventPriority 排序，时间不同时按时间排序
   */
  private calculatePriority(event: SimulationEvent): number {
    const eventPriority = EventFactory.getEventPriority(event.type);
    // 时间权重很大，保证按时间顺序处理
    return event.time * 10 + eventPriority;
  }

  /**
   * 向上调整（最小堆上浮）
   */
  private bubbleUp(index: number): void {
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);

      if (this.heap[parentIndex].priority <= this.heap[index].priority) {
        break;
      }

      // 交换
      [this.heap[parentIndex], this.heap[index]] = [this.heap[index], this.heap[parentIndex]];
      index = parentIndex;
    }
  }

  /**
   * 向下调整（最小堆下沉）
   */
  private bubbleDown(index: number): void {
    while (true) {
      const leftChild = 2 * index + 1;
      const rightChild = 2 * index + 2;
      let smallest = index;

      if (leftChild < this.heap.length &&
          this.heap[leftChild].priority < this.heap[smallest].priority) {
        smallest = leftChild;
      }

      if (rightChild < this.heap.length &&
          this.heap[rightChild].priority < this.heap[smallest].priority) {
        smallest = rightChild;
      }

      if (smallest === index) {
        break;
      }

      // 交换
      [this.heap[smallest], this.heap[index]] = [this.heap[index], this.heap[smallest]];
      index = smallest;
    }
  }

  /**
   * 重建堆（用于批量删除后）
   */
  private rebuildHeap(): void {
    // 从最后一个非叶子节点开始下沉
    for (let i = Math.floor(this.heap.length / 2) - 1; i >= 0; i--) {
      this.bubbleDown(i);
    }
  }

  /**
   * 打印队列状态（调试用）
   */
  toString(): string {
    return `EventQueue(size=${this.size}, seq=${this.sequenceCounter})`;
  }

  /**
   * 验证堆结构完整性（调试用）
   */
  validate(): boolean {
    for (let i = 0; i < this.heap.length; i++) {
      const left = 2 * i + 1;
      const right = 2 * i + 2;

      if (left < this.heap.length && this.heap[i].priority > this.heap[left].priority) {
        return false;
      }

      if (right < this.heap.length && this.heap[i].priority > this.heap[right].priority) {
        return false;
      }
    }

    return true;
  }
}

/**
 * 事件调度器
 * 管理多个事件队列，支持按科室或类型分组
 */
export class EventScheduler {
  private globalQueue: EventQueue;
  private deptQueues: Map<string, EventQueue>;
  private typeQueues: Map<EventType, EventQueue>;

  constructor() {
    this.globalQueue = new EventQueue();
    this.deptQueues = new Map();
    this.typeQueues = new Map();
  }

  /**
   * 添加全局事件
   */
  addEvent(event: SimulationEvent): void {
    this.globalQueue.enqueue(event);
  }

  /**
   * 添加科室特定事件
   */
  addDeptEvent(deptId: string, event: SimulationEvent): void {
    if (!this.deptQueues.has(deptId)) {
      this.deptQueues.set(deptId, new EventQueue());
    }
    this.deptQueues.get(deptId)!.enqueue(event);
    this.globalQueue.enqueue(event);
  }

  /**
   * 获取下一事件
   */
  nextEvent(): SimulationEvent | null {
    return this.globalQueue.dequeue();
  }

  /**
   * 获取指定科室的下一事件
   */
  nextDeptEvent(deptId: string): SimulationEvent | null {
    const queue = this.deptQueues.get(deptId);
    return queue ? queue.dequeue() : null;
  }

  /**
   * 检查是否有待处理事件
   */
  hasEvents(): boolean {
    return !this.globalQueue.isEmpty();
  }

  /**
   * 检查指定科室是否有待处理事件
   */
  hasDeptEvents(deptId: string): boolean {
    const queue = this.deptQueues.get(deptId);
    return queue ? !queue.isEmpty() : false;
  }

  /**
   * 获取队列大小
   */
  getQueueSize(): number {
    return this.globalQueue.length;
  }

  /**
   * 清空所有队列
   */
  clear(): void {
    this.globalQueue.clear();
    this.deptQueues.clear();
    this.typeQueues.clear();
  }

  /**
   * 获取所有待处理事件
   */
  getAllPendingEvents(): SimulationEvent[] {
    return this.globalQueue.getAllEvents();
  }
}

export default {
  EventQueue,
  EventScheduler
};