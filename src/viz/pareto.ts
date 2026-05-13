/**
 * Pareto 前沿可视化模块
 * 展示等待时间 vs 完成率的 tradeoff
 */

import type { ParetoPoint, StrategyType } from '../types/index.js';

/**
 * Pareto 图配置
 */
export interface ParetoConfig {
    width: number;           // ASCII 宽度
    height: number;          // ASCII 高度
    showLabels: boolean;     // 显示数据点标签
    showLegend: boolean;     // 显示图例
    colorize: boolean;       // 使用颜色
    maxPoints: number;       // 最多显示点数
}

/**
 * 默认 Pareto 配置
 */
export const DEFAULT_PARETO_CONFIG: ParetoConfig = {
    width: 80,
    height: 30,
    showLabels: true,
    showLegend: true,
    colorize: true,
    maxPoints: 20
};

/**
 * 策略颜色映射
 */
const STRATEGY_COLORS: Record<StrategyType, string> = {
    aggressive: '\x1b[31m',  // 红色
    conservative: '\x1b[34m', // 蓝色
    balanced: '\x1b[32m'     // 绿色
};

const COLOR_RESET = '\x1b[0m';

/**
 * Pareto 前沿生成器类
 */
export class ParetoFrontGenerator {
    private config: ParetoConfig;

    constructor(config: Partial<ParetoConfig> = {}) {
        this.config = { ...DEFAULT_PARETO_CONFIG, ...config };
    }

    /**
     * 生成 ASCII 格式的 Pareto 前沿图
     */
    generateAscii(paretoPoints: ParetoPoint[]): string {
        if (paretoPoints.length === 0) {
            return '（无 Pareto 数据）';
        }

        const { width, height } = this.config;
        const lines: string[] = [];

        // 表头
        lines.push('═'.repeat(width));
        lines.push('Pareto 前沿 - 等待时间 vs 完成率');
        lines.push('═'.repeat(width));
        lines.push('');

        // 过滤并排序数据
        const sorted = [...paretoPoints]
            .filter(p => p.waitingTime >= 0 && p.completionRate >= 0 && p.completionRate <= 1)
            .sort((a, b) => a.waitingTime - b.waitingTime);

        if (sorted.length === 0) {
            return '（无有效 Pareto 数据）';
        }

        // 计算坐标范围
        const minWait = Math.min(...sorted.map(p => p.waitingTime));
        const maxWait = Math.max(...sorted.map(p => p.waitingTime));
        const minRate = 0;
        const maxRate = 1;

        // 生成图表网格
        const chartWidth = width - 30;
        const chartHeight = height - 10;

        // Y 轴标签宽度
        const yLabelWidth = 12;

        // Y 轴标签
        const yStep = (maxRate - minRate) / chartHeight;
        for (let i = 0; i <= chartHeight; i++) {
            const y = maxRate - i * yStep;
            const yLabel = `${(y * 100).toFixed(0)}%`.padEnd(yLabelWidth);
            const row = i === chartHeight ? '└' : '│';

            if (i % 5 === 0) {
                const xLabel = i === chartHeight ? '└' : '│';
                lines.push(`${yLabel}${xLabel}${'─'.repeat(chartWidth)}► 等待时间`);
            } else {
                lines.push(`${yLabel}${row}${' '.repeat(chartWidth)}`);
            }
        }

        // X 轴
        lines.push(' '.repeat(yLabelWidth) + '└' + '─'.repeat(chartWidth) + '►');

        // X 轴标签
        const xStep = (maxWait - minWait) / 5;
        const xLabels = [];
        for (let i = 0; i <= 5; i++) {
            const x = minWait + i * xStep;
            xLabels.push(`${x.toFixed(0)}m`);
        }

        // 分散 X 轴标签
        const xLabelSpacing = Math.floor(chartWidth / 5);
        let xLabelLine = ' '.repeat(yLabelWidth + 1);
        for (let i = 0; i < 5; i++) {
            const pos = 1 + i * xLabelSpacing;
            const label = xLabels[i].padEnd(xLabelSpacing);
            xLabelLine += label;
        }
        xLabelLine += maxWait.toFixed(0) + 'm';
        lines.push(xLabelLine);

        // 绘制数据点
        lines.push('');
        lines.push('【策略图例】');
        lines.push('  激进策略: ● (完成率高，等待时间长)');
        lines.push('  保守策略: ● (完成率低，等待时间短)');
        lines.push('  均衡策略: ● (平衡点)');

        // 输出数据点摘要表
        lines.push('');
        lines.push('─'.repeat(width));
        lines.push('Pareto 最优解明细');
        lines.push('─'.repeat(width));

        const header = '排名'.padEnd(6) + '科室'.padEnd(20) + '策略'.padEnd(10) + '等待时间'.padEnd(12) + '完成率';
        lines.push(header);
        lines.push('─'.repeat(width));

        sorted.slice(0, this.config.maxPoints).forEach((point, index) => {
            const row = [
                (index + 1).toString().padEnd(6),
                point.deptId.substring(0, 18).padEnd(20),
                translateStrategy(point.strategy).padEnd(10),
                `${point.waitingTime.toFixed(1)} min`.padEnd(12),
                `${(point.completionRate * 100).toFixed(1)}%`
            ].join('');
            lines.push(row);
        });

        return lines.join('\n');
    }

    /**
     * 生成 HTML 格式的 Pareto 前沿图
     */
    generateHtml(paretoPoints: ParetoPoint[]): string {
        if (paretoPoints.length === 0) {
            return '<div class="pareto-empty">（无 Pareto 数据）</div>';
        }

        // 过滤并排序
        const sorted = [...paretoPoints]
            .filter(p => p.waitingTime >= 0 && p.completionRate >= 0 && p.completionRate <= 1)
            .sort((a, b) => a.waitingTime - b.waitingTime);

        // 准备 SVG 数据
        const width = 600;
        const height = 400;
        const padding = { top: 40, right: 40, bottom: 60, left: 80 };
        const chartWidth = width - padding.left - padding.right;
        const chartHeight = height - padding.top - padding.bottom;

        const minWait = Math.min(...sorted.map(p => p.waitingTime));
        const maxWait = Math.max(...sorted.map(p => p.waitingTime));
        const minRate = 0;
        const maxRate = 1;

        // 生成数据点 SVG 元素
        const pointsSvg = sorted.slice(0, this.config.maxPoints).map((point, index) => {
            const x = padding.left + ((point.waitingTime - minWait) / (maxWait - minWait || 1)) * chartWidth;
            const y = padding.top + (1 - (point.completionRate - minRate) / (maxRate - minRate || 1)) * chartHeight;
            const color = getStrategyHtmlColor(point.strategy);
            const strategyLabel = translateStrategy(point.strategy);

            return `
            <circle cx="${x}" cy="${y}" r="6" fill="${color}" opacity="0.8">
                <title>${point.deptId}
等待时间: ${point.waitingTime.toFixed(1)} min
完成率: ${(point.completionRate * 100).toFixed(1)}%
策略: ${strategyLabel}</title>
            </circle>
            <text x="${x}" y="${y - 12}" text-anchor="middle" font-size="10" fill="#666">
                ${point.deptId.substring(0, 8)}
            </text>`;
        }).join('');

        // 生成坐标轴网格线
        const gridLines = [];
        // Y 轴网格 (完成率 0-100%)
        for (let i = 0; i <= 5; i++) {
            const y = padding.top + (i / 5) * chartHeight;
            const label = `${(100 - i * 20)}%`;
            gridLines.push(`
            <line x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}"
                  stroke="#e0e0e0" stroke-dasharray="4"/>
            <text x="${padding.left - 10}" y="${y + 4}" text-anchor="end" font-size="11" fill="#666">${label}</text>`);
        }

        // X 轴网格 (等待时间)
        const xSteps = 5;
        for (let i = 0; i <= xSteps; i++) {
            const x = padding.left + (i / xSteps) * chartWidth;
            const label = `${Math.round(minWait + (i / xSteps) * (maxWait - minWait))}m`;
            gridLines.push(`
            <line x1="${x}" y1="${padding.top}" x2="${x}" y2="${height - padding.bottom}"
                  stroke="#e0e0e0" stroke-dasharray="4"/>
            <text x="${x}" y="${height - padding.bottom + 20}" text-anchor="middle" font-size="11" fill="#666">${label}</text>`);
        }

        return `
        <div class="pareto-chart">
            <h3>Pareto 前沿 - 等待时间 vs 完成率</h3>
            <svg width="${width}" height="${height}" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                <!-- 标题 -->
                <text x="${width / 2}" y="20" text-anchor="middle" font-size="14" font-weight="bold" fill="#333">
                    Pareto 前沿分析
                </text>

                <!-- Y 轴 -->
                <line x1="${padding.left}" y1="${padding.top}" x2="${padding.left}" y2="${height - padding.bottom}"
                      stroke="#333" stroke-width="2"/>
                <text x="${padding.left - 50}" y="${height / 2}" text-anchor="middle" font-size="12" fill="#333"
                      transform="rotate(-90, ${padding.left - 50}, ${height / 2})">完成率</text>

                <!-- X 轴 -->
                <line x1="${padding.left}" y1="${height - padding.bottom}" x2="${width - padding.right}" y2="${height - padding.bottom}"
                      stroke="#333" stroke-width="2"/>
                <text x="${width / 2}" y="${height - 10}" text-anchor="middle" font-size="12" fill="#333">等待时间</text>

                <!-- 网格线 -->
                ${gridLines.join('')}

                <!-- 数据点 -->
                ${pointsSvg}

                <!-- 图例 -->
                <g transform="translate(${width - padding.right - 120}, ${padding.top})">
                    <rect x="0" y="0" width="120" height="80" fill="#f8f9fa" stroke="#e0e0e0" rx="4"/>
                    <circle cx="15" cy="20" r="6" fill="#e74c3c"/>
                    <text x="30" y="24" font-size="11" fill="#333">激进策略</text>
                    <circle cx="15" cy="45" r="6" fill="#3498db"/>
                    <text x="30" y="49" font-size="11" fill="#333">保守策略</text>
                    <circle cx="15" cy="70" r="6" fill="#2ecc71"/>
                    <text x="30" y="74" font-size="11" fill="#333">均衡策略</text>
                </g>
            </svg>

            <!-- 数据表 -->
            <div class="pareto-table">
                <table>
                    <thead>
                        <tr>
                            <th>排名</th>
                            <th>科室</th>
                            <th>策略</th>
                            <th>等待时间</th>
                            <th>完成率</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${sorted.slice(0, this.config.maxPoints).map((point, index) => `
                        <tr>
                            <td>${index + 1}</td>
                            <td>${escapeHtml(point.deptId)}</td>
                            <td><span class="strategy-tag strategy-${point.strategy}">${translateStrategy(point.strategy)}</span></td>
                            <td>${point.waitingTime.toFixed(1)} min</td>
                            <td>${(point.completionRate * 100).toFixed(1)}%</td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>

            <style>
                .pareto-chart {
                    background: white;
                    border-radius: 8px;
                    padding: 20px;
                    margin: 20px 0;
                    box-shadow: 0 2px 10px rgba(0,0,0,0.1);
                }
                .pareto-chart h3 {
                    margin: 0 0 20px 0;
                    color: #333;
                    font-size: 1.2em;
                }
                .pareto-table {
                    margin-top: 20px;
                    overflow-x: auto;
                }
                .pareto-table table {
                    width: 100%;
                    border-collapse: collapse;
                }
                .pareto-table th,
                .pareto-table td {
                    padding: 10px;
                    text-align: left;
                    border-bottom: 1px solid #e9ecef;
                }
                .pareto-table th {
                    background: #f8f9fa;
                    font-weight: 600;
                }
                .strategy-tag {
                    display: inline-block;
                    padding: 2px 8px;
                    border-radius: 4px;
                    font-size: 0.85em;
                }
                .strategy-aggressive {
                    background: #fde8e8;
                    color: #c0392b;
                }
                .strategy-conservative {
                    background: #e8f4fd;
                    color: #2980b9;
                }
                .strategy-balanced {
                    background: #e8f8ef;
                    color: #27ae60;
                }
            </style>
        </div>`;
    }
}

/**
 * 翻译策略名称
 */
function translateStrategy(strategy: StrategyType): string {
    const map: Record<StrategyType, string> = {
        aggressive: '激进',
        conservative: '保守',
        balanced: '均衡',
    };
    return map[strategy] || strategy;
}

/**
 * 获取策略 HTML 颜色
 */
function getStrategyHtmlColor(strategy: StrategyType): string {
    const map: Record<StrategyType, string> = {
        aggressive: '#e74c3c',  // 红色
        conservative: '#3498db', // 蓝色
        balanced: '#2ecc71'      // 绿色
    };
    return map[strategy] || '#999';
}

/**
 * HTML 实体转义
 */
function escapeHtml(text: string): string {
    const map: Record<string, string> = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

/**
 * 创建 Pareto 前沿生成器
 */
export function createParetoGenerator(config?: Partial<ParetoConfig>): ParetoFrontGenerator {
    return new ParetoFrontGenerator(config);
}

/**
 * 从仿真结果创建 Pareto 数据点
 */
export function createParetoPointsFromSimulation(
    departmentStats: Array<{ deptId: string; avgWaitingTime: number; completionRate: number }>,
    strategyMap: Map<string, StrategyType>
): ParetoPoint[] {
    return departmentStats.map(stat => ({
        waitingTime: stat.avgWaitingTime,
        completionRate: stat.completionRate,
        strategy: strategyMap.get(stat.deptId) || 'balanced',
        deptId: stat.deptId
    }));
}