/**
 * 敏感性分析模块
 * 实现参数变化对仿真结果的影响分析
 */

import type {
    SimulationConfig,
    SimulationResult,
    Department,
    ConsultationRequest,
    StrategyType
} from '../types/index.js';
import { SimulationEngine } from '../sim/simulator.js';

/**
 * 参数扫描配置
 */
export interface ParameterRange {
    name: string;
    min: number;
    max: number;
    step: number;
    description?: string;
}

/**
 * 敏感性分析配置
 */
export interface SensitivityConfig {
    baseDepartments: Department[];
    baseRequests: ConsultationRequest[];
    baseSimulationConfig: Partial<SimulationConfig>;
    parameters: ParameterRange[];
    outputPath?: string;
}

/**
 * 单参数敏感性结果
 */
export interface SingleParameterSensitivityResult {
    parameterName: string;
    parameterDescription?: string;
    values: number[];
    avgWaitingTime: number[];
    completionRate: number[];
    timeoutRate: number[];
    strategyMetrics: {
        aggressive: number[];
        conservative: number[];
        balanced: number[];
    };
    trend: 'increasing' | 'decreasing' | 'stable' | 'non-monotonic';
    impactScore: number;  // 参数变化对结果的影响程度 (0-1)
}

/**
 * 敏感性分析结果
 */
export interface SensitivityAnalysisResult {
    timestamp: string;
    parameters: ParameterRange[];
    results: SingleParameterSensitivityResult[];
    criticalParameter: string | null;  // 影响最大的参数
    recommendations: string[];
}

/**
 * 敏感性分析器
 */
export class SensitivityAnalyzer {
    private config: SensitivityConfig;

    constructor(config: SensitivityConfig) {
        this.config = config;
    }

    /**
     * 运行敏感性分析
     */
    async analyze(onProgress?: (current: number, total: number, paramName: string) => void): Promise<SensitivityAnalysisResult> {
        const results: SingleParameterSensitivityResult[] = [];
        let criticalParameter: string | null = null;
        let maxImpact = 0;

        const totalParams = this.config.parameters.length;
        const stepsPerParam: Record<string, number> = {};

        // 计算每个参数需要多少步
        for (const param of this.config.parameters) {
            const steps = Math.ceil((param.max - param.min) / param.step) + 1;
            stepsPerParam[param.name] = Math.max(1, steps);
        }

        const totalSteps = Object.values(stepsPerParam).reduce((a, b) => a + b, 0);
        let currentStep = 0;

        for (const param of this.config.parameters) {
            const result = await this.analyzeParameter(
                param,
                (step) => {
                    if (onProgress) {
                        onProgress(++currentStep, totalSteps, param.name);
                    }
                }
            );
            results.push(result);

            if (result.impactScore > maxImpact) {
                maxImpact = result.impactScore;
                criticalParameter = param.name;
            }
        }

        const recommendations = this.generateRecommendations(results, criticalParameter);

        return {
            timestamp: new Date().toISOString(),
            parameters: this.config.parameters,
            results,
            criticalParameter,
            recommendations
        };
    }

    /**
     * 分析单个参数的影响
     */
    private async analyzeParameter(
        param: ParameterRange,
        onStep?: (step: number) => void
    ): Promise<SingleParameterSensitivityResult> {
        const values: number[] = [];
        const avgWaitingTime: number[] = [];
        const completionRate: number[] = [];
        const timeoutRate: number[] = [];
        const strategyMetrics = {
            aggressive: [] as number[],
            conservative: [] as number[],
            balanced: [] as number[]
        };

        // 生成参数值序列
        let currentValue = param.min;
        while (currentValue <= param.max) {
            values.push(currentValue);
            currentValue += param.step;
        }

        // 对每个参数值运行仿真
        for (let i = 0; i < values.length; i++) {
            const paramValue = values[i];

            // 创建修改后的配置
            const modifiedConfig = this.getModifiedConfig(param.name, paramValue);

            // 运行仿真
            const engine = new SimulationEngine(
                this.config.baseDepartments,
                this.config.baseRequests,
                modifiedConfig
            );

            const result = await engine.run();

            // 记录结果
            avgWaitingTime.push(result.avgWaitingTime);
            const completionRateValue = result.totalRequests > 0
                ? result.completedRequests / result.totalRequests
                : 0;
            completionRate.push(completionRateValue);
            timeoutRate.push(result.timeoutRate);

            // 记录策略指标
            strategyMetrics.aggressive.push(result.strategyComparison?.aggressive?.avgScore ?? 0);
            strategyMetrics.conservative.push(result.strategyComparison?.conservative?.avgScore ?? 0);
            strategyMetrics.balanced.push(result.strategyComparison?.balanced?.avgScore ?? 0);

            if (onStep) {
                onStep(i + 1);
            }
        }

        // 计算趋势和影响分数
        const trend = this.calculateTrend(avgWaitingTime);
        const impactScore = this.calculateImpactScore(avgWaitingTime, completionRate, timeoutRate);

        return {
            parameterName: param.name,
            parameterDescription: param.description,
            values,
            avgWaitingTime,
            completionRate,
            timeoutRate,
            strategyMetrics,
            trend,
            impactScore
        };
    }

    /**
     * 获取修改后的仿真配置
     */
    private getModifiedConfig(paramName: string, value: number): Partial<SimulationConfig> {
        const baseConfig = { ...this.config.baseSimulationConfig };

        switch (paramName) {
            case 'simulationSpeed':
                baseConfig.simulationSpeed = value;
                break;
            case 'maxSimulationTime':
                baseConfig.maxSimulationTime = value;
                break;
            case 'randomSeed':
                baseConfig.randomSeed = value;
                break;
            default:
                // 对于其他参数，可能需要修改科室配置
                break;
        }

        return baseConfig;
    }

    /**
     * 计算趋势
     */
    private calculateTrend(values: number[]): 'increasing' | 'decreasing' | 'stable' | 'non-monotonic' {
        if (values.length < 2) return 'stable';

        const differences: number[] = [];
        for (let i = 1; i < values.length; i++) {
            differences.push(values[i] - values[i - 1]);
        }

        const avgDiff = differences.reduce((a, b) => a + b, 0) / differences.length;
        const variance = differences.reduce((sum, d) => sum + Math.pow(d - avgDiff, 2), 0) / differences.length;

        // 检查是否存在明显波动
        const hasSignificantChange = Math.abs(avgDiff) > Math.sqrt(variance) * 2;

        if (!hasSignificantChange) {
            return 'stable';
        }

        // 检查是否单调
        const allPositive = differences.every(d => d > 0);
        const allNegative = differences.every(d => d < 0);

        if (allPositive) return 'increasing';
        if (allNegative) return 'decreasing';

        return 'non-monotonic';
    }

    /**
     * 计算影响分数
     */
    private calculateImpactScore(
        avgWaitingTime: number[],
        completionRate: number[],
        timeoutRate: number[]
    ): number {
        if (avgWaitingTime.length < 2) return 0;

        // 计算每个指标的变化范围
        const waitingTimeRange = this.calculateRange(avgWaitingTime);
        const completionRateRange = this.calculateRange(completionRate);
        const timeoutRateRange = this.calculateRange(timeoutRate);

        // 计算平均值用于归一化
        const avgWaitingTimeMean = avgWaitingTime.reduce((a, b) => a + b, 0) / avgWaitingTime.length;
        const avgCompletionRateMean = completionRate.reduce((a, b) => a + b, 0) / completionRate.length;

        // 归一化影响分数
        const normalizedWaitingTimeImpact = avgWaitingTimeMean > 0
            ? waitingTimeRange / avgWaitingTimeMean
            : 0;
        const normalizedCompletionRateImpact = avgCompletionRateMean > 0
            ? completionRateRange / avgCompletionRateMean
            : 0;
        const normalizedTimeoutRateImpact = timeoutRateRange;

        // 加权平均
        const impactScore = Math.min(1,
            (normalizedWaitingTimeImpact * 0.4 +
             normalizedCompletionRateImpact * 0.4 +
             normalizedTimeoutRateImpact * 0.2)
        );

        return Math.round(impactScore * 100) / 100;
    }

    /**
     * 计算数组的变化范围
     */
    private calculateRange(values: number[]): number {
        if (values.length === 0) return 0;
        const min = Math.min(...values);
        const max = Math.max(...values);
        return max - min;
    }

    /**
     * 生成建议
     */
    private generateRecommendations(
        results: SingleParameterSensitivityResult[],
        criticalParameter: string | null
    ): string[] {
        const recommendations: string[] = [];

        if (criticalParameter) {
            recommendations.push(
                `关键参数 "${criticalParameter}" 对仿真结果影响最大，建议重点调优`
            );
        }

        // 分析每个参数的趋势
        for (const result of results) {
            if (result.trend === 'increasing' && result.parameterName === 'maxSimulationTime') {
                recommendations.push(
                    `增加仿真最大时间可以改善完成率，但需考虑实际业务场景限制`
                );
            } else if (result.trend === 'decreasing' && result.parameterName === 'maxSimulationTime') {
                recommendations.push(
                    `缩短仿真时间可能导致超时增加，建议保持合理的时间窗口`
                );
            }

            // 高影响参数的建议
            if (result.impactScore > 0.5) {
                recommendations.push(
                    `参数 ${result.parameterName} 影响分数较高(${result.impactScore})，调整时需谨慎`
                );
            }
        }

        // 基于完成率趋势的建议
        const completionRateResults = results.filter(r =>
            r.avgWaitingTime.length > 0 &&
            r.completionRate.some(c => c < 0.8)
        );

        if (completionRateResults.length > 0) {
            recommendations.push(
                `部分参数组合下完成率偏低(<80%)，建议优化科室响应策略或增加资源投入`
            );
        }

        return recommendations;
    }

    /**
     * 生成 ASCII 报告
     */
    generateAsciiReport(result: SensitivityAnalysisResult): string {
        let report = '='.repeat(60) + '\n';
        report += '敏感性分析报告\n';
        report += '='.repeat(60) + '\n';
        report += `生成时间: ${result.timestamp}\n\n`;

        if (result.criticalParameter) {
            report += `关键参数: ${result.criticalParameter}\n\n`;
        }

        report += '-'.repeat(60) + '\n';

        for (const paramResult of result.results) {
            report += `\n参数: ${paramResult.parameterName}`;
            if (paramResult.parameterDescription) {
                report += ` (${paramResult.parameterDescription})`;
            }
            report += '\n';
            report += `趋势: ${paramResult.trend}\n`;
            report += `影响分数: ${paramResult.impactScore}\n\n`;

            // 表格标题
            report += '值\t\t平均等待时间\t完成率\t\t超时率\n';
            report += '-'.repeat(60) + '\n';

            for (let i = 0; i < paramResult.values.length; i++) {
                report += `${paramResult.values[i].toFixed(2)}\t\t`;
                report += `${paramResult.avgWaitingTime[i].toFixed(2)}\t\t`;
                report += `${(paramResult.completionRate[i] * 100).toFixed(1)}%\t\t`;
                report += `${(paramResult.timeoutRate[i] * 100).toFixed(1)}%\n`;
            }

            report += '\n策略评分:\n';
            report += '\t\t激进\t\t保守\t\t均衡\n';
            report += '-'.repeat(60) + '\n';
            for (let i = 0; i < paramResult.values.length; i++) {
                report += `${paramResult.values[i].toFixed(2)}\t\t`;
                report += `${paramResult.strategyMetrics.aggressive[i].toFixed(2)}\t\t`;
                report += `${paramResult.strategyMetrics.conservative[i].toFixed(2)}\t\t`;
                report += `${paramResult.strategyMetrics.balanced[i].toFixed(2)}\n`;
            }

            report += '\n' + '-'.repeat(60) + '\n';
        }

        if (result.recommendations.length > 0) {
            report += '\n建议:\n';
            for (const rec of result.recommendations) {
                report += `* ${rec}\n`;
            }
        }

        report += '='.repeat(60) + '\n';

        return report;
    }

    /**
     * 生成 JSON 导出数据
     */
    exportToJson(result: SensitivityAnalysisResult): string {
        return JSON.stringify(result, null, 2);
    }
}

/**
 * 创建敏感性分析器
 */
export function createSensitivityAnalyzer(
    config: SensitivityConfig
): SensitivityAnalyzer {
    return new SensitivityAnalyzer(config);
}

/**
 * 快速敏感性分析（单一参数）
 */
export async function quickSensitivityAnalysis(
    departments: Department[],
    requests: ConsultationRequest[],
    paramName: string,
    min: number,
    max: number,
    step: number
): Promise<SingleParameterSensitivityResult> {
    const config: SensitivityConfig = {
        baseDepartments: departments,
        baseRequests: requests,
        baseSimulationConfig: {},
        parameters: [{ name: paramName, min, max, step }]
    };

    const analyzer = new SensitivityAnalyzer(config);
    const result = await analyzer.analyze();

    return result.results[0];
}