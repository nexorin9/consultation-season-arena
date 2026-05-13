/**
 * 配置文件验证器
 * 统一验证仿真、博弈、赛季配置的合法性
 */

import {
    SimulationConfig,
    GameTheoryConfig,
    SeasonRulesConfig,
    DEFAULT_GAME_CONFIG,
    DEFAULT_SEASON_RULES,
    Urgency
} from '../types/index.js';
import { DEFAULT_SIMULATION_CONFIG } from './simulation.js';

/**
 * 验证结果
 */
export interface ValidationResult {
    valid: boolean;
    errors: ValidationError[];
    warnings: ValidationWarning[];
}

/**
 * 验证错误
 */
export interface ValidationError {
    field: string;
    message: string;
    value?: unknown;
}

/**
 * 验证警告
 */
export interface ValidationWarning {
    field: string;
    message: string;
    value?: unknown;
}

/**
 * 配置验证器
 * 验证仿真、博弈、赛季配置参数的范围和完整性
 */
export class ConfigValidator {
    private errors: ValidationError[] = [];
    private warnings: ValidationWarning[] = [];

    /**
     * 获取验证结果
     */
    getResult(): ValidationResult {
        return {
            valid: this.errors.length === 0,
            errors: [...this.errors],
            warnings: [...this.warnings]
        };
    }

    /**
     * 清空验证结果
     */
    clear(): void {
        this.errors = [];
        this.warnings = [];
    }

    /**
     * 验证仿真配置
     */
    validateSimulationConfig(config: Partial<SimulationConfig>): ValidationResult {
        this.clear();

        // simulationSpeed 验证
        if (config.simulationSpeed !== undefined) {
            if (typeof config.simulationSpeed !== 'number') {
                this.errors.push({
                    field: 'simulationSpeed',
                    message: 'simulationSpeed 必须是数字',
                    value: config.simulationSpeed
                });
            } else if (config.simulationSpeed <= 0) {
                this.errors.push({
                    field: 'simulationSpeed',
                    message: 'simulationSpeed 必须大于 0',
                    value: config.simulationSpeed
                });
            } else if (config.simulationSpeed > 1000) {
                this.warnings.push({
                    field: 'simulationSpeed',
                    message: 'simulationSpeed 过大 (>1000)，可能导致性能问题',
                    value: config.simulationSpeed
                });
            }
        }

        // maxSimulationTime 验证
        if (config.maxSimulationTime !== undefined) {
            if (typeof config.maxSimulationTime !== 'number') {
                this.errors.push({
                    field: 'maxSimulationTime',
                    message: 'maxSimulationTime 必须是数字',
                    value: config.maxSimulationTime
                });
            } else if (config.maxSimulationTime <= 0) {
                this.errors.push({
                    field: 'maxSimulationTime',
                    message: 'maxSimulationTime 必须大于 0',
                    value: config.maxSimulationTime
                });
            } else if (config.maxSimulationTime > 1440) {
                this.warnings.push({
                    field: 'maxSimulationTime',
                    message: 'maxSimulationTime 超过一天 (1440分钟)，时间较长',
                    value: config.maxSimulationTime
                });
            }
        }

        // enableRealTimeOutput 验证
        if (config.enableRealTimeOutput !== undefined) {
            if (typeof config.enableRealTimeOutput !== 'boolean') {
                this.errors.push({
                    field: 'enableRealTimeOutput',
                    message: 'enableRealTimeOutput 必须是布尔值',
                    value: config.enableRealTimeOutput
                });
            }
        }

        // randomSeed 验证
        if (config.randomSeed !== undefined) {
            if (typeof config.randomSeed !== 'number') {
                this.errors.push({
                    field: 'randomSeed',
                    message: 'randomSeed 必须是数字',
                    value: config.randomSeed
                });
            } else if (config.randomSeed < 0) {
                this.errors.push({
                    field: 'randomSeed',
                    message: 'randomSeed 必须大于等于 0',
                    value: config.randomSeed
                });
            }
        }

        return this.getResult();
    }

    /**
     * 验证博弈配置
     */
    validateGameTheoryConfig(config: Partial<GameTheoryConfig>): ValidationResult {
        this.clear();

        // waitingCostPerMinute 验证
        if (config.waitingCostPerMinute !== undefined) {
            if (typeof config.waitingCostPerMinute !== 'number') {
                this.errors.push({
                    field: 'waitingCostPerMinute',
                    message: 'waitingCostPerMinute 必须是数字',
                    value: config.waitingCostPerMinute
                });
            } else if (config.waitingCostPerMinute < 0) {
                this.errors.push({
                    field: 'waitingCostPerMinute',
                    message: 'waitingCostPerMinute 不能为负数',
                    value: config.waitingCostPerMinute
                });
            } else if (config.waitingCostPerMinute > 100) {
                this.warnings.push({
                    field: 'waitingCostPerMinute',
                    message: 'waitingCostPerMinute 过大 (>100)，可能导致收益计算溢出',
                    value: config.waitingCostPerMinute
                });
            }
        }

        // urgencyMultipliers 验证
        if (config.urgencyMultipliers !== undefined) {
            if (typeof config.urgencyMultipliers !== 'object') {
                this.errors.push({
                    field: 'urgencyMultipliers',
                    message: 'urgencyMultipliers 必须是对象',
                    value: config.urgencyMultipliers
                });
            } else {
                const urgencies: Urgency[] = ['emergent', 'urgent', 'normal'];
                for (const urgency of urgencies) {
                    const value = config.urgencyMultipliers[urgency];
                    if (value === undefined) {
                        this.errors.push({
                            field: `urgencyMultipliers.${urgency}`,
                            message: `urgencyMultipliers.${urgency} 缺失`,
                            value: undefined
                        });
                    } else if (typeof value !== 'number') {
                        this.errors.push({
                            field: `urgencyMultipliers.${urgency}`,
                            message: `urgencyMultipliers.${urgency} 必须是数字`,
                            value: value
                        });
                    } else if (value <= 0) {
                        this.errors.push({
                            field: `urgencyMultipliers.${urgency}`,
                            message: `urgencyMultipliers.${urgency} 必须大于 0`,
                            value: value
                        });
                    } else if (value > 10) {
                        this.warnings.push({
                            field: `urgencyMultipliers.${urgency}`,
                            message: `urgencyMultipliers.${urgency} 过大 (>10)，可能导致紧急程度过度放大`,
                            value: value
                        });
                    }
                }
            }
        }

        // responseReward 验证
        if (config.responseReward !== undefined) {
            if (typeof config.responseReward !== 'number') {
                this.errors.push({
                    field: 'responseReward',
                    message: 'responseReward 必须是数字',
                    value: config.responseReward
                });
            } else if (config.responseReward < 0) {
                this.errors.push({
                    field: 'responseReward',
                    message: 'responseReward 不能为负数',
                    value: config.responseReward
                });
            }
        }

        // timeoutPenalty 验证
        if (config.timeoutPenalty !== undefined) {
            if (typeof config.timeoutPenalty !== 'number') {
                this.errors.push({
                    field: 'timeoutPenalty',
                    message: 'timeoutPenalty 必须是数字',
                    value: config.timeoutPenalty
                });
            } else if (config.timeoutPenalty > 0) {
                this.warnings.push({
                    field: 'timeoutPenalty',
                    message: 'timeoutPenalty 为正数，将作为奖励而非惩罚',
                    value: config.timeoutPenalty
                });
            }
        }

        // completionBonus 验证
        if (config.completionBonus !== undefined) {
            if (typeof config.completionBonus !== 'number') {
                this.errors.push({
                    field: 'completionBonus',
                    message: 'completionBonus 必须是数字',
                    value: config.completionBonus
                });
            } else if (config.completionBonus < 0) {
                this.errors.push({
                    field: 'completionBonus',
                    message: 'completionBonus 不能为负数',
                    value: config.completionBonus
                });
            }
        }

        return this.getResult();
    }

    /**
     * 验证赛季规则配置
     */
    validateSeasonRulesConfig(config: Partial<SeasonRulesConfig>): ValidationResult {
        this.clear();

        // winPoints 验证
        if (config.winPoints !== undefined) {
            if (typeof config.winPoints !== 'number') {
                this.errors.push({
                    field: 'winPoints',
                    message: 'winPoints 必须是数字',
                    value: config.winPoints
                });
            } else if (config.winPoints < 0) {
                this.errors.push({
                    field: 'winPoints',
                    message: 'winPoints 不能为负数',
                    value: config.winPoints
                });
            } else if (config.winPoints > 10) {
                this.warnings.push({
                    field: 'winPoints',
                    message: 'winPoints 过大 (>10)，可能导致积分差距过大',
                    value: config.winPoints
                });
            }
        }

        // drawPoints 验证
        if (config.drawPoints !== undefined) {
            if (typeof config.drawPoints !== 'number') {
                this.errors.push({
                    field: 'drawPoints',
                    message: 'drawPoints 必须是数字',
                    value: config.drawPoints
                });
            } else if (config.drawPoints < 0) {
                this.errors.push({
                    field: 'drawPoints',
                    message: 'drawPoints 不能为负数',
                    value: config.drawPoints
                });
            }
        }

        // lossPoints 验证
        if (config.lossPoints !== undefined) {
            if (typeof config.lossPoints !== 'number') {
                this.errors.push({
                    field: 'lossPoints',
                    message: 'lossPoints 必须是数字',
                    value: config.lossPoints
                });
            } else if (config.lossPoints < 0) {
                this.errors.push({
                    field: 'lossPoints',
                    message: 'lossPoints 不能为负数',
                    value: config.lossPoints
                });
            }
        }

        // goalsForBonus 验证
        if (config.goalsForBonus !== undefined) {
            if (typeof config.goalsForBonus !== 'number') {
                this.errors.push({
                    field: 'goalsForBonus',
                    message: 'goalsForBonus 必须是数字',
                    value: config.goalsForBonus
                });
            } else if (config.goalsForBonus > 5) {
                this.warnings.push({
                    field: 'goalsForBonus',
                    message: 'goalsForBonus 过大 (>5)，可能导致净胜分权重过高',
                    value: config.goalsForBonus
                });
            }
        }

        // goalsAgainstPenalty 验证
        if (config.goalsAgainstPenalty !== undefined) {
            if (typeof config.goalsAgainstPenalty !== 'number') {
                this.errors.push({
                    field: 'goalsAgainstPenalty',
                    message: 'goalsAgainstPenalty 必须是数字',
                    value: config.goalsAgainstPenalty
                });
            } else if (config.goalsAgainstPenalty > 0) {
                this.warnings.push({
                    field: 'goalsAgainstPenalty',
                    message: 'goalsAgainstPenalty 为正数，将作为奖励而非惩罚',
                    value: config.goalsAgainstPenalty
                });
            }
        }

        return this.getResult();
    }

    /**
     * 验证全部配置（仿真 + 博弈 + 赛季）
     */
    validateAllConfigs(
        simulation?: Partial<SimulationConfig>,
        gameTheory?: Partial<GameTheoryConfig>,
        seasonRules?: Partial<SeasonRulesConfig>
    ): ValidationResult {
        this.errors = [];
        this.warnings = [];

        if (simulation) {
            const simResult = this.validateSimulationConfig(simulation);
            this.errors.push(...simResult.errors.map(e => ({ ...e, field: `simulation.${e.field}` })));
            this.warnings.push(...simResult.warnings.map(w => ({ ...w, field: `simulation.${w.field}` })));
        }

        if (gameTheory) {
            const gtResult = this.validateGameTheoryConfig(gameTheory);
            this.errors.push(...gtResult.errors.map(e => ({ ...e, field: `gameTheory.${e.field}` })));
            this.warnings.push(...gtResult.warnings.map(w => ({ ...w, field: `gameTheory.${w.field}` })));
        }

        if (seasonRules) {
            const srResult = this.validateSeasonRulesConfig(seasonRules);
            this.errors.push(...srResult.errors.map(e => ({ ...e, field: `seasonRules.${e.field}` })));
            this.warnings.push(...srResult.warnings.map(w => ({ ...w, field: `seasonRules.${w.field}` })));
        }

        return this.getResult();
    }

    /**
     * 验证配置对象是否包含所有必填字段
     */
    checkMissingParams(
        config: Partial<SimulationConfig> | Partial<GameTheoryConfig> | Partial<SeasonRulesConfig>,
        configType: 'simulation' | 'gameTheory' | 'seasonRules'
    ): ValidationResult {
        this.clear();

        switch (configType) {
            case 'simulation': {
                const simConfig = config as Partial<SimulationConfig>;
                // simulationSpeed 必填检查
                if (simConfig.simulationSpeed === undefined) {
                    this.warnings.push({
                        field: 'simulationSpeed',
                        message: 'simulationSpeed 未设置，将使用默认值',
                        value: undefined
                    });
                }
                // maxSimulationTime 必填检查
                if (simConfig.maxSimulationTime === undefined) {
                    this.warnings.push({
                        field: 'maxSimulationTime',
                        message: 'maxSimulationTime 未设置，将使用默认值',
                        value: undefined
                    });
                }
                break;
            }
            case 'gameTheory': {
                const gtConfig = config as Partial<GameTheoryConfig>;
                // waitingCostPerMinute 必填检查
                if (gtConfig.waitingCostPerMinute === undefined) {
                    this.warnings.push({
                        field: 'waitingCostPerMinute',
                        message: 'waitingCostPerMinute 未设置，将使用默认值',
                        value: undefined
                    });
                }
                // urgencyMultipliers 必填检查
                if (gtConfig.urgencyMultipliers === undefined) {
                    this.warnings.push({
                        field: 'urgencyMultipliers',
                        message: 'urgencyMultipliers 未设置，将使用默认值',
                        value: undefined
                    });
                }
                break;
            }
            case 'seasonRules': {
                const srConfig = config as Partial<SeasonRulesConfig>;
                // winPoints 必填检查
                if (srConfig.winPoints === undefined) {
                    this.warnings.push({
                        field: 'winPoints',
                        message: 'winPoints 未设置，将使用默认值',
                        value: undefined
                    });
                }
                break;
            }
        }

        return this.getResult();
    }
}

/**
 * 创建验证器实例
 */
export function createValidator(): ConfigValidator {
    return new ConfigValidator();
}

/**
 * 快速验证配置（返回布尔值）
 */
export function quickValidate(
    simulation?: Partial<SimulationConfig>,
    gameTheory?: Partial<GameTheoryConfig>,
    seasonRules?: Partial<SeasonRulesConfig>
): boolean {
    const validator = new ConfigValidator();
    const result = validator.validateAllConfigs(simulation, gameTheory, seasonRules);
    return result.valid;
}

/**
 * 格式化验证错误为字符串
 */
export function formatValidationErrors(result: ValidationResult): string {
    if (result.valid && result.warnings.length === 0) {
        return '配置验证通过';
    }

    const parts: string[] = [];

    if (!result.valid) {
        parts.push('错误:');
        for (const err of result.errors) {
            parts.push(`  - ${err.field}: ${err.message}`);
        }
    }

    if (result.warnings.length > 0) {
        parts.push('警告:');
        for (const warn of result.warnings) {
            parts.push(`  - ${warn.field}: ${warn.message}`);
        }
    }

    return parts.join('\n');
}

export default ConfigValidator;