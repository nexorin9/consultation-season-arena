/**
 * 配置管理模块
 * 统一导出各配置管理器
 */

export { SimulationConfigManager, DEFAULT_SIMULATION_CONFIG } from './simulation.js';
export type { SimulationConfig } from '../types/index.js';

export { GameTheoryConfigManager } from './game-theory.js';
export { DEFAULT_GAME_CONFIG } from '../types/index.js';
export type { GameTheoryConfig } from '../types/index.js';

export { SeasonConfigManager } from './season.js';
export { DEFAULT_SEASON_RULES } from '../types/index.js';
export type { SeasonRulesConfig } from '../types/index.js';

export { ConfigValidator, createValidator, quickValidate, formatValidationErrors } from './validator.js';
export type { ValidationResult, ValidationError, ValidationWarning } from './validator.js';

import { SimulationConfigManager } from './simulation.js';
import { GameTheoryConfigManager } from './game-theory.js';
import { SeasonConfigManager } from './season.js';

/**
 * 应用全局配置
 */
export interface AppConfig {
    simulation: SimulationConfigManager;
    gameTheory: GameTheoryConfigManager;
    season: SeasonConfigManager;
}

/**
 * 创建全局配置实例
 */
export function createAppConfig(): AppConfig {
    return {
        simulation: SimulationConfigManager.fromEnv(),
        gameTheory: GameTheoryConfigManager.fromEnv(),
        season: SeasonConfigManager.fromEnv()
    };
}

/**
 * 默认全局配置实例
 */
export const defaultAppConfig: AppConfig = {
    simulation: new SimulationConfigManager(),
    gameTheory: new GameTheoryConfigManager(),
    season: new SeasonConfigManager()
};
