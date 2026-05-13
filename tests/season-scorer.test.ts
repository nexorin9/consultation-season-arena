/**
 * 赛季计分系统集成测试
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { SeasonScorer } from '../src/season/scorer.js';
import type { SeasonStanding, Department } from '../src/types/index.js';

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

// 测试辅助函数：创建测试用赛季积分
function createTestStanding(overrides: Partial<SeasonStanding> = {}): SeasonStanding {
  const now = new Date().toISOString();
  return {
    id: 'season-1-dept-1',
    seasonId: 'season-1',
    deptId: 'dept-1',
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDiff: 0,
    points: 0,
    rank: 0,
    createdAt: now,
    updatedAt: now,
    ...overrides
  };
}

describe('SeasonScorer', () => {
  let scorer: SeasonScorer;

  beforeEach(() => {
    scorer = new SeasonScorer();
  });

  describe('calculateMatchPoints', () => {
    it('should return WIN with 3 points when goalsFor > goalsAgainst', () => {
      const result = scorer.calculateMatchPoints(5, 3);

      expect(result.points).toBe(3);
      expect(result.result).toBe('W');
    });

    it('should return DRAW with 1 point when goalsFor === goalsAgainst', () => {
      const result = scorer.calculateMatchPoints(4, 4);

      expect(result.points).toBe(1);
      expect(result.result).toBe('D');
    });

    it('should return LOSS with 0 points when goalsFor < goalsAgainst', () => {
      const result = scorer.calculateMatchPoints(2, 6);

      expect(result.points).toBe(0);
      expect(result.result).toBe('L');
    });

    it('should handle zero goals', () => {
      const result = scorer.calculateMatchPoints(0, 0);

      expect(result.points).toBe(1);
      expect(result.result).toBe('D');
    });
  });

  describe('accumulateStanding', () => {
    it('should add goals to existing standing', () => {
      const standing = createTestStanding({ goalsFor: 10, goalsAgainst: 5 });

      const updated = scorer.accumulateStanding(standing, 3, 2);

      expect(updated.goalsFor).toBe(13);
      expect(updated.goalsAgainst).toBe(7);
    });

    it('should update goal difference', () => {
      const standing = createTestStanding({ goalDiff: 5 });

      const updated = scorer.accumulateStanding(standing, 2, 1);

      expect(updated.goalDiff).toBe(6); // 5 + (2 - 1)
    });

    it('should increment wins and add points for win', () => {
      const standing = createTestStanding({ wins: 2, points: 6 });

      const updated = scorer.accumulateStanding(standing, 5, 2);

      expect(updated.wins).toBe(3);
      expect(updated.points).toBe(9); // 6 + 3
    });

    it('should increment draws and add points for draw', () => {
      const standing = createTestStanding({ draws: 1, points: 3 });

      const updated = scorer.accumulateStanding(standing, 3, 3);

      expect(updated.draws).toBe(2);
      expect(updated.points).toBe(4); // 3 + 1
    });

    it('should increment losses for loss', () => {
      const standing = createTestStanding({ losses: 0, points: 0 });

      const updated = scorer.accumulateStanding(standing, 1, 4);

      expect(updated.losses).toBe(1);
      expect(updated.points).toBe(0);
    });

    it('should update timestamp', () => {
      const oldTime = '2026-01-01T00:00:00.000Z';
      const standing = createTestStanding({ updatedAt: oldTime });

      const updated = scorer.accumulateStanding(standing, 1, 0);

      expect(new Date(updated.updatedAt).getTime()).toBeGreaterThan(new Date(oldTime).getTime());
    });
  });

  describe('calculateGoalDiff', () => {
    it('should calculate positive goal difference', () => {
      expect(scorer.calculateGoalDiff(10, 5)).toBe(5);
    });

    it('should calculate negative goal difference', () => {
      expect(scorer.calculateGoalDiff(3, 8)).toBe(-5);
    });

    it('should return zero for equal goals', () => {
      expect(scorer.calculateGoalDiff(5, 5)).toBe(0);
    });
  });

  describe('calculateRankings', () => {
    it('should rank by points descending', () => {
      const standings = [
        createTestStanding({ deptId: 'dept-3', points: 5 }),
        createTestStanding({ deptId: 'dept-1', points: 10 }),
        createTestStanding({ deptId: 'dept-2', points: 7 })
      ];

      const ranked = scorer.calculateRankings(standings);

      expect(ranked[0].deptId).toBe('dept-1');
      expect(ranked[1].deptId).toBe('dept-2');
      expect(ranked[2].deptId).toBe('dept-3');
    });

    it('should break ties by goal difference', () => {
      const standings = [
        createTestStanding({ deptId: 'dept-1', points: 10, goalDiff: 3 }),
        createTestStanding({ deptId: 'dept-2', points: 10, goalDiff: 7 }),
        createTestStanding({ deptId: 'dept-3', points: 10, goalDiff: 1 })
      ];

      const ranked = scorer.calculateRankings(standings);

      expect(ranked[0].deptId).toBe('dept-2');
      expect(ranked[1].deptId).toBe('dept-1');
      expect(ranked[2].deptId).toBe('dept-3');
    });

    it('should break further ties by goals for', () => {
      const standings = [
        createTestStanding({ deptId: 'dept-1', points: 10, goalDiff: 0, goalsFor: 15 }),
        createTestStanding({ deptId: 'dept-2', points: 10, goalDiff: 0, goalsFor: 20 }),
        createTestStanding({ deptId: 'dept-3', points: 10, goalDiff: 0, goalsFor: 10 })
      ];

      const ranked = scorer.calculateRankings(standings);

      expect(ranked[0].deptId).toBe('dept-2');
      expect(ranked[1].deptId).toBe('dept-1');
      expect(ranked[2].deptId).toBe('dept-3');
    });

    it('should assign rank numbers starting from 1', () => {
      const standings = [
        createTestStanding({ deptId: 'dept-1', points: 5 }),
        createTestStanding({ deptId: 'dept-2', points: 10 }),
        createTestStanding({ deptId: 'dept-3', points: 7 })
      ];

      const ranked = scorer.calculateRankings(standings);

      expect(ranked[0].rank).toBe(1);
      expect(ranked[1].rank).toBe(2);
      expect(ranked[2].rank).toBe(3);
    });

    it('should handle empty array', () => {
      const ranked = scorer.calculateRankings([]);

      expect(ranked).toHaveLength(0);
    });

    it('should handle single entry', () => {
      const standings = [createTestStanding({ deptId: 'dept-1', points: 10 })];

      const ranked = scorer.calculateRankings(standings);

      expect(ranked).toHaveLength(1);
      expect(ranked[0].rank).toBe(1);
    });
  });

  describe('initializeStanding', () => {
    it('should create standing with zero values', () => {
      const dept = createTestDepartment({ id: 'dept-1' });
      const seasonId = 'season-2026';

      const standing = scorer.initializeStanding(seasonId, dept);

      expect(standing.seasonId).toBe(seasonId);
      expect(standing.deptId).toBe('dept-1');
      expect(standing.wins).toBe(0);
      expect(standing.draws).toBe(0);
      expect(standing.losses).toBe(0);
      expect(standing.goalsFor).toBe(0);
      expect(standing.goalsAgainst).toBe(0);
      expect(standing.goalDiff).toBe(0);
      expect(standing.points).toBe(0);
      expect(standing.rank).toBe(0);
    });

    it('should generate correct id', () => {
      const dept = createTestDepartment({ id: 'dept-cardio' });
      const seasonId = 'season-2026';

      const standing = scorer.initializeStanding(seasonId, dept);

      expect(standing.id).toBe('season-2026-dept-cardio');
    });

    it('should set createdAt and updatedAt', () => {
      const dept = createTestDepartment();
      const before = new Date().getTime();

      const standing = scorer.initializeStanding('season-1', dept);

      const after = new Date().getTime();
      const createdTime = new Date(standing.createdAt).getTime();

      expect(createdTime).toBeGreaterThanOrEqual(before);
      expect(createdTime).toBeLessThanOrEqual(after);
    });
  });

  describe('getStandingsSummary', () => {
    it('should calculate total points', () => {
      const standings = [
        createTestStanding({ deptId: 'dept-1', points: 10 }),
        createTestStanding({ deptId: 'dept-2', points: 7 }),
        createTestStanding({ deptId: 'dept-3', points: 5 })
      ];

      const summary = scorer.getStandingsSummary(standings);

      expect(summary.totalPoints).toBe(22);
    });

    it('should calculate total goals', () => {
      const standings = [
        createTestStanding({ deptId: 'dept-1', goalsFor: 15, goalsAgainst: 5 }),
        createTestStanding({ deptId: 'dept-2', goalsFor: 10, goalsAgainst: 10 })
      ];

      const summary = scorer.getStandingsSummary(standings);

      expect(summary.totalGoalsFor).toBe(25);
      expect(summary.totalGoalsAgainst).toBe(15);
    });

    it('should identify leader and follower', () => {
      const standings = [
        createTestStanding({ deptId: 'dept-3', points: 5 }),
        createTestStanding({ deptId: 'dept-1', points: 10 }),
        createTestStanding({ deptId: 'dept-2', points: 7 })
      ];

      const summary = scorer.getStandingsSummary(standings);

      expect(summary.leader?.deptId).toBe('dept-1');
      expect(summary.follower?.deptId).toBe('dept-2');
    });

    it('should handle empty standings', () => {
      const summary = scorer.getStandingsSummary([]);

      expect(summary.totalPoints).toBe(0);
      expect(summary.totalGoalsFor).toBe(0);
      expect(summary.totalGoalsAgainst).toBe(0);
      expect(summary.leader).toBeNull();
      expect(summary.follower).toBeNull();
    });

    it('should handle single entry', () => {
      const standings = [createTestStanding({ deptId: 'dept-1', points: 10 })];

      const summary = scorer.getStandingsSummary(standings);

      expect(summary.leader?.deptId).toBe('dept-1');
      expect(summary.follower).toBeNull();
    });
  });

  describe('calculateRecentForm', () => {
    it('should return W/D/L array based on match results', () => {
      const standing = createTestStanding();
      const results = [
        { goalsFor: 3, goalsAgainst: 1 },
        { goalsFor: 2, goalsAgainst: 2 },
        { goalsFor: 1, goalsAgainst: 4 }
      ];

      const form = scorer.calculateRecentForm(standing, results);

      expect(form).toEqual(['W', 'D', 'L']);
    });

    it('should handle empty results', () => {
      const standing = createTestStanding();

      const form = scorer.calculateRecentForm(standing, []);

      expect(form).toEqual([]);
    });

    it('should handle all wins', () => {
      const standing = createTestStanding();
      const results = [
        { goalsFor: 5, goalsAgainst: 2 },
        { goalsFor: 3, goalsAgainst: 1 }
      ];

      const form = scorer.calculateRecentForm(standing, results);

      expect(form).toEqual(['W', 'W']);
    });
  });
});

describe('ScoringResult interface', () => {
  it('should contain all required fields after accumulateStanding', () => {
    const scorer = new SeasonScorer();
    const standing = createTestStanding();

    const updated = scorer.accumulateStanding(standing, 3, 2);

    expect(updated.points).toBeDefined();
    expect(updated.wins).toBeDefined();
    expect(updated.draws).toBeDefined();
    expect(updated.losses).toBeDefined();
    expect(updated.goalsFor).toBeDefined();
    expect(updated.goalsAgainst).toBeDefined();
    expect(updated.goalDiff).toBeDefined();
  });
});