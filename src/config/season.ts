/**
 * 赛季规则配置
 */

import {
    SeasonRulesConfig,
    DEFAULT_SEASON_RULES
} from '../types/index.js';

/**
 * 赛季配置管理器
 */
export class SeasonConfigManager {
    private config: SeasonRulesConfig;

    constructor(config?: Partial<SeasonRulesConfig>) {
        this.config = {
            ...DEFAULT_SEASON_RULES,
            ...config
        };
    }

    /**
     * 获取完整配置
     */
    getConfig(): SeasonRulesConfig {
        return { ...this.config };
    }

    /**
     * 更新配置
     */
    updateConfig(partial: Partial<SeasonRulesConfig>): void {
        this.config = {
            ...this.config,
            ...partial
        };
    }

    /**
     * 获取胜场积分
     */
    getWinPoints(): number {
        return this.config.winPoints;
    }

    /**
     * 获取平局积分
     */
    getDrawPoints(): number {
        return this.config.drawPoints;
    }

    /**
     * 获取负场积分
     */
    getLossPoints(): number {
        return this.config.lossPoints;
    }

    /**
     * 获取进球奖励
     */
    getGoalsForBonus(): number {
        return this.config.goalsForBonus;
    }

    /**
     * 获取失球惩罚
     */
    getGoalsAgainstPenalty(): number {
        return this.config.goalsAgainstPenalty;
    }

    /**
     * 计算赛季积分
     */
    calculatePoints(wins: number, draws: number, losses: number, goalsFor: number, goalsAgainst: number): number {
        return wins * this.config.winPoints
            + draws * this.config.drawPoints
            + losses * this.config.lossPoints
            + goalsFor * this.config.goalsForBonus
            + goalsAgainst * this.config.goalsAgainstPenalty;
    }

    /**
     * 从环境变量加载配置
     */
    static fromEnv(): SeasonConfigManager {
        const config: Partial<SeasonRulesConfig> = {};

        if (process.env.WIN_POINTS) {
            config.winPoints = parseInt(process.env.WIN_POINTS, 10);
        }
        if (process.env.DRAW_POINTS) {
            config.drawPoints = parseInt(process.env.DRAW_POINTS, 10);
        }
        if (process.env.LOSS_POINTS) {
            config.lossPoints = parseInt(process.env.LOSS_POINTS, 10);
        }
        if (process.env.GOALS_FOR_BONUS) {
            config.goalsForBonus = parseInt(process.env.GOALS_FOR_BONUS, 10);
        }
        if (process.env.GOALS_AGAINST_PENALTY) {
            config.goalsAgainstPenalty = parseInt(process.env.GOALS_AGAINST_PENALTY, 10);
        }

        return new SeasonConfigManager(config);
    }

    /**
     * 从 JSON 对象加载配置
     */
    static fromJson(json: Record<string, unknown>): SeasonConfigManager {
        const config: Partial<SeasonRulesConfig> = {};

        if (typeof json.winPoints === 'number') {
            config.winPoints = json.winPoints;
        }
        if (typeof json.drawPoints === 'number') {
            config.drawPoints = json.drawPoints;
        }
        if (typeof json.lossPoints === 'number') {
            config.lossPoints = json.lossPoints;
        }
        if (typeof json.goalsForBonus === 'number') {
            config.goalsForBonus = json.goalsForBonus;
        }
        if (typeof json.goalsAgainstPenalty === 'number') {
            config.goalsAgainstPenalty = json.goalsAgainstPenalty;
        }

        return new SeasonConfigManager(config);
    }

    /**
     * 验证配置参数
     */
    validate(): { valid: boolean; errors: string[] } {
        const errors: string[] = [];

        if (this.config.winPoints < 0) {
            errors.push('winPoints must be non-negative');
        }
        if (this.config.drawPoints < 0) {
            errors.push('drawPoints must be non-negative');
        }
        if (this.config.lossPoints < 0) {
            errors.push('lossPoints must be non-negative');
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }
}

export default SeasonConfigManager;
