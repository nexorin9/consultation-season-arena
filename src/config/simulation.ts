/**
 * 仿真参数配置
 */

import { SimulationConfig } from '../types/index.js';

// 默认仿真参数
export const DEFAULT_SIMULATION_CONFIG: SimulationConfig = {
    simulationSpeed: 60,           // 60分钟/秒，即1分钟每秒
    maxSimulationTime: 480,        // 最大仿真8小时
    enableRealTimeOutput: true,
    randomSeed: undefined
};

/**
 * 仿真配置管理器
 */
export class SimulationConfigManager {
    private config: SimulationConfig;

    constructor(config?: Partial<SimulationConfig>) {
        this.config = {
            ...DEFAULT_SIMULATION_CONFIG,
            ...config
        };
    }

    /**
     * 获取完整配置
     */
    getConfig(): SimulationConfig {
        return { ...this.config };
    }

    /**
     * 更新配置
     */
    updateConfig(partial: Partial<SimulationConfig>): void {
        this.config = {
            ...this.config,
            ...partial
        };
    }

    /**
     * 获取仿真速度（分钟/秒）
     */
    getSimulationSpeed(): number {
        return this.config.simulationSpeed;
    }

    /**
     * 获取最大仿真时间（分钟）
     */
    getMaxSimulationTime(): number {
        return this.config.maxSimulationTime;
    }

    /**
     * 是否启用实时输出
     */
    isRealTimeOutputEnabled(): boolean {
        return this.config.enableRealTimeOutput;
    }

    /**
     * 获取随机种子
     */
    getRandomSeed(): number | undefined {
        return this.config.randomSeed;
    }

    /**
     * 从环境变量加载配置
     */
    static fromEnv(): SimulationConfigManager {
        const config: Partial<SimulationConfig> = {};

        if (process.env.SIMULATION_SPEED) {
            config.simulationSpeed = parseInt(process.env.SIMULATION_SPEED, 10);
        }
        if (process.env.MAX_SIMULATION_TIME) {
            config.maxSimulationTime = parseInt(process.env.MAX_SIMULATION_TIME, 10);
        }
        if (process.env.ENABLE_REALTIME_OUTPUT !== undefined) {
            config.enableRealTimeOutput = process.env.ENABLE_REALTIME_OUTPUT === 'true';
        }
        if (process.env.RANDOM_SEED) {
            config.randomSeed = parseInt(process.env.RANDOM_SEED, 10);
        }

        return new SimulationConfigManager(config);
    }

    /**
     * 从 JSON 对象加载配置
     */
    static fromJson(json: Record<string, unknown>): SimulationConfigManager {
        const config: Partial<SimulationConfig> = {};

        if (typeof json.simulationSpeed === 'number') {
            config.simulationSpeed = json.simulationSpeed;
        }
        if (typeof json.maxSimulationTime === 'number') {
            config.maxSimulationTime = json.maxSimulationTime;
        }
        if (typeof json.enableRealTimeOutput === 'boolean') {
            config.enableRealTimeOutput = json.enableRealTimeOutput;
        }
        if (typeof json.randomSeed === 'number') {
            config.randomSeed = json.randomSeed;
        }

        return new SimulationConfigManager(config);
    }

    /**
     * 验证配置参数
     */
    validate(): { valid: boolean; errors: string[] } {
        const errors: string[] = [];

        if (this.config.simulationSpeed <= 0) {
            errors.push('simulationSpeed must be positive');
        }
        if (this.config.maxSimulationTime <= 0) {
            errors.push('maxSimulationTime must be positive');
        }
        if (this.config.randomSeed !== undefined && this.config.randomSeed < 0) {
            errors.push('randomSeed must be non-negative');
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }
}

export default SimulationConfigManager;
