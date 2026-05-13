/**
 * 博弈参数配置
 */

import {
    GameTheoryConfig,
    DEFAULT_GAME_CONFIG,
    Urgency
} from '../types/index.js';

/**
 * 博弈配置管理器
 */
export class GameTheoryConfigManager {
    private config: GameTheoryConfig;

    constructor(config?: Partial<GameTheoryConfig>) {
        this.config = {
            ...DEFAULT_GAME_CONFIG,
            ...config
        };
    }

    /**
     * 获取完整配置
     */
    getConfig(): GameTheoryConfig {
        return { ...this.config };
    }

    /**
     * 更新配置
     */
    updateConfig(partial: Partial<GameTheoryConfig>): void {
        this.config = {
            ...this.config,
            ...partial
        };
    }

    /**
     * 获取每分钟等待成本
     */
    getWaitingCostPerMinute(): number {
        return this.config.waitingCostPerMinute;
    }

    /**
     * 获取紧急程度乘数
     */
    getUrgencyMultiplier(urgency: Urgency): number {
        return this.config.urgencyMultipliers[urgency];
    }

    /**
     * 获取响应奖励
     */
    getResponseReward(): number {
        return this.config.responseReward;
    }

    /**
     * 获取超时惩罚
     */
    getTimeoutPenalty(): number {
        return this.config.timeoutPenalty;
    }

    /**
     * 获取完成奖励
     */
    getCompletionBonus(): number {
        return this.config.completionBonus;
    }

    /**
     * 计算等待成本
     */
    calculateWaitingCost(waitingMinutes: number, urgency: Urgency): number {
        const timeCost = waitingMinutes * this.config.waitingCostPerMinute;
        const urgencyMultiplier = this.config.urgencyMultipliers[urgency];
        return timeCost * urgencyMultiplier;
    }

    /**
     * 从环境变量加载配置
     */
    static fromEnv(): GameTheoryConfigManager {
        const config: Partial<GameTheoryConfig> = {};

        if (process.env.WAITING_COST_PER_MINUTE) {
            config.waitingCostPerMinute = parseFloat(process.env.WAITING_COST_PER_MINUTE);
        }
        if (process.env.URGENCY_MULTIPLIER_EMERGENT) {
            config.urgencyMultipliers = {
                ...DEFAULT_GAME_CONFIG.urgencyMultipliers,
                emergent: parseFloat(process.env.URGENCY_MULTIPLIER_EMERGENT)
            };
        }
        if (process.env.URGENCY_MULTIPLIER_URGENT) {
            config.urgencyMultipliers = {
                ...(config.urgencyMultipliers || DEFAULT_GAME_CONFIG.urgencyMultipliers),
                urgent: parseFloat(process.env.URGENCY_MULTIPLIER_URGENT)
            };
        }
        if (process.env.URGENCY_MULTIPLIER_NORMAL) {
            config.urgencyMultipliers = {
                ...(config.urgencyMultipliers || DEFAULT_GAME_CONFIG.urgencyMultipliers),
                normal: parseFloat(process.env.URGENCY_MULTIPLIER_NORMAL)
            };
        }
        if (process.env.RESPONSE_REWARD) {
            config.responseReward = parseFloat(process.env.RESPONSE_REWARD);
        }
        if (process.env.TIMEOUT_PENALTY) {
            config.timeoutPenalty = parseFloat(process.env.TIMEOUT_PENALTY);
        }
        if (process.env.COMPLETION_BONUS) {
            config.completionBonus = parseFloat(process.env.COMPLETION_BONUS);
        }

        return new GameTheoryConfigManager(config);
    }

    /**
     * 从 JSON 对象加载配置
     */
    static fromJson(json: Record<string, unknown>): GameTheoryConfigManager {
        const config: Partial<GameTheoryConfig> = {};

        if (typeof json.waitingCostPerMinute === 'number') {
            config.waitingCostPerMinute = json.waitingCostPerMinute;
        }
        if (json.urgencyMultipliers && typeof json.urgencyMultipliers === 'object') {
            config.urgencyMultipliers = {
                emergent: (json.urgencyMultipliers as Record<string, number>).emergent ?? DEFAULT_GAME_CONFIG.urgencyMultipliers.emergent,
                urgent: (json.urgencyMultipliers as Record<string, number>).urgent ?? DEFAULT_GAME_CONFIG.urgencyMultipliers.urgent,
                normal: (json.urgencyMultipliers as Record<string, number>).normal ?? DEFAULT_GAME_CONFIG.urgencyMultipliers.normal
            };
        }
        if (typeof json.responseReward === 'number') {
            config.responseReward = json.responseReward;
        }
        if (typeof json.timeoutPenalty === 'number') {
            config.timeoutPenalty = json.timeoutPenalty;
        }
        if (typeof json.completionBonus === 'number') {
            config.completionBonus = json.completionBonus;
        }

        return new GameTheoryConfigManager(config);
    }

    /**
     * 验证配置参数
     */
    validate(): { valid: boolean; errors: string[] } {
        const errors: string[] = [];

        if (this.config.waitingCostPerMinute < 0) {
            errors.push('waitingCostPerMinute must be non-negative');
        }
        if (this.config.responseReward < 0) {
            errors.push('responseReward must be non-negative');
        }
        if (this.config.urgencyMultipliers.emergent <= 0) {
            errors.push('urgencyMultipliers.emergent must be positive');
        }
        if (this.config.urgencyMultipliers.urgent <= 0) {
            errors.push('urgencyMultipliers.urgent must be positive');
        }
        if (this.config.urgencyMultipliers.normal <= 0) {
            errors.push('urgencyMultipliers.normal must be positive');
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }
}

export default GameTheoryConfigManager;
