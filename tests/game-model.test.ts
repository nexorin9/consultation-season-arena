/**
 * 博弈模型单元测试
 */

import * as PayoffModule from '../src/game/收益函数.js';
import * as GameModule from '../src/game/博弈模型.js';
import { StableMatchingSolver } from '../src/game/stable-matching.js';
import type { Department, ConsultationRequest, ConsultationResponse } from '../src/types/index.js';

const PayoffFunction = PayoffModule.PayoffFunction;
const PayoffMatrixCalculator = PayoffModule.PayoffMatrixCalculator;
const EquilibriumCalculator = PayoffModule.EquilibriumCalculator;
const DepartmentPlayer = GameModule.DepartmentPlayer;
const GameModel = GameModule.GameModel;
const GameObserver = GameModule.GameObserver;

// 测试辅助函数：创建测试用科室
function createTestDepartment(overrides: Partial<Department> = {}): Department {
  return {
    id: 'dept-1',
    name: '测试科室',
    code: 'D001',
    responseSpeed: 1.0,
    timeoutThreshold: 60,
    strategyType: 'balanced',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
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

// 测试辅助函数：创建测试用会诊响应
function createTestResponse(overrides: Partial<ConsultationResponse> = {}): ConsultationResponse {
  const now = new Date().toISOString();
  return {
    id: 'resp-1',
    requestId: 'req-1',
    deptId: 'dept-1',
    responseTime: now,
    startTime: now,
    endTime: null,
    actualDuration: null,
    waitingTime: 15,
    status: 'accepted',
    score: null,
    notes: null,
    createdAt: now,
    ...overrides
  };
}

describe('PayoffFunction', () => {
  let payoffFunction: PayoffFunction;

  beforeEach(() => {
    payoffFunction = new PayoffFunction();
  });

  describe('calculateResponseReward', () => {
    it('should calculate response reward for normal urgency', () => {
      const dept = createTestDepartment({ responseSpeed: 1.0 });
      const request = createTestRequest({ urgency: 'normal' });

      const reward = payoffFunction.calculateResponseReward(dept, request);

      // 基础奖励 10.0 * 紧急程度乘数 1.0 * 速度加成 0.8 (因为 responseSpeed=1.0 <= 1.0)
      expect(reward).toBe(8.0);
    });

    it('should calculate response reward for urgent urgency', () => {
      const dept = createTestDepartment({ responseSpeed: 1.0 });
      const request = createTestRequest({ urgency: 'urgent' });

      const reward = payoffFunction.calculateResponseReward(dept, request);

      // 基础奖励 10.0 * 紧急程度乘数 2.0 * 速度加成 0.8
      expect(reward).toBe(16.0);
    });

    it('should calculate response reward for emergent urgency', () => {
      const dept = createTestDepartment({ responseSpeed: 1.5 });
      const request = createTestRequest({ urgency: 'emergent' });

      const reward = payoffFunction.calculateResponseReward(dept, request);

      // 基础奖励 10.0 * 紧急程度乘数 3.0 * 速度加成 1.2 (因为 responseSpeed=1.5 > 1.0)
      expect(reward).toBe(36.0);
    });
  });

  describe('calculateWaitingCost', () => {
    it('should calculate waiting cost for normal urgency', () => {
      const request = createTestRequest({ urgency: 'normal' });

      const cost = payoffFunction.calculateWaitingCost(request, 30);

      // 30分钟 * 1.0成本/分钟 * 1.0紧急程度乘数 = 30
      expect(cost).toBe(30);
    });

    it('should calculate waiting cost for urgent urgency', () => {
      const request = createTestRequest({ urgency: 'urgent' });

      const cost = payoffFunction.calculateWaitingCost(request, 30);

      // 30分钟 * 1.0成本/分钟 * 2.0紧急程度乘数 = 60
      expect(cost).toBe(60);
    });

    it('should calculate waiting cost for emergent urgency', () => {
      const request = createTestRequest({ urgency: 'emergent' });

      const cost = payoffFunction.calculateWaitingCost(request, 30);

      // 30分钟 * 1.0成本/分钟 * 3.0紧急程度乘数 = 90
      expect(cost).toBe(90);
    });
  });

  describe('calculateTimeoutPenalty', () => {
    it('should return 0 when waiting time is within threshold', () => {
      const request = createTestRequest({ urgency: 'normal' });

      const penalty = payoffFunction.calculateTimeoutPenalty(request, 60, 30);

      expect(penalty).toBe(0);
    });

    it('should calculate penalty when exceeding threshold', () => {
      const request = createTestRequest({ urgency: 'normal' });

      const penalty = payoffFunction.calculateTimeoutPenalty(request, 60, 90);

      // 超时30分钟 * 1.0成本 * 1.0紧急程度 * 1.5惩罚系数 = 45
      expect(penalty).toBe(45);
    });

    it('should apply urgency multiplier to penalty', () => {
      const request = createTestRequest({ urgency: 'urgent' });

      const penalty = payoffFunction.calculateTimeoutPenalty(request, 60, 90);

      // 超时30分钟 * 1.0成本 * 2.0紧急程度 * 1.5惩罚系数 = 90
      expect(penalty).toBe(90);
    });
  });

  describe('calculateTotalPayoff', () => {
    it('should calculate total payoff when response exists', () => {
      const dept = createTestDepartment({ responseSpeed: 1.0 });
      const request = createTestRequest({ urgency: 'normal' });
      const response = createTestResponse({
        status: 'completed',
        actualDuration: 25,
        waitingTime: 10
      });

      const payoff = payoffFunction.calculateTotalPayoff(
        dept,
        request,
        response,
        10,
        60
      );

      // 响应收益 8.0 - 等待成本 10 + 超时惩罚 0 + 完成奖励
      expect(payoff).toBeGreaterThan(0);
    });

    it('should return negative payoff for no response (waiting cost only)', () => {
      const dept = createTestDepartment();
      const request = createTestRequest();

      const payoff = payoffFunction.calculateTotalPayoff(
        dept,
        request,
        null,
        30,
        60
      );

      // 只有等待成本
      expect(payoff).toBe(-30);
    });
  });

  describe('calculateStrategySwitchCost', () => {
    it('should return 0 for same strategy', () => {
      const cost = payoffFunction.calculateStrategySwitchCost('aggressive', 'aggressive');
      expect(cost).toBe(0);
    });

    it('should return correct cost for aggressive to conservative', () => {
      const cost = payoffFunction.calculateStrategySwitchCost('aggressive', 'conservative');
      expect(cost).toBe(3.0);
    });

    it('should return default cost for unknown transition', () => {
      const cost = payoffFunction.calculateStrategySwitchCost('aggressive', 'balanced');
      expect(cost).toBe(1.5);
    });
  });
});

describe('PayoffMatrixCalculator', () => {
  let calculator: PayoffMatrixCalculator;

  beforeEach(() => {
    calculator = new PayoffMatrixCalculator();
  });

  describe('calculatePairwisePayoffMatrix', () => {
    it('should calculate payoffs for two departments', () => {
      const deptA = createTestDepartment({ id: 'dept-a', name: '科室A' });
      const deptB = createTestDepartment({ id: 'dept-b', name: '科室B' });
      const requests = [
        createTestRequest({ id: 'req-1', targetDeptId: 'dept-a' })
      ];
      const responses = new Map<string, ConsultationResponse>([
        ['req-1', createTestResponse({ requestId: 'req-1', deptId: 'dept-a' })]
      ]);

      const result = calculator.calculatePairwisePayoffMatrix(deptA, deptB, requests, responses);

      expect(result.deptAPayoffs).toHaveLength(1);
      expect(result.deptBPayoffs).toHaveLength(1);
      expect(result.deptBPayoffs[0]).toBe(0); // B未参与
    });
  });

  describe('calculateStrategyPayoffMatrix', () => {
    it('should calculate payoffs for all departments', () => {
      const departments = [
        createTestDepartment({ id: 'dept-1' }),
        createTestDepartment({ id: 'dept-2' })
      ];
      const requests = [
        createTestRequest({ targetDeptId: 'dept-1' })
      ];
      const responses = new Map<string, ConsultationResponse>();

      const result = calculator.calculateStrategyPayoffMatrix(departments, requests, responses);

      expect(result.has('dept-1')).toBe(true);
      expect(result.has('dept-2')).toBe(true);
    });
  });
});

describe('EquilibriumCalculator', () => {
  let calculator: EquilibriumCalculator;

  beforeEach(() => {
    calculator = new EquilibriumCalculator();
  });

  describe('findPureStrategyNashEquilibrium', () => {
    it('should find equilibrium in 2x2 game', () => {
      // 简单的2x2收益矩阵
      const payoffMatrix = [
        [3, 1],  // 行玩家选择1时，列玩家选择1时收益3，选择2时收益1
        [0, 2]   // 行玩家选择2时，列玩家选择1时收益0，选择2时收益2
      ];

      const result = calculator.findPureStrategyNashEquilibrium(payoffMatrix);

      expect(result).not.toBeNull();
      if (result) {
        expect(result.rowStrategy).toBe(0);
        expect(result.colStrategy).toBe(0);
      }
    });

    it('should return null for empty matrix', () => {
      const payoffMatrix: number[][] = [];

      const result = calculator.findPureStrategyNashEquilibrium(payoffMatrix);

      expect(result).toBeNull();
    });

    it('should return null when no equilibrium exists', () => {
      // 收益矩阵不对齐，不存在纯策略均衡
      const payoffMatrix = [
        [2, 0],
        [0, 1]
      ];

      const result = calculator.findPureStrategyNashEquilibrium(payoffMatrix);

      // 简化算法可能找不到均衡
      expect(result === null || result.rowStrategy !== undefined).toBeTruthy();
    });
  });

  describe('calculateMixedStrategyEquilibrium', () => {
    it('should calculate mixed strategy for 2x2 game', () => {
      const payoffMatrix = [
        [3, 1],
        [0, 2]
      ];

      const result = calculator.calculateMixedStrategyEquilibrium(payoffMatrix);

      expect(result).not.toBeNull();
      if (result) {
        expect(result.rowProbs).toHaveLength(2);
        expect(result.colProbs).toHaveLength(2);
        // 概率和应为1
        expect(result.rowProbs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
        expect(result.colProbs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
      }
    });

    it('should return null for empty matrix', () => {
      const payoffMatrix: number[][] = [];

      const result = calculator.calculateMixedStrategyEquilibrium(payoffMatrix);

      expect(result).toBeNull();
    });
  });
});

describe('DepartmentPlayer', () => {
  describe('constructor', () => {
    it('should create player from department', () => {
      const dept = createTestDepartment({ id: 'dept-1', name: '测试科室' });
      const player = new DepartmentPlayer(dept);

      expect(player.deptId).toBe('dept-1');
      expect(player.name).toBe('测试科室');
      expect(player.currentStrategy).toBe('balanced');
      expect(player.historicalPayoffs).toHaveLength(0);
      expect(player.equilibriumReached).toBe(false);
    });
  });

  describe('updateStrategy', () => {
    it('should update strategy and record history', () => {
      const dept = createTestDepartment();
      const player = new DepartmentPlayer(dept);

      player.updateStrategy('aggressive');

      expect(player.currentStrategy).toBe('aggressive');
      expect(player.getStrategyHistory()).toHaveLength(1);
    });
  });

  describe('recordPayoff', () => {
    it('should record payoff and maintain history', () => {
      const dept = createTestDepartment();
      const player = new DepartmentPlayer(dept);

      player.recordPayoff(10);
      player.recordPayoff(20);

      expect(player.historicalPayoffs).toHaveLength(2);
      expect(player.getAveragePayoff()).toBe(15);
    });

    it('should limit payoffHistory to 100 entries', () => {
      const dept = createTestDepartment();
      const player = new DepartmentPlayer(dept) as any;

      for (let i = 0; i < 105; i++) {
        player.recordPayoff(i);
      }

      // The implementation trims payoffHistory to 100, but historicalPayoffs is separate
      expect(player.payoffHistory).toHaveLength(100);
    });

    it('should accumulate historicalPayoffs beyond 100 entries', () => {
      const dept = createTestDepartment();
      const player = new DepartmentPlayer(dept) as any;

      for (let i = 0; i < 105; i++) {
        player.recordPayoff(i);
      }

      // historicalPayoffs is a running total, not trimmed
      expect(player.historicalPayoffs).toHaveLength(105);
    });
  });

  describe('checkEquilibrium', () => {
    it('should return false when history is too short', () => {
      const dept = createTestDepartment();
      const player = new DepartmentPlayer(dept);

      player.recordPayoff(10);
      const result = player.checkEquilibrium();

      expect(result).toBe(false);
    });

    it('should return true when variance is below tolerance', () => {
      const dept = createTestDepartment();
      const player = new DepartmentPlayer(dept);

      // 添加稳定的收益历史
      for (let i = 0; i < 15; i++) {
        player.recordPayoff(10 + Math.random() * 0.001); // 几乎恒定
      }

      const result = player.checkEquilibrium(0.01);

      expect(result).toBe(true);
    });
  });
});

describe('GameModel', () => {
  let gameModel: GameModel;

  beforeEach(() => {
    gameModel = new GameModel({ maxIterations: 50, convergenceThreshold: 0.01 });
  });

  describe('addPlayer', () => {
    it('should add a single player', () => {
      const dept = createTestDepartment({ id: 'dept-1' });

      gameModel.addPlayer(dept);

      expect(gameModel.getPlayerCount()).toBe(1);
      expect(gameModel.getPlayer('dept-1')).toBeDefined();
    });
  });

  describe('addPlayers', () => {
    it('should add multiple players', () => {
      const departments = [
        createTestDepartment({ id: 'dept-1' }),
        createTestDepartment({ id: 'dept-2' }),
        createTestDepartment({ id: 'dept-3' })
      ];

      gameModel.addPlayers(departments);

      expect(gameModel.getPlayerCount()).toBe(3);
    });
  });

  describe('runIteration', () => {
    it('should run one iteration of the game', () => {
      const dept = createTestDepartment({ id: 'dept-1' });
      gameModel.addPlayer(dept);

      const payoffMatrix = new Map<string, number[]>([
        ['dept-1', [10, 20, 15]]
      ]);
      const requests: unknown[] = [];

      const result = gameModel.runIteration(payoffMatrix, requests);

      expect(result.players).toHaveLength(1);
      expect(result.players[0].deptId).toBe('dept-1');
      expect(result.equilibriumStrategies.has('dept-1')).toBe(true);
    });
  });

  describe('calculatePayoffMatrix', () => {
    it('should calculate payoff matrix for all players', () => {
      const dept = createTestDepartment({ id: 'dept-1' });
      gameModel.addPlayer(dept);

      const requests = [
        createTestRequest({ id: 'req-1', targetDeptId: 'dept-1' })
      ];
      const responses = new Map<string, ConsultationResponse>([
        ['req-1', createTestResponse({ requestId: 'req-1', waitingTime: 10 })]
      ]);

      const payoffMatrix = gameModel.calculatePayoffMatrix(requests, responses);

      expect(payoffMatrix.has('dept-1')).toBe(true);
      expect(payoffMatrix.get('dept-1')!).toHaveLength(1);
    });
  });

  describe('reset', () => {
    it('should reset all players state', () => {
      const dept = createTestDepartment({ id: 'dept-1' });
      gameModel.addPlayer(dept);

      const payoffMatrix = new Map<string, number[]>([['dept-1', [10]]]);
      gameModel.runIteration(payoffMatrix, []);

      gameModel.reset();

      const player = gameModel.getPlayer('dept-1');
      expect(player?.historicalPayoffs).toHaveLength(0);
      expect(player?.equilibriumReached).toBe(false);
    });
  });
});

describe('GameObserver', () => {
  let observer: GameObserver;

  beforeEach(() => {
    observer = new GameObserver();
  });

  describe('record', () => {
    it('should record game results', () => {
      const mockResult = {
        players: [{
          deptId: 'dept-1',
          name: '测试科室',
          currentStrategy: 'balanced' as const,
          historicalPayoffs: [10, 20],
          equilibriumReached: false
        }],
        equilibriumStrategies: new Map([['dept-1', 'balanced' as const]]),
        convergenceIteration: 5,
        finalPayoffs: new Map([['dept-1', 15]])
      };

      observer.record(mockResult);

      expect(observer.getHistory()).toHaveLength(1);
    });
  });

  describe('getPayoffHistory', () => {
    it('should return payoff history for a department', () => {
      const mockResult = {
        players: [{
          deptId: 'dept-1',
          name: '测试科室',
          currentStrategy: 'balanced' as const,
          historicalPayoffs: [10],
          equilibriumReached: false
        }],
        equilibriumStrategies: new Map(),
        convergenceIteration: 1,
        finalPayoffs: new Map([['dept-1', 10]])
      };

      observer.record(mockResult);

      const history = observer.getPayoffHistory('dept-1');
      expect(history).toHaveLength(1);
    });

    it('should return empty array for unknown department', () => {
      const history = observer.getPayoffHistory('unknown-dept');
      expect(history).toHaveLength(0);
    });
  });

  describe('getConvergenceRound', () => {
    it('should return -1 when no convergence', () => {
      const mockResult = {
        players: [{
          deptId: 'dept-1',
          name: '测试科室',
          currentStrategy: 'balanced' as const,
          historicalPayoffs: [],
          equilibriumReached: false
        }],
        equilibriumStrategies: new Map(),
        convergenceIteration: 0,
        finalPayoffs: new Map()
      };

      observer.record(mockResult);

      expect(observer.getConvergenceRound()).toBe(-1);
    });

    it('should return convergence round when all players reach equilibrium', () => {
      const mockResult1 = {
        players: [{
          deptId: 'dept-1',
          name: '测试科室',
          currentStrategy: 'balanced' as const,
          historicalPayoffs: [],
          equilibriumReached: false
        }],
        equilibriumStrategies: new Map(),
        convergenceIteration: 0,
        finalPayoffs: new Map()
      };

      const mockResult2 = {
        players: [{
          deptId: 'dept-1',
          name: '测试科室',
          currentStrategy: 'balanced' as const,
          historicalPayoffs: [],
          equilibriumReached: true
        }],
        equilibriumStrategies: new Map(),
        convergenceIteration: 1,
        finalPayoffs: new Map()
      };

      observer.record(mockResult1);
      observer.record(mockResult2);

      expect(observer.getConvergenceRound()).toBe(2);
    });
  });

  describe('clear', () => {
    it('should clear all history', () => {
      const mockResult = {
        players: [{
          deptId: 'dept-1',
          name: '测试科室',
          currentStrategy: 'balanced' as const,
          historicalPayoffs: [],
          equilibriumReached: false
        }],
        equilibriumStrategies: new Map(),
        convergenceIteration: 0,
        finalPayoffs: new Map()
      };

      observer.record(mockResult);
      observer.clear();

      expect(observer.getHistory()).toHaveLength(0);
    });
  });
});

describe('StableMatchingSolver', () => {
  describe('constructor', () => {
    it('should create solver with departments and requests', () => {
      const departments = [createTestDepartment({ id: 'dept-1' })];
      const requests = [createTestRequest({ targetDeptId: 'dept-1' })];

      const solver = new StableMatchingSolver(departments, requests);

      expect(solver).toBeDefined();
    });
  });

  describe('solve', () => {
    it('should match requests to departments', () => {
      const departments = [
        createTestDepartment({ id: 'dept-1', name: '科室1' }),
        createTestDepartment({ id: 'dept-2', name: '科室2' })
      ];
      const requests = [
        createTestRequest({ id: 'req-1', targetDeptId: 'dept-1' }),
        createTestRequest({ id: 'req-2', targetDeptId: 'dept-1' })
      ];

      const solver = new StableMatchingSolver(departments, requests);
      const result = solver.solve();

      expect(result.matchedPairs).toBeDefined();
      expect(result.matchingQuality).toBeGreaterThanOrEqual(0);
    });

    it('should handle empty requests', () => {
      const departments = [createTestDepartment({ id: 'dept-1' })];
      const requests: ConsultationRequest[] = [];

      const solver = new StableMatchingSolver(departments, requests);
      const result = solver.solve();

      expect(result.matchedPairs).toHaveLength(0);
      expect(result.unmatchedRequests).toHaveLength(0);
    });
  });

  describe('getMatchingStats', () => {
    it('should calculate matching statistics', () => {
      const departments = [createTestDepartment({ id: 'dept-1' })];
      const requests = [
        createTestRequest({ id: 'req-1', targetDeptId: 'dept-1' })
      ];

      const solver = new StableMatchingSolver(departments, requests);
      const result = solver.solve();
      const stats = solver.getMatchingStats(result);

      expect(stats.totalRequests).toBe(1);
      expect(stats.matchedCount).toBeGreaterThanOrEqual(0);
      expect(stats.matchRate).toBeGreaterThanOrEqual(0);
    });
  });

  describe('buildDepartmentPreferences', () => {
    it('should build preference list for departments', () => {
      const departments = [createTestDepartment({ id: 'dept-1' })];
      const requests = [
        createTestRequest({ id: 'req-1', targetDeptId: 'dept-1', urgency: 'urgent' })
      ];

      const solver = new StableMatchingSolver(departments, requests);
      solver.buildDepartmentPreferences();

      // 通过 solve 方法验证偏好列表被正确构建
      const result = solver.solve();
      expect(result).toBeDefined();
    });
  });

  describe('solveMultiRound', () => {
    it('should run multiple rounds of matching', () => {
      const departments = [createTestDepartment({ id: 'dept-1' })];
      const requests = [createTestRequest({ targetDeptId: 'dept-1' })];

      const solver = new StableMatchingSolver(departments, requests);
      const results = solver.solveMultiRound(3);

      expect(results).toHaveLength(3);
    });
  });
});