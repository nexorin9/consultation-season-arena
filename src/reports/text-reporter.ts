/**
 * 文本报告生成器 - 生成 ASCII 格式的仿真报告
 */

import type {
    SimulationResult,
    SeasonStanding,
    DepartmentStats,
    StrategyComparison,
    ParetoPoint
} from '../types/index.js';
import { DEFAULT_GAME_CONFIG } from '../types/index.js';

export interface TextReporterOptions {
    showHeader?: boolean;
    showStrategyComparison?: boolean;
    showParetoFront?: boolean;
    showDepartmentStats?: boolean;
    width?: number;
}

/**
 * 生成完整的文本仿真报告
 */
export function generateSimulationReport(
    result: SimulationResult,
    standings: SeasonStanding[],
    departmentStats: DepartmentStats[],
    options: TextReporterOptions = {}
): string {
    const {
        showHeader = true,
        showStrategyComparison = true,
        showParetoFront = true,
        showDepartmentStats = true,
        width = 80
    } = options;

    const lines: string[] = [];

    // 标题
    if (showHeader) {
        lines.push(...generateHeader(result, width));
    }

    // 总体统计
    lines.push(...generateOverallStats(result, width));

    // 策略对比
    if (showStrategyComparison) {
        lines.push(...generateStrategyComparison(result.strategyComparison, width));
    }

    // Pareto 前沿
    if (showParetoFront) {
        lines.push(...generateParetoFront(result.paretoFront, width));
    }

    // 科室统计
    if (showDepartmentStats) {
        lines.push(...generateDepartmentStats(departmentStats, width));
    }

    // 积分榜
    lines.push(...generateStandings(standings, width));

    return lines.join('\n');
}

/**
 * 生成报告头部
 */
function generateHeader(result: SimulationResult, width: number): string[] {
    const lines: string[] = [];
    const border = '═'.repeat(width);

    lines.push(border);
    lines.push(centerText('会诊等待博弈推演赛季台 - 仿真报告', width));
    lines.push(border);
    lines.push('');

    const date = new Date(result.simulationDate).toLocaleString('zh-CN');
    lines.push(`仿真日期: ${date}`);
    lines.push(`赛季 ID: ${result.seasonId}`);
    lines.push('');

    return lines;
}

/**
 * 生成总体统计
 */
function generateOverallStats(result: SimulationResult, width: number): string[] {
    const lines: string[] = [];
    const border = '─'.repeat(width);

    lines.push(border);
    lines.push(centerText('总体统计', width));
    lines.push(border);

    const stats: [string, string][] = [
        ['总请求数', result.totalRequests.toString()],
        ['完成数', result.completedRequests.toString()],
        ['完成率', `${((result.completedRequests / result.totalRequests) * 100).toFixed(1)}%`],
        ['平均等待时间', `${result.avgWaitingTime.toFixed(1)} 分钟`],
        ['平均响应时间', `${result.avgResponseTime.toFixed(1)} 分钟`],
        ['超时率', `${(result.timeoutRate * 100).toFixed(1)}%`],
    ];

    lines.push(formatKeyValueTable(stats, width));
    lines.push('');

    return lines;
}

/**
 * 生成策略对比
 */
function generateStrategyComparison(comparison: StrategyComparison, width: number): string[] {
    const lines: string[] = [];
    const border = '─'.repeat(width);

    lines.push(border);
    lines.push(centerText('策略对比分析', width));
    lines.push(border);

    const strategies = [
        { key: '激进策略', data: comparison.aggressive },
        { key: '保守策略', data: comparison.conservative },
        { key: '均衡策略', data: comparison.balanced },
    ];

    for (const strategy of strategies) {
        lines.push('');
        lines.push(`【${strategy.key}】`);
        lines.push('─'.repeat(30));

        const metrics: [string, string][] = [
            ['平均等待时间', `${strategy.data.avgWaitingTime.toFixed(1)} 分钟`],
            ['完成率', `${(strategy.data.completionRate * 100).toFixed(1)}%`],
            ['超时率', `${(strategy.data.timeoutRate * 100).toFixed(1)}%`],
            ['平均评分', strategy.data.avgScore.toFixed(2)],
        ];

        lines.push(formatKeyValueTable(metrics, width));
    }

    lines.push('');
    return lines;
}

/**
 * 生成 Pareto 前沿
 */
function generateParetoFront(paretoFront: ParetoPoint[], width: number): string[] {
    const lines: string[] = [];
    const border = '─'.repeat(width);

    lines.push(border);
    lines.push(centerText('Pareto 前沿 - 等待时间 vs 完成率', width));
    lines.push(border);

    if (paretoFront.length === 0) {
        lines.push('（无 Pareto 最优解）');
        lines.push('');
        return lines;
    }

    // 表头
    const header = ['排名', '科室', '策略', '等待时间', '完成率'];
    const colWidths = [6, 20, 12, 12, 10];
    lines.push(formatTableRow(header, colWidths));
    lines.push('─'.repeat(width));

    // 数据行
    paretoFront
        .slice(0, 10) // 最多显示 10 条
        .forEach((point, index) => {
            const row = [
                (index + 1).toString(),
                point.deptId.substring(0, 18),
                translateStrategy(point.strategy),
                `${point.waitingTime.toFixed(1)} min`,
                `${(point.completionRate * 100).toFixed(1)}%`,
            ];
            lines.push(formatTableRow(row, colWidths));
        });

    lines.push('');
    return lines;
}

/**
 * 生成科室统计
 */
function generateDepartmentStats(stats: DepartmentStats[], width: number): string[] {
    const lines: string[] = [];
    const border = '─'.repeat(width);

    lines.push(border);
    lines.push(centerText('科室统计明细', width));
    lines.push(border);

    if (stats.length === 0) {
        lines.push('（无科室统计数据）');
        lines.push('');
        return lines;
    }

    // 表头
    const header = ['科室ID', '总请求', '完成', '完成率', '平均等待', '平均响应', '超时'];
    const colWidths = [16, 8, 6, 8, 10, 10, 8];
    lines.push(formatTableRow(header, colWidths));
    lines.push('─'.repeat(width));

    // 数据行
    for (const stat of stats) {
        const row = [
            stat.deptId.substring(0, 14),
            stat.totalRequests.toString(),
            stat.completedRequests.toString(),
            `${(stat.completionRate * 100).toFixed(1)}%`,
            `${stat.avgWaitingTime.toFixed(1)}m`,
            `${stat.avgResponseTime.toFixed(1)}m`,
            stat.timeoutCount.toString(),
        ];
        lines.push(formatTableRow(row, colWidths));
    }

    lines.push('');
    return lines;
}

/**
 * 生成积分榜
 */
function generateStandings(standings: SeasonStanding[], width: number): string[] {
    const lines: string[] = [];
    const border = '─'.repeat(width);

    lines.push(border);
    lines.push(centerText('赛季积分榜', width));
    lines.push(border);

    if (standings.length === 0) {
        lines.push('（无积分榜数据）');
        lines.push('');
        return lines;
    }

    // 表头
    const header = ['排名', '科室', '积分', '胜', '平', '负', '净胜球'];
    const colWidths = [6, 20, 8, 6, 6, 6, 10];
    lines.push(formatTableRow(header, colWidths));
    lines.push('─'.repeat(width));

    // 数据行
    const sortedStandings = [...standings].sort((a, b) => a.rank - b.rank);
    for (const standing of sortedStandings) {
        const row = [
            standing.rank.toString(),
            standing.deptId.substring(0, 18),
            standing.points.toString(),
            standing.wins.toString(),
            standing.draws.toString(),
            standing.losses.toString(),
            standing.goalDiff >= 0 ? `+${standing.goalDiff}` : standing.goalDiff.toString(),
        ];
        lines.push(formatTableRow(row, colWidths));
    }

    lines.push('');
    return lines;
}

/**
 * 生成科室对比分析报告
 */
export function generateDepartmentComparisonReport(
    stats: DepartmentStats[],
    width: number = 80
): string {
    const lines: string[] = [];
    const border = '═'.repeat(width);

    lines.push(border);
    lines.push(centerText('科室对比分析报告', width));
    lines.push(border);
    lines.push('');

    if (stats.length === 0) {
        lines.push('（无科室统计数据）');
        return lines.join('\n');
    }

    // 按完成率排序
    const sorted = [...stats].sort((a, b) => b.completionRate - a.completionRate);
    const topPerformer = sorted[0];
    const bottomPerformer = sorted[sorted.length - 1];

    lines.push('【表现最佳科室】');
    lines.push(`  ${topPerformer.deptId}`);
    lines.push(`  完成率: ${(topPerformer.completionRate * 100).toFixed(1)}%`);
    lines.push(`  平均等待: ${topPerformer.avgWaitingTime.toFixed(1)} 分钟`);
    lines.push(`  超时次数: ${topPerformer.timeoutCount}`);
    lines.push('');

    lines.push('【表现待提升科室】');
    lines.push(`  ${bottomPerformer.deptId}`);
    lines.push(`  完成率: ${(bottomPerformer.completionRate * 100).toFixed(1)}%`);
    lines.push(`  平均等待: ${bottomPerformer.avgWaitingTime.toFixed(1)} 分钟`);
    lines.push(`  超时次数: ${bottomPerformer.timeoutCount}`);
    lines.push('');

    // 等待时间对比
    lines.push('【等待时间对比】');
    const sortedByWait = [...stats].sort((a, b) => a.avgWaitingTime - b.avgWaitingTime);
    for (const stat of sortedByWait) {
        const barLength = Math.round((stat.avgWaitingTime / sortedByWait[sortedByWait.length - 1].avgWaitingTime) * 30);
        const bar = '█'.repeat(barLength);
        lines.push(`  ${stat.deptId.substring(0, 12).padEnd(12)} ${stat.avgWaitingTime.toFixed(1).padStart(6)} min ${bar}`);
    }
    lines.push('');

    // 完成率对比
    lines.push('【完成率对比】');
    const sortedByComplete = [...stats].sort((a, b) => b.completionRate - a.completionRate);
    for (const stat of sortedByComplete) {
        const barLength = Math.round(stat.completionRate * 30);
        const bar = '█'.repeat(barLength);
        lines.push(`  ${stat.deptId.substring(0, 12).padEnd(12)} ${(stat.completionRate * 100).toFixed(1).padStart(6)}% ${bar}`);
    }
    lines.push('');

    return lines.join('\n');
}

// ============ 辅助函数 ============

function centerText(text: string, width: number): string {
    const padding = Math.max(0, Math.floor((width - text.length) / 2));
    return ' '.repeat(padding) + text;
}

function translateStrategy(strategy: string): string {
    const map: Record<string, string> = {
        aggressive: '激进',
        conservative: '保守',
        balanced: '均衡',
    };
    return map[strategy] || strategy;
}

function formatTableRow(row: string[], colWidths: number[]): string {
    return row.map((cell, i) => cell.toString().padEnd(colWidths[i])).join(' │ ');
}

function formatKeyValueTable(rows: [string, string][], width: number): string {
    const maxKeyWidth = Math.max(...rows.map(([k]) => k.length));
    return rows
        .map(([key, value]) => `  ${key.padEnd(maxKeyWidth)} : ${value}`)
        .join('\n');
}