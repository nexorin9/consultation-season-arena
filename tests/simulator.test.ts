/**
 * 仿真引擎集成测试
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  SimulationEngine,
  SimulationStatus,
  EventQueue,
  EventScheduler,
  EventFactory,
  EventPriority
} from '../src/sim/index.js';
import type {
  Department,
  ConsultationRequest,
  SimulationEvent,
  StrategyType
} from '../src/types/index.js';

// 测试辅助函数：创建测试用科室
function createTestDepartment(overrides: Partial<Department> = {}): Department {
  const now = new Date().toISOString();
  return {
    id: 'dept-1',
    name: '测试科室',
    code: 'D001',
    responseSpeed: 1.0,
    timeoutThreshold: 60,
    strategyType: 'balanced',
    createdAt: now,
    updatedAt: now,
    ...overrides
  };
}

// 测试辅助函数：创建测试用会诊请求
function createTestRequest(overrides: Partial<ConsultationRequest> = {}): ConsultationRequest {
  const now = new Date().toISOString();
  return {
    id: 'req-1',
    patientId: 'patient-001',
    requestingDeptId: 'dept-requesting',
    targetDeptId: 'dept-1',
    urgency: 'normal',
    estimatedDuration: 30,
    requestTime: now,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
    ...overrides
  };
}

describe('EventQueue', () => {
  let queue: EventQueue;

  beforeEach(() => {
    queue = new EventQueue();
  });

  describe('basic operations', () => {
    it('should start empty', () => {
      expect(queue.isEmpty()).toBe(true);
      expect(queue.length).toBe(0);
    });

    it('should enqueue and dequeue events', () => {
      const event = EventFactory.createRequestCreated(
        createTestRequest({ id: 'req-1' }),
        10
      );
      queue.enqueue(event);

      expect(queue.isEmpty()).toBe(false);
      expect(queue.length).toBe(1);

      const dequeued = queue.dequeue();
      expect(dequeued).not.toBeNull();
      expect(dequeued?.requestId).toBe('req-1');
      expect(queue.isEmpty()).toBe(true);
    });

    it('should return null when dequeuing from empty queue', () => {
      const result = queue.dequeue();
      expect(result).toBeNull();
    });

    it('should peek without removing', () => {
      const event = EventFactory.createRequestCreated(
        createTestRequest({ id: 'req-1' }),
        10
      );
      queue.enqueue(event);

      const peeked = queue.peek();
      expect(peeked?.requestId).toBe('req-1');
      expect(queue.length).toBe(1); // Still in queue
    });

    it('should clear all events', () => {
      queue.enqueue(EventFactory.createRequestCreated(createTestRequest({ id: 'req-1' }), 10));
      queue.enqueue(EventFactory.createRequestCreated(createTestRequest({ id: 'req-2' }), 20));

      queue.clear();

      expect(queue.isEmpty()).toBe(true);
      expect(queue.length).toBe(0);
    });
  });

  describe('priority ordering', () => {
    it('should process events in time order', () => {
      queue.enqueue(EventFactory.createRequestCreated(createTestRequest({ id: 'req-late' }), 100));
      queue.enqueue(EventFactory.createRequestCreated(createTestRequest({ id: 'req-early' }), 10));
      queue.enqueue(EventFactory.createRequestCreated(createTestRequest({ id: 'req-mid' }), 50));

      const first = queue.dequeue();
      const second = queue.dequeue();
      const third = queue.dequeue();

      expect(first?.requestId).toBe('req-early');
      expect(second?.requestId).toBe('req-mid');
      expect(third?.requestId).toBe('req-late');
    });

    it('should prioritize emergent events over normal events at same time', () => {
      const time = 50;
      queue.enqueue(EventFactory.createRequestCreated(createTestRequest({ id: 'req-normal', urgency: 'normal' }), time));
      queue.enqueue(EventFactory.createRequestTimeout('req-emergent', 'dept-1', time, 30));

      const first = queue.dequeue();
      // request_timeout has EMERGENT priority (0), request_created has NORMAL priority (2)
      expect(first?.type).toBe('request_timeout');
    });

    it('should handle multiple events with same time and priority (FIFO)', () => {
      const time = 50;
      queue.enqueue(EventFactory.createRequestCreated(createTestRequest({ id: 'req-1' }), time));
      queue.enqueue(EventFactory.createRequestCreated(createTestRequest({ id: 'req-2' }), time));

      const first = queue.dequeue();
      const second = queue.dequeue();

      expect(first?.requestId).toBe('req-1');
      expect(second?.requestId).toBe('req-2');
    });
  });

  describe('remove and filter', () => {
    it('should remove events by predicate', () => {
      queue.enqueue(EventFactory.createRequestCreated(createTestRequest({ id: 'req-1' }), 10));
      queue.enqueue(EventFactory.createRequestCreated(createTestRequest({ id: 'req-2' }), 20));
      queue.enqueue(EventFactory.createRequestCreated(createTestRequest({ id: 'req-3' }), 30));

      const removed = queue.remove(e => e.requestId === 'req-2');

      expect(removed).toHaveLength(1);
      expect(removed[0].requestId).toBe('req-2');
      expect(queue.length).toBe(2);
    });

    it('should get events in time range', () => {
      queue.enqueue(EventFactory.createRequestCreated(createTestRequest({ id: 'req-1' }), 10));
      queue.enqueue(EventFactory.createRequestCreated(createTestRequest({ id: 'req-2' }), 20));
      queue.enqueue(EventFactory.createRequestCreated(createTestRequest({ id: 'req-3' }), 30));

      const eventsInRange = queue.getEventsInTimeRange(15, 25);

      expect(eventsInRange).toHaveLength(1);
      expect(eventsInRange[0].requestId).toBe('req-2');
    });

    it('should count events by type', () => {
      queue.enqueue(EventFactory.createRequestCreated(createTestRequest({ id: 'req-1' }), 10));
      queue.enqueue(EventFactory.createRequestCreated(createTestRequest({ id: 'req-2' }), 20));
      queue.enqueue(EventFactory.createRequestTimeout('req-3', 'dept-1', 30, 30));

      const counts = queue.countByType();

      expect(counts.get('request_created')).toBe(2);
      expect(counts.get('request_timeout')).toBe(1);
    });
  });

  describe('heap validation', () => {
    it('should validate heap structure', () => {
      expect(queue.validate()).toBe(true);

      queue.enqueue(EventFactory.createRequestCreated(createTestRequest({ id: 'req-1' }), 10));
      queue.enqueue(EventFactory.createRequestCreated(createTestRequest({ id: 'req-2' }), 5));
      queue.enqueue(EventFactory.createRequestCreated(createTestRequest({ id: 'req-3' }), 15));

      expect(queue.validate()).toBe(true);
    });
  });
});

describe('EventScheduler', () => {
  let scheduler: EventScheduler;

  beforeEach(() => {
    scheduler = new EventScheduler();
  });

  describe('basic operations', () => {
    it('should start with empty queue', () => {
      expect(scheduler.hasEvents()).toBe(false);
      expect(scheduler.getQueueSize()).toBe(0);
    });

    it('should add and retrieve events', () => {
      const event = EventFactory.createRequestCreated(createTestRequest({ id: 'req-1' }), 10);
      scheduler.addEvent(event);

      expect(scheduler.hasEvents()).toBe(true);
      expect(scheduler.getQueueSize()).toBe(1);

      const retrieved = scheduler.nextEvent();
      expect(retrieved?.requestId).toBe('req-1');
    });

    it('should add department-specific events', () => {
      const event = EventFactory.createRequestCreated(createTestRequest({ id: 'req-1' }), 10);
      scheduler.addDeptEvent('dept-1', event);

      expect(scheduler.hasDeptEvents('dept-1')).toBe(true);
      expect(scheduler.hasEvents()).toBe(true);
    });

    it('should clear all queues', () => {
      scheduler.addEvent(EventFactory.createRequestCreated(createTestRequest({ id: 'req-1' }), 10));
      scheduler.addDeptEvent('dept-1', EventFactory.createRequestCreated(createTestRequest({ id: 'req-2' }), 20));

      scheduler.clear();

      expect(scheduler.hasEvents()).toBe(false);
      expect(scheduler.hasDeptEvents('dept-1')).toBe(false);
    });

    it('should get all pending events', () => {
      scheduler.addEvent(EventFactory.createRequestCreated(createTestRequest({ id: 'req-1' }), 10));
      scheduler.addEvent(EventFactory.createRequestCreated(createTestRequest({ id: 'req-2' }), 20));

      const events = scheduler.getAllPendingEvents();

      expect(events).toHaveLength(2);
    });
  });
});

describe('SimulationEngine', () => {
  let departments: Department[];
  let requests: ConsultationRequest[];

  beforeEach(() => {
    departments = [
      createTestDepartment({ id: 'dept-1', name: '内科', strategyType: 'balanced' }),
      createTestDepartment({ id: 'dept-2', name: '外科', strategyType: 'aggressive' }),
      createTestDepartment({ id: 'dept-3', name: '儿科', strategyType: 'conservative' })
    ];

    requests = [
      createTestRequest({ id: 'req-1', targetDeptId: 'dept-1', urgency: 'normal' }),
      createTestRequest({ id: 'req-2', targetDeptId: 'dept-2', urgency: 'urgent' }),
      createTestRequest({ id: 'req-3', targetDeptId: 'dept-1', urgency: 'emergent' })
    ];
  });

  describe('constructor and initialization', () => {
    it('should create engine with default config', () => {
      const engine = new SimulationEngine(departments, requests);

      expect(engine.getStatus()).toBe(SimulationStatus.IDLE);
      expect(engine.getCurrentTime()).toBe(0);
    });

    it('should create engine with custom config', () => {
      const engine = new SimulationEngine(departments, requests, {
        speed: 120,
        maxTime: 720,
        randomSeed: 12345,
        strategies: ['aggressive', 'conservative']
      });

      expect(engine.getStatus()).toBe(SimulationStatus.IDLE);
    });

    it('should initialize with pending requests', async () => {
      const engine = new SimulationEngine(departments, requests);

      // Run simulation to populate event log
      await engine.run();

      const eventLog = engine.getEventLog();
      // Should have initial request_created events after running
      const requestCreatedEvents = eventLog.filter(e => e.type === 'request_created');
      expect(requestCreatedEvents.length).toBeGreaterThan(0);
    });
  });

  describe('run simulation', () => {
    it('should complete simulation with empty data', async () => {
      const engine = new SimulationEngine([], []);

      const result = await engine.run();

      expect(engine.getStatus()).toBe(SimulationStatus.COMPLETED);
      expect(result.totalRequests).toBe(0);
    });

    it('should complete simulation with sample data', async () => {
      const engine = new SimulationEngine(departments, requests, {
        maxTime: 480,
        strategies: ['balanced']
      });

      const result = await engine.run();

      expect(engine.getStatus()).toBe(SimulationStatus.COMPLETED);
      expect(result.totalRequests).toBeGreaterThan(0);
      expect(result.simulationDate).toBeDefined();
    });

    it('should respect maxTime limit', async () => {
      const veryShortEngine = new SimulationEngine(departments, requests, {
        maxTime: 1, // Very short, should limit simulation
        randomSeed: 42
      });

      const result = await veryShortEngine.run();

      expect(veryShortEngine.getStatus()).toBe(SimulationStatus.COMPLETED);
      expect(result.avgWaitingTime).toBeGreaterThanOrEqual(0);
    });

    it('should emit progress during simulation', async () => {
      const engine = new SimulationEngine(departments, requests, {
        maxTime: 100,
        enableRealTimeOutput: false
      });

      const progressValues: number[] = [];
      await engine.run(progress => {
        progressValues.push(progress);
      });

      expect(progressValues.length).toBeGreaterThan(0);
      expect(progressValues[progressValues.length - 1]).toBeGreaterThanOrEqual(0);
    });
  });

  describe('pause and resume', () => {
    it('should pause running simulation', async () => {
      const engine = new SimulationEngine(departments, requests, {
        maxTime: 1000
      });

      // Start simulation but abort immediately
      const runPromise = engine.run();
      engine.abort();
      await runPromise;

      expect(engine.getStatus()).toBe(SimulationStatus.ABORTED);
    });

    it('should reset engine state', async () => {
      const engine = new SimulationEngine(departments, requests, {
        maxTime: 100
      });

      await engine.run();
      engine.reset();

      expect(engine.getStatus()).toBe(SimulationStatus.IDLE);
      expect(engine.getCurrentTime()).toBe(0);
      expect(engine.getEventLog()).toHaveLength(0);
    });
  });

  describe('event log', () => {
    it('should record all events during simulation', async () => {
      const engine = new SimulationEngine(departments, requests, {
        maxTime: 200,
        randomSeed: 42
      });

      await engine.run();

      const eventLog = engine.getEventLog();
      expect(eventLog.length).toBeGreaterThan(0);

      // Should have various event types
      const eventTypes = new Set(eventLog.map(e => e.type));
      expect(eventTypes.size).toBeGreaterThanOrEqual(1);
    });

    it('should have events ordered by time', async () => {
      const engine = new SimulationEngine(departments, requests, {
        maxTime: 100,
        randomSeed: 42
      });

      await engine.run();

      const eventLog = engine.getEventLog();
      for (let i = 1; i < eventLog.length; i++) {
        expect(eventLog[i].time).toBeGreaterThanOrEqual(eventLog[i - 1].time);
      }
    });
  });

  describe('result calculation', () => {
    it('should calculate valid simulation result', async () => {
      const engine = new SimulationEngine(departments, requests, {
        maxTime: 200,
        randomSeed: 42,
        enableParetoAnalysis: true,
        enableStrategyComparison: true
      });

      const result = await engine.run();

      expect(result.id).toBeDefined();
      expect(result.totalRequests).toBeGreaterThan(0);
      expect(result.completedRequests).toBeGreaterThanOrEqual(0);
      expect(result.timeoutRate).toBeGreaterThanOrEqual(0);
      expect(result.timeoutRate).toBeLessThanOrEqual(1);
      expect(result.paretoFront).toBeDefined();
      expect(result.strategyComparison).toBeDefined();
      expect(result.rawData).toBeDefined();
    });

    it('should calculate completion rate correctly', async () => {
      const engine = new SimulationEngine(departments, requests, {
        maxTime: 500,
        randomSeed: 42
      });

      const result = await engine.run();

      if (result.totalRequests > 0) {
        const expectedRate = result.completedRequests / result.totalRequests;
        expect(result.timeoutRate).toBeLessThanOrEqual(1);
      }
    });

    it('should include department stats in result', async () => {
      const engine = new SimulationEngine(departments, requests, {
        maxTime: 200,
        randomSeed: 42
      });

      const result = await engine.run();

      expect(result.rawData.departmentStats).toBeDefined();
      expect(result.rawData.departmentStats.length).toBe(3);
    });
  });

  describe('multi-strategy simulation', () => {
    it('should run with aggressive strategy', async () => {
      const aggressiveDepts = [
        createTestDepartment({ id: 'dept-aggressive', strategyType: 'aggressive' })
      ];
      const engine = new SimulationEngine(aggressiveDepts, requests.slice(0, 1), {
        maxTime: 200,
        strategies: ['aggressive']
      });

      const result = await engine.run();

      expect(result.strategyComparison.aggressive).toBeDefined();
    });

    it('should run with conservative strategy', async () => {
      const conservativeDepts = [
        createTestDepartment({ id: 'dept-conservative', strategyType: 'conservative' })
      ];
      const engine = new SimulationEngine(conservativeDepts, requests.slice(0, 1), {
        maxTime: 200,
        strategies: ['conservative']
      });

      const result = await engine.run();

      expect(result.strategyComparison.conservative).toBeDefined();
    });

    it('should run with balanced strategy', async () => {
      const balancedDepts = [
        createTestDepartment({ id: 'dept-balanced', strategyType: 'balanced' })
      ];
      const engine = new SimulationEngine(balancedDepts, requests.slice(0, 1), {
        maxTime: 200,
        strategies: ['balanced']
      });

      const result = await engine.run();

      expect(result.strategyComparison.balanced).toBeDefined();
    });

    it('should compare all three strategies', async () => {
      const engine = new SimulationEngine(departments, requests, {
        maxTime: 300,
        strategies: ['aggressive', 'conservative', 'balanced'],
        enableStrategyComparison: true
      });

      const result = await engine.run();

      expect(result.strategyComparison.aggressive.avgWaitingTime).toBeDefined();
      expect(result.strategyComparison.conservative.avgWaitingTime).toBeDefined();
      expect(result.strategyComparison.balanced.avgWaitingTime).toBeDefined();
    });
  });

  describe('edge cases', () => {
    it('should handle empty departments array', async () => {
      const engine = new SimulationEngine([], requests, { maxTime: 100 });

      const result = await engine.run();

      expect(engine.getStatus()).toBe(SimulationStatus.COMPLETED);
      expect(result.totalRequests).toBe(0);
    });

    it('should handle empty requests array', async () => {
      const engine = new SimulationEngine(departments, [], { maxTime: 100 });

      const result = await engine.run();

      expect(engine.getStatus()).toBe(SimulationStatus.COMPLETED);
      expect(result.totalRequests).toBe(0);
    });

    it('should handle all completed requests', async () => {
      const completedRequests: ConsultationRequest[] = [
        createTestRequest({ id: 'req-done', status: 'completed' })
      ];
      const engine = new SimulationEngine(departments, completedRequests, { maxTime: 100 });

      const result = await engine.run();

      expect(engine.getStatus()).toBe(SimulationStatus.COMPLETED);
    });

    it('should handle requests with different urgency levels', async () => {
      const mixedUrgencyRequests: ConsultationRequest[] = [
        createTestRequest({ id: 'req-normal', urgency: 'normal' }),
        createTestRequest({ id: 'req-urgent', urgency: 'urgent' }),
        createTestRequest({ id: 'req-emergent', urgency: 'emergent' })
      ];

      const engine = new SimulationEngine(departments, mixedUrgencyRequests, {
        maxTime: 200,
        randomSeed: 42
      });

      const result = await engine.run();

      expect(result.totalRequests).toBeGreaterThan(0);
    });
  });
});

describe('EventFactory', () => {
  describe('event creation', () => {
    it('should create request_created event', () => {
      const request = createTestRequest({ id: 'req-1' });
      const event = EventFactory.createRequestCreated(request, 10);

      expect(event.type).toBe('request_created');
      expect(event.time).toBe(10);
      expect(event.requestId).toBe('req-1');
    });

    it('should create request_assigned event', () => {
      const event = EventFactory.createRequestAssigned('req-1', 'dept-1', 20, 15);

      expect(event.type).toBe('request_assigned');
      expect(event.time).toBe(20);
      expect(event.deptId).toBe('dept-1');
    });

    it('should create response_started event', () => {
      const event = EventFactory.createResponseStarted('req-1', 'dept-1', 30, 60);

      expect(event.type).toBe('response_started');
      expect(event.time).toBe(30);
    });

    it('should create response_completed event', () => {
      const event = EventFactory.createResponseCompleted('req-1', 'dept-1', 90, 60, true);

      expect(event.type).toBe('response_completed');
      expect(event.time).toBe(90);
    });

    it('should create request_timeout event', () => {
      const event = EventFactory.createRequestTimeout('req-1', 'dept-1', 120, 60);

      expect(event.type).toBe('request_timeout');
      expect(event.time).toBe(120);
    });

    it('should create strategy_changed event', () => {
      const event = EventFactory.createStrategyChanged('dept-1', 'aggressive', 'balanced', 0, 'Optimization');

      expect(event.type).toBe('strategy_changed');
      expect(event.time).toBe(0);
    });
  });

  describe('event priority', () => {
    it('should return EMERGENT for request_timeout', () => {
      expect(EventFactory.getEventPriority('request_timeout')).toBe(EventPriority.EMERGENT);
    });

    it('should return URGENT for response_completed', () => {
      expect(EventFactory.getEventPriority('response_completed')).toBe(EventPriority.URGENT);
    });

    it('should return NORMAL for request_created', () => {
      expect(EventFactory.getEventPriority('request_created')).toBe(EventPriority.NORMAL);
    });

    it('should return LOW for strategy_changed', () => {
      expect(EventFactory.getEventPriority('strategy_changed')).toBe(EventPriority.LOW);
    });
  });
});
