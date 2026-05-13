/**
 * 赛季计分系统
 * 实现胜平负计分、净胜分、赛季排名
 */

import { SeasonStanding, Department, DEFAULT_SEASON_RULES, SeasonRulesConfig } from '../types/index.js';

/** 计分系统配置 */
export interface ScorerConfig {
    rules: SeasonRulesConfig;
}

/** 积分计算结果 */
export interface ScoringResult {
    points: number;
    wins: number;
    draws: number;
    losses: number;
    goalsFor: number;
    goalsAgainst: number;
    goalDiff: number;
}

/**
 * 赛季计分系统
 */
export class SeasonScorer {
    private config: ScorerConfig;

    constructor(config?: Partial<ScorerConfig>) {
        this.config = {
            rules: { ...DEFAULT_SEASON_RULES, ...config?.rules }
        };
    }

    /**
     * 计算单场结果对应的积分
     * @param goalsFor 主队进球（完成会诊数）
     * @param goalsAgainst 客队进球（对方完成会诊数）
     */
    calculateMatchPoints(goalsFor: number, goalsAgainst: number): { points: number; result: 'W' | 'D' | 'L' } {
        if (goalsFor > goalsAgainst) {
            return { points: this.config.rules.winPoints, result: 'W' };
        } else if (goalsFor === goalsAgainst) {
            return { points: this.config.rules.drawPoints, result: 'D' };
        } else {
            return { points: this.config.rules.lossPoints, result: 'L' };
        }
    }

    /**
     * 累加赛季积分
     */
    accumulateStanding(
        standing: SeasonStanding,
        goalsFor: number,
        goalsAgainst: number
    ): SeasonStanding {
        const { points, result } = this.calculateMatchPoints(goalsFor, goalsAgainst);

        const updated: SeasonStanding = {
            ...standing,
            goalsFor: standing.goalsFor + goalsFor,
            goalsAgainst: standing.goalsAgainst + goalsAgainst,
            goalDiff: standing.goalDiff + (goalsFor - goalsAgainst),
            points: standing.points + points,
            updatedAt: new Date().toISOString()
        };

        switch (result) {
            case 'W':
                updated.wins = standing.wins + 1;
                break;
            case 'D':
                updated.draws = standing.draws + 1;
                break;
            case 'L':
                updated.losses = standing.losses + 1;
                break;
        }

        return updated;
    }

    /**
     * 计算净胜分
     */
    calculateGoalDiff(goalsFor: number, goalsAgainst: number): number {
        return goalsFor - goalsAgainst;
    }

    /**
     * 批量计算排名
     */
    calculateRankings(standings: SeasonStanding[]): SeasonStanding[] {
        // 按积分降序，净胜分降序，进球降序排序
        const sorted = [...standings].sort((a, b) => {
            if (b.points !== a.points) return b.points - a.points;
            if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
            return b.goalsFor - a.goalsFor;
        });

        return sorted.map((standing, index) => ({
            ...standing,
            rank: index + 1
        }));
    }

    /**
     * 初始化科室赛季积分
     */
    initializeStanding(seasonId: string, dept: Department): SeasonStanding {
        return {
            id: `${seasonId}-${dept.id}`,
            seasonId,
            deptId: dept.id,
            wins: 0,
            draws: 0,
            losses: 0,
            goalsFor: 0,
            goalsAgainst: 0,
            goalDiff: 0,
            points: 0,
            rank: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
    }

    /**
     * 获取积分榜摘要
     */
    getStandingsSummary(standings: SeasonStanding[]): {
        totalPoints: number;
        totalGoalsFor: number;
        totalGoalsAgainst: number;
        leader: SeasonStanding | null;
        follower: SeasonStanding | null;
    } {
        if (standings.length === 0) {
            return {
                totalPoints: 0,
                totalGoalsFor: 0,
                totalGoalsAgainst: 0,
                leader: null,
                follower: null
            };
        }

        const ranked = this.calculateRankings(standings);

        return {
            totalPoints: ranked.reduce((sum, s) => sum + s.points, 0),
            totalGoalsFor: ranked.reduce((sum, s) => sum + s.goalsFor, 0),
            totalGoalsAgainst: ranked.reduce((sum, s) => sum + s.goalsAgainst, 0),
            leader: ranked[0] || null,
            follower: ranked[1] || null
        };
    }

    /**
     * 计算最近表现（最近N场的W/D/L序列）
     */
    calculateRecentForm(
        standing: SeasonStanding,
        recentResults: Array<{ goalsFor: number; goalsAgainst: number }>
    ): Array<'W' | 'D' | 'L'> {
        return recentResults.map(({ goalsFor, goalsAgainst }) => {
            if (goalsFor > goalsAgainst) return 'W';
            if (goalsFor === goalsAgainst) return 'D';
            return 'L';
        });
    }
}

export default SeasonScorer;
