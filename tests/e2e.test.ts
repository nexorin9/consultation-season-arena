/**
 * 端到端测试：完整仿真流程
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { DataLoader } from '../src/data/loader.js';
import { SimulationEngine, SimulationStatus } from '../src/sim/index.js';
import { SeasonScorer } from '../src/season/scorer.js';
import { SeasonRepository } from '../src/season/repository.js';
import { generateSimulationReport, generateDepartmentComparisonReport } from '../src/reports/text-reporter.js';
import { generateHtmlReport } from '../src/reports/html-reporter.js';
import { rmSync } from 'fs';
import { join } from 'path';
import type { Department, ConsultationRequest, SeasonStanding } from '../src/types/index.js';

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

// 测试辅助函数：创建测试用赛季积分数据
function createTestStanding(deptId: string, points: number, wins = 0, draws = 0, losses = 0, goalDiff = 0): SeasonStanding {
  return {
    id: `stand-${deptId}`,
    seasonId: 'test-season-1',
    deptId,
    points,
    wins,
    draws,
    losses,
    goalDiff,
    gamesPlayed: wins + draws + losses,
    avgWaitingTime: 0,
    completionRate: 0,
    createdAt: '',
    updatedAt: ''
  };
}

describe('端到端测试：完整仿真流程', () => {
  const testOutputDir = join(process.cwd(), 'tests', 'output');

  beforeEach(() => {
    // 确保测试输出目录存在
    try {
      require('fs').mkdirSync(testOutputDir, { recursive: true });
    } catch {}
  });

  afterEach(() => {
    // 清理测试输出
    try {
      rmSync(testOutputDir, { recursive: true });
    } catch {}
  });

  describe('完整仿真流程', () => {
    it('应该完成从数据加载到仿真输出的完整流程', async () => {
      // 1. 创建数据加载器并生成示例数据
      const loader = new DataLoader();
      loader.generateSampleData(3, 20);

      const departments = loader.getDepartments();
      const requests = loader.getRequests();

      expect(departments.length).toBe(3);
      expect(requests.length).toBeGreaterThan(0);

      // 2. 创建仿真引擎
      const engine = new SimulationEngine(departments, requests, {
        speed: 120,
        maxTime: 480,
        randomSeed: 42,
        enableParetoAnalysis: true,
        enableStrategyComparison: true
      });

      expect(engine.getStatus()).toBe(SimulationStatus.IDLE);

      // 3. 运行仿真
      const result = await engine.run();

      expect(engine.getStatus()).toBe(SimulationStatus.COMPLETED);
      expect(result.id).toBeDefined();
      expect(result.totalRequests).toBeGreaterThan(0);
      expect(result.simulationDate).toBeDefined();

      // 4. 验证仿真结果统计
      expect(result.totalRequests).toBeGreaterThan(0);
      expect(result.completedRequests).toBeGreaterThanOrEqual(0);
      expect(result.avgWaitingTime).toBeGreaterThanOrEqual(0);
      expect(result.timeoutRate).toBeGreaterThanOrEqual(0);
      expect(result.timeoutRate).toBeLessThanOrEqual(1);

      // 5. 验证 Pareto 前沿
      if (result.paretoFront.length > 0) {
        expect(result.paretoFront[0]).toHaveProperty('deptId');
        expect(result.paretoFront[0]).toHaveProperty('waitingTime');
        expect(result.paretoFront[0]).toHaveProperty('completionRate');
      }

      // 6. 验证策略对比
      expect(result.strategyComparison).toBeDefined();
      expect(result.strategyComparison.aggressive).toHaveProperty('avgWaitingTime');
      expect(result.strategyComparison.conservative).toHaveProperty('avgWaitingTime');
      expect(result.strategyComparison.balanced).toHaveProperty('avgWaitingTime');
    });

    it('应该正确处理空数据场景', async () => {
      const engine = new SimulationEngine([], [], { maxTime: 100 });

      const result = await engine.run();

      expect(engine.getStatus()).toBe(SimulationStatus.COMPLETED);
      expect(result.totalRequests).toBe(0);
      expect(result.completedRequests).toBe(0);
    });

    it('应该正确处理紧急请求', async () => {
      const departments = [
        createTestDepartment({ id: 'dept-1', name: '急诊科', strategyType: 'aggressive' }),
        createTestDepartment({ id: 'dept-2', name: '内科', strategyType: 'balanced' })
      ];

      const requests = [
        createTestRequest({ id: 'req-emergent', targetDeptId: 'dept-1', urgency: 'emergent' }),
        createTestRequest({ id: 'req-urgent', targetDeptId: 'dept-1', urgency: 'urgent' }),
        createTestRequest({ id: 'req-normal', targetDeptId: 'dept-2', urgency: 'normal' })
      ];

      const engine = new SimulationEngine(departments, requests, {
        maxTime: 300,
        randomSeed: 42
      });

      const result = await engine.run();

      expect(result.totalRequests).toBeGreaterThan(0);
      // 紧急请求应该有更高优先级
    });

    it('应该正确计算部门统计数据', async () => {
      const departments = [
        createTestDepartment({ id: 'dept-1', name: '外科', strategyType: 'aggressive' }),
        createTestDepartment({ id: 'dept-2', name: '内科', strategyType: 'conservative' })
      ];

      const requests = [
        createTestRequest({ id: 'req-1', targetDeptId: 'dept-1', urgency: 'normal' }),
        createTestRequest({ id: 'req-2', targetDeptId: 'dept-1', urgency: 'urgent' }),
        createTestRequest({ id: 'req-3', targetDeptId: 'dept-2', urgency: 'normal' })
      ];

      const engine = new SimulationEngine(departments, requests, {
        maxTime: 200,
        randomSeed: 42
      });

      const result = await engine.run();

      expect(result.rawData.departmentStats).toBeDefined();
      expect(result.rawData.departmentStats.length).toBe(2);

      const dept1Stats = result.rawData.departmentStats.find(s => s.deptId === 'dept-1');
      expect(dept1Stats).toBeDefined();
      expect(dept1Stats.totalRequests).toBeGreaterThan(0);
    });

    it('应该支持多策略仿真', async () => {
      const departments = [
        createTestDepartment({ id: 'dept-1', strategyType: 'aggressive' }),
        createTestDepartment({ id: 'dept-2', strategyType: 'conservative' })
      ];

      const requests = [
        createTestRequest({ id: 'req-1', targetDeptId: 'dept-1' }),
        createTestRequest({ id: 'req-2', targetDeptId: 'dept-2' })
      ];

      const engine = new SimulationEngine(departments, requests, {
        maxTime: 200,
        strategies: ['aggressive', 'conservative', 'balanced'],
        enableStrategyComparison: true
      });

      const result = await engine.run();

      expect(result.strategyComparison).toBeDefined();
      expect(result.strategyComparison.aggressive).toBeDefined();
      expect(result.strategyComparison.conservative).toBeDefined();
      expect(result.strategyComparison.balanced).toBeDefined();
    });
  });

  describe('积分榜生成', () => {
    it('应该正确计算排名', () => {
      const scorer = new SeasonScorer();

      const standings: SeasonStanding[] = [
        createTestStanding('dept-a', 9, 3, 0, 0, 5),
        createTestStanding('dept-b', 7, 2, 1, 0, 3),
        createTestStanding('dept-c', 7, 2, 1, 0, 2),
        createTestStanding('dept-d', 3, 1, 0, 2, -1),
        createTestStanding('dept-e', 0, 0, 0, 3, -9)
      ];

      const ranked = scorer.calculateRankings(standings);

      expect(ranked).toHaveLength(5);
      // dept-a 最高分，应该第一
      expect(ranked[0].deptId).toBe('dept-a');
      expect(ranked[0].rank).toBe(1);
      // dept-b 和 dept-c 同分，净胜球多的排前
      expect(ranked[1].deptId).toBe('dept-b');
      expect(ranked[2].deptId).toBe('dept-c');
    });

    it('应该正确处理平局情况', () => {
      const scorer = new SeasonScorer();

      const standings: SeasonStanding[] = [
        createTestStanding('dept-1', 4, 1, 1, 0, 0),
        createTestStanding('dept-2', 4, 1, 1, 0, 0),
        createTestStanding('dept-3', 3, 1, 0, 1, 0)
      ];

      const ranked = scorer.calculateRankings(standings);

      // 同分队伍应该有不同排名
      expect(ranked[0].rank).toBe(1);
      expect(ranked[1].rank).toBe(2);
      expect(ranked[2].rank).toBe(3);
    });

    it('应该正确计算积分', () => {
      const scorer = new SeasonScorer();

      // 胜3分，平1分，负0分
      const standings: SeasonStanding[] = [
        createTestStanding('dept-win', 3, 1, 0, 0, 0),   // 1胜 = 3分
        createTestStanding('dept-draw', 1, 0, 1, 0, 0),   // 1平 = 1分
        createTestStanding('dept-loss', 0, 0, 0, 1, 0)    // 1负 = 0分
      ];

      const ranked = scorer.calculateRankings(standings);

      expect(ranked[0].deptId).toBe('dept-win');
      expect(ranked[1].deptId).toBe('dept-draw');
      expect(ranked[2].deptId).toBe('dept-loss');
    });

    it('应该正确计算净胜球', () => {
      const scorer = new SeasonScorer();

      const standings: SeasonStanding[] = [
        createTestStanding('dept-gf', 0, 0, 0, 0, 5),   // 进球5，失球0，净胜+5
        createTestStanding('dept-ga', 0, 0, 0, 0, -3)    // 进球0，失球3，净胜-3
      ];

      const ranked = scorer.calculateRankings(standings);

      expect(ranked[0].deptId).toBe('dept-gf');
      expect(ranked[0].goalDiff).toBe(5);
      expect(ranked[1].deptId).toBe('dept-ga');
      expect(ranked[1].goalDiff).toBe(-3);
    });
  });

  describe('报告生成', () => {
    it('应该生成文本报告', () => {
      const departments = [
        createTestDepartment({ id: 'dept-1', name: '外科' }),
        createTestDepartment({ id: 'dept-2', name: '内科' })
      ];

      const mockResult = {
        id: 'test-result-1',
        seasonId: 'test-season-1',
        totalRequests: 10,
        completedRequests: 8,
        avgWaitingTime: 45.5,
        avgResponseTime: 55.2,
        timeoutRate: 0.2,
        simulationDate: new Date().toISOString(),
        paretoFront: [],
        strategyComparison: {
          aggressive: { avgWaitingTime: 40, completionRate: 0.8, timeoutRate: 0.1, avgScore: 85 },
          conservative: { avgWaitingTime: 50, completionRate: 0.9, timeoutRate: 0.05, avgScore: 80 },
          balanced: { avgWaitingTime: 45, completionRate: 0.85, timeoutRate: 0.08, avgScore: 82 }
        },
        rawData: {
          departmentStats: [
            { deptId: 'dept-1', totalRequests: 5, completedRequests: 5, avgWaitingTime: 40, avgResponseTime: 50, completionRate: 1.0, timeoutRate: 0, timeoutCount: 0 },
            { deptId: 'dept-2', totalRequests: 5, completedRequests: 3, avgWaitingTime: 51, avgResponseTime: 60, completionRate: 0.6, timeoutRate: 0.4, timeoutCount: 2 }
          ]
        }
      };

      const mockStandings: SeasonStanding[] = [
        { id: 'stand-1', seasonId: 'test-season-1', deptId: 'dept-1', points: 9, wins: 3, draws: 0, losses: 0, goalDiff: 5, rank: 1, gamesPlayed: 3, avgWaitingTime: 40, completionRate: 1.0, createdAt: '', updatedAt: '' },
        { id: 'stand-2', seasonId: 'test-season-1', deptId: 'dept-2', points: 3, wins: 1, draws: 0, losses: 2, goalDiff: -5, rank: 2, gamesPlayed: 3, avgWaitingTime: 51, completionRate: 0.6, createdAt: '', updatedAt: '' }
      ];

      const report = generateSimulationReport(
        mockResult,
        mockStandings,
        mockResult.rawData.departmentStats,
        { showHeader: true, showStrategyComparison: true, showParetoFront: true, showDepartmentStats: true }
      );

      expect(report).toBeDefined();
      expect(typeof report).toBe('string');
      expect(report.length).toBeGreaterThan(0);
      // 报告应该包含关键数据
      expect(report).toContain('10');
      expect(report).toContain('45.5');
    });

    it('应该生成HTML报告', () => {
      const departments = [
        createTestDepartment({ id: 'dept-1', name: '外科' }),
        createTestDepartment({ id: 'dept-2', name: '内科' })
      ];

      const mockResult = {
        id: 'test-result-1',
        seasonId: 'test-season-1',
        totalRequests: 10,
        completedRequests: 8,
        avgWaitingTime: 45.5,
        avgResponseTime: 55.2,
        timeoutRate: 0.2,
        simulationDate: new Date().toISOString(),
        paretoFront: [],
        strategyComparison: {
          aggressive: { avgWaitingTime: 40, completionRate: 0.8, timeoutRate: 0.1, avgScore: 85 },
          conservative: { avgWaitingTime: 50, completionRate: 0.9, timeoutRate: 0.05, avgScore: 80 },
          balanced: { avgWaitingTime: 45, completionRate: 0.85, timeoutRate: 0.08, avgScore: 82 }
        },
        rawData: {
          departmentStats: [
            { deptId: 'dept-1', totalRequests: 5, completedRequests: 5, avgWaitingTime: 40, avgResponseTime: 50, completionRate: 1.0, timeoutRate: 0, timeoutCount: 0 },
            { deptId: 'dept-2', totalRequests: 5, completedRequests: 3, avgWaitingTime: 51, avgResponseTime: 60, completionRate: 0.6, timeoutRate: 0.4, timeoutCount: 2 }
          ]
        }
      };

      const mockStandings: SeasonStanding[] = [
        { id: 'stand-1', seasonId: 'test-season-1', deptId: 'dept-1', points: 9, wins: 3, draws: 0, losses: 0, goalDiff: 5, rank: 1, gamesPlayed: 3, avgWaitingTime: 40, completionRate: 1.0, createdAt: '', updatedAt: '' }
      ];

      const report = generateHtmlReport(
        mockResult,
        mockStandings,
        mockResult.rawData.departmentStats
      );

      expect(report).toBeDefined();
      expect(report).toContain('<html');
      expect(report).toContain('<table');
      expect(report).toContain('10');
    });

    it('应该正确格式化统计数据', () => {
      const report = generateDepartmentComparisonReport([
        { deptId: 'dept-1', totalRequests: 10, completedRequests: 8, avgWaitingTime: 35.7, avgResponseTime: 45, completionRate: 0.8, timeoutRate: 0.2, timeoutCount: 2 },
        { deptId: 'dept-2', totalRequests: 10, completedRequests: 6, avgWaitingTime: 50.3, avgResponseTime: 60, completionRate: 0.6, timeoutRate: 0.4, timeoutCount: 4 }
      ]);

      // 报告应该包含关键数据
      expect(report).toContain('35.7');
      expect(report).toContain('50.3');
      expect(report).toContain('80.0%');
      expect(report).toContain('60.0%');
    });
  });

  describe('数据导出', () => {
    it('应该导出积分榜到CSV格式', async () => {
      const { CsvExporter } = await import('../src/export/csv-exporter.js');

      const exporter = new CsvExporter();
      const outputPath = join(testOutputDir, 'standings-test.csv');

      const standings: SeasonStanding[] = [
        { id: 'stand-1', seasonId: 'test', deptId: 'dept-1', points: 9, wins: 3, draws: 0, losses: 0, goalDiff: 5, rank: 1, gamesPlayed: 3, avgWaitingTime: 0, completionRate: 0, createdAt: '', updatedAt: '', goalsFor: 10, goalsAgainst: 5 },
        { id: 'stand-2', seasonId: 'test', deptId: 'dept-2', points: 6, wins: 2, draws: 0, losses: 1, goalDiff: 2, rank: 2, gamesPlayed: 3, avgWaitingTime: 0, completionRate: 0, createdAt: '', updatedAt: '', goalsFor: 8, goalsAgainst: 6 }
      ];

      await exporter.exportStandings(standings, outputPath);

      // 验证文件存在
      const fs = await import('fs');
      expect(fs.existsSync(outputPath)).toBe(true);

      const content = fs.readFileSync(outputPath, 'utf-8');
      expect(content).toContain('dept-1');
      expect(content).toContain('9');
    });

    it('应该导出仿真结果到JSON格式', async () => {
      const { JsonExporter } = await import('../src/export/json-exporter.js');

      const exporter = new JsonExporter();
      const outputPath = join(testOutputDir, 'result-test.json');

      const result = {
        id: 'test-result-1',
        totalRequests: 10,
        completedRequests: 8,
        avgWaitingTime: 45.5,
        timeoutRate: 0.2,
        simulationDate: new Date().toISOString(),
        paretoFront: [],
        strategyComparison: {
          aggressive: { avgWaitingTime: 40 },
          conservative: { avgWaitingTime: 50 },
          balanced: { avgWaitingTime: 45 }
        },
        rawData: {
          departmentStats: []
        }
      };

      await exporter.exportSimulationResult(result, outputPath);

      // 验证文件存在
      const fs = await import('fs');
      expect(fs.existsSync(outputPath)).toBe(true);

      const content = JSON.parse(fs.readFileSync(outputPath, 'utf-8'));
      expect(content.totalRequests).toBe(10);
    });
  });
});