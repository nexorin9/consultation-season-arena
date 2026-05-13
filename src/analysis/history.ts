/**
 * 历史对比模块
 * 实现赛季历史对比和趋势分析
 */

import type { Season, SeasonStanding, Department, SeasonStats } from '../types/index.js';
import { SeasonRepository } from '../season/repository.js';
import { SeasonScorer } from '../season/scorer.js';

/**
 * 单个科室的历史数据点
 */
export interface DeptHistoryPoint {
    seasonId: string;
    seasonName: string;
    endDate: string | null;
    points: number;
    rank: number;
    wins: number;
    draws: number;
    losses: number;
    goalsFor: number;
    goalsAgainst: number;
    goalDiff: number;
}

/**
 * 科室趋势数据
 */
export interface DeptTrend {
    deptId: string;
    deptName: string;
    dataPoints: DeptHistoryPoint[];
    avgPoints: number;
    avgRank: number;
    trend: 'improving' | 'declining' | 'stable' | 'volatile';
    trendScore: number;  // 0-100, higher means improving
    totalMatches: number;
    winRate: number;
}

/**
 * 赛季对比条目
 */
export interface SeasonComparisonEntry {
    season: Season;
    standings: SeasonStanding[];
    stats: SeasonStats;
    avgPoints: number;
    avgRank: number;
}

/**
 * 赛季对比结果
 */
export interface SeasonComparisonResult {
    seasons: SeasonComparisonEntry[];
    deptTrends: DeptTrend[];
    overallTrend: 'improving' | 'declining' | 'stable';
    mostImprovedDept: string | null;
    mostDeclinedDept: string | null;
    totalSeasonsCompared: number;
}

/**
 * 趋势线数据点
 */
export interface TrendLinePoint {
    x: number;  // index (0, 1, 2, ...)
    label: string;  // season name or date
    value: number;
}

/**
 * 趋势线数据
 */
export interface TrendLine {
    deptId: string;
    deptName: string;
    metric: 'points' | 'rank' | 'goalsFor' | 'goalDiff' | 'winRate';
    points: TrendLinePoint[];
    slope: number;  // positive means improving
    intercept: number;
    rSquared: number;  // correlation coefficient
}

/**
 * 历史对比配置
 */
export interface HistoryConfig {
    seasonIds?: string[];  // specific seasons to compare, or all if empty
    deptIds?: string[];   // specific departments to track, or all if empty
    limit?: number;       // limit number of seasons to compare
}

/**
 * 历史对比分析器
 */
export class HistoryAnalyzer {
    private repository: SeasonRepository;
    private scorer: SeasonScorer;
    private departments: Map<string, Department>;

    constructor(departments: Department[]) {
        this.repository = new SeasonRepository();
        this.scorer = new SeasonScorer();
        this.departments = new Map(departments.map(d => [d.id, d]));
    }

    /**
     * 比较多个赛季
     */
    compareSeasons(config: HistoryConfig = {}): SeasonComparisonResult {
        const { seasonIds, limit = 10 } = config;

        // Get seasons to compare
        let seasons: Season[];
        if (seasonIds && seasonIds.length > 0) {
            seasons = seasonIds
                .map(id => this.repository.getSeasonById(id))
                .filter((s): s is Season => s !== null);
        } else {
            seasons = this.repository.getHistoricalSeasons(limit);
        }

        // Sort by date
        seasons.sort((a, b) => {
            const dateA = a.endDate || a.startDate;
            const dateB = b.endDate || b.startDate;
            return dateA.localeCompare(dateB);
        });

        const seasonEntries: SeasonComparisonEntry[] = [];
        for (const season of seasons) {
            const standings = this.repository.getStandingsBySeason(season.id);
            const stats = this.calculateSeasonStats(season, standings);
            const avgPoints = standings.length > 0
                ? standings.reduce((sum, s) => sum + s.points, 0) / standings.length
                : 0;
            const avgRank = standings.length > 0
                ? standings.reduce((sum, s) => sum + s.rank, 0) / standings.length
                : 0;

            seasonEntries.push({
                season,
                standings,
                stats,
                avgPoints,
                avgRank
            });
        }

        // Calculate department trends
        const deptTrends = this.calculateDeptTrends(seasons);

        // Find most improved and declined
        let mostImprovedDept: string | null = null;
        let mostDeclinedDept: string | null = null;
        let maxImprovement = -Infinity;
        let maxDecline = Infinity;

        for (const trend of deptTrends) {
            if (trend.trendScore > maxImprovement) {
                maxImprovement = trend.trendScore;
                mostImprovedDept = trend.deptId;
            }
            if (trend.trendScore < maxDecline) {
                maxDecline = trend.trendScore;
                mostDeclinedDept = trend.deptId;
            }
        }

        // Calculate overall trend
        const overallTrend = this.calculateOverallTrend(deptTrends);

        return {
            seasons: seasonEntries,
            deptTrends,
            overallTrend,
            mostImprovedDept,
            mostDeclinedDept,
            totalSeasonsCompared: seasons.length
        };
    }

    /**
     * 计算单个科室的历史趋势
     */
    getDeptTrend(deptId: string): DeptTrend | null {
        const seasons = this.repository.getHistoricalSeasons(100);
        seasons.sort((a, b) => {
            const dateA = a.endDate || a.startDate;
            const dateB = b.endDate || b.startDate;
            return dateA.localeCompare(dateB);
        });

        const dataPoints: DeptHistoryPoint[] = [];

        for (const season of seasons) {
            const standing = this.repository.getStanding(season.id, deptId);
            if (standing) {
                dataPoints.push({
                    seasonId: season.id,
                    seasonName: season.name,
                    endDate: season.endDate,
                    points: standing.points,
                    rank: standing.rank,
                    wins: standing.wins,
                    draws: standing.draws,
                    losses: standing.losses,
                    goalsFor: standing.goalsFor,
                    goalsAgainst: standing.goalsAgainst,
                    goalDiff: standing.goalDiff
                });
            }
        }

        if (dataPoints.length === 0) {
            return null;
        }

        const dept = this.departments.get(deptId);
        return this.calculateDeptTrendObject(deptId, dept?.name || deptId, dataPoints);
    }

    /**
     * 生成趋势线
     */
    generateTrendLine(
        deptId: string,
        metric: 'points' | 'rank' | 'goalsFor' | 'goalDiff' | 'winRate',
        seasons?: Season[]
    ): TrendLine | null {
        const allSeasons = seasons || this.repository.getHistoricalSeasons(100);
        allSeasons.sort((a, b) => {
            const dateA = a.endDate || a.startDate;
            const dateB = b.endDate || b.startDate;
            return dateA.localeCompare(dateB);
        });

        const points: TrendLinePoint[] = [];

        for (let i = 0; i < allSeasons.length; i++) {
            const season = allSeasons[i];
            const standing = this.repository.getStanding(season.id, deptId);

            if (standing) {
                let value: number;
                switch (metric) {
                    case 'points':
                        value = standing.points;
                        break;
                    case 'rank':
                        value = standing.rank;
                        break;
                    case 'goalsFor':
                        value = standing.goalsFor;
                        break;
                    case 'goalDiff':
                        value = standing.goalDiff;
                        break;
                    case 'winRate':
                        const total = standing.wins + standing.draws + standing.losses;
                        value = total > 0 ? (standing.wins / total) * 100 : 0;
                        break;
                }

                points.push({
                    x: i,
                    label: season.name,
                    value
                });
            }
        }

        if (points.length < 2) {
            return null;
        }

        const dept = this.departments.get(deptId);
        const regressionPoints = points.map(p => ({ x: p.x, y: p.value }));
        const { slope, intercept, rSquared } = this.calculateLinearRegression(regressionPoints);

        return {
            deptId,
            deptName: dept?.name || deptId,
            metric,
            points,
            slope,
            intercept,
            rSquared
        };
    }

    /**
     * 生成多科室趋势线对比
     */
    compareTrendLines(
        deptIds: string[],
        metric: 'points' | 'rank' | 'goalsFor' | 'goalDiff' | 'winRate'
    ): TrendLine[] {
        const lines: TrendLine[] = [];

        for (const deptId of deptIds) {
            const line = this.generateTrendLine(deptId, metric);
            if (line) {
                lines.push(line);
            }
        }

        return lines;
    }

    /**
     * 计算赛季统计
     */
    private calculateSeasonStats(season: Season, standings: SeasonStanding[]): SeasonStats {
        if (standings.length === 0) {
            return {
                totalDepartments: 0,
                totalRequests: 0,
                completedRequests: 0,
                avgWaitingTime: 0,
                avgResponseTime: 0,
                timeoutRate: 0,
                topPerformer: null
            };
        }

        // Find top performer
        const topStanding = standings.reduce((best, current) =>
            current.points > best.points ? current : best
        );
        const topPerformer = this.departments.get(topStanding.deptId) || null;

        // Calculate totals
        const totalGoalsFor = standings.reduce((sum, s) => sum + s.goalsFor, 0);
        const totalGoalsAgainst = standings.reduce((sum, s) => sum + s.goalsAgainst, 0);
        const totalMatches = standings.reduce((sum, s) => sum + s.wins + s.draws + s.losses, 0);

        return {
            totalDepartments: standings.length,
            totalRequests: totalGoalsFor + totalGoalsAgainst,
            completedRequests: totalGoalsFor,
            avgWaitingTime: 0,  // Not tracked in standings
            avgResponseTime: 0,  // Not tracked in standings
            timeoutRate: totalMatches > 0 ? totalGoalsAgainst / totalMatches : 0,
            topPerformer
        };
    }

    /**
     * 计算科室趋势
     */
    private calculateDeptTrends(seasons: Season[]): DeptTrend[] {
        const deptTrendsMap = new Map<string, DeptHistoryPoint[]>();

        for (const season of seasons) {
            const standings = this.repository.getStandingsBySeason(season.id);

            for (const standing of standings) {
                if (!deptTrendsMap.has(standing.deptId)) {
                    deptTrendsMap.set(standing.deptId, []);
                }

                const dataPoints = deptTrendsMap.get(standing.deptId)!;
                dataPoints.push({
                    seasonId: season.id,
                    seasonName: season.name,
                    endDate: season.endDate,
                    points: standing.points,
                    rank: standing.rank,
                    wins: standing.wins,
                    draws: standing.draws,
                    losses: standing.losses,
                    goalsFor: standing.goalsFor,
                    goalsAgainst: standing.goalsAgainst,
                    goalDiff: standing.goalDiff
                });
            }
        }

        const trends: DeptTrend[] = [];

        for (const [deptId, dataPoints] of deptTrendsMap) {
            // Sort by season date
            dataPoints.sort((a, b) => (a.endDate || '').localeCompare(b.endDate || ''));

            const dept = this.departments.get(deptId);
            const trend = this.calculateDeptTrendObject(deptId, dept?.name || deptId, dataPoints);
            trends.push(trend);
        }

        return trends;
    }

    /**
     * 计算科室趋势对象
     */
    private calculateDeptTrendObject(
        deptId: string,
        deptName: string,
        dataPoints: DeptHistoryPoint[]
    ): DeptTrend {
        const avgPoints = dataPoints.reduce((sum, p) => sum + p.points, 0) / dataPoints.length;
        const avgRank = dataPoints.reduce((sum, p) => sum + p.rank, 0) / dataPoints.length;
        const totalMatches = dataPoints.reduce((sum, p) => sum + p.wins + p.draws + p.losses, 0);
        const totalWins = dataPoints.reduce((sum, p) => sum + p.wins, 0);
        const winRate = totalMatches > 0 ? (totalWins / totalMatches) * 100 : 0;

        // Calculate trend score using linear regression on points
        const points = dataPoints.map((p, i) => ({ x: i, y: p.points as number }));
        const { slope } = this.calculateLinearRegression(points);

        // Normalize slope to 0-100 scale (higher means improving)
        // Assuming slope of 1 point per season is "good" improvement
        const normalizedSlope = Math.max(-50, Math.min(50, slope * 10)); // Clamp to -50 to 50
        const trendScore = 50 + normalizedSlope; // 0-100 scale, 50 = stable

        // Determine trend type
        let trend: 'improving' | 'declining' | 'stable' | 'volatile';
        if (dataPoints.length < 3) {
            trend = 'stable';
        } else {
            // Calculate variance in ranks
            const rankVariance = this.calculateVariance(dataPoints.map(p => p.rank));
            if (rankVariance > 2) {
                trend = 'volatile';
            } else if (trendScore > 60) {
                trend = 'improving';
            } else if (trendScore < 40) {
                trend = 'declining';
            } else {
                trend = 'stable';
            }
        }

        return {
            deptId,
            deptName,
            dataPoints,
            avgPoints: Math.round(avgPoints * 100) / 100,
            avgRank: Math.round(avgRank * 100) / 100,
            trend,
            trendScore: Math.round(trendScore * 100) / 100,
            totalMatches,
            winRate: Math.round(winRate * 100) / 100
        };
    }

    /**
     * 计算整体趋势
     */
    private calculateOverallTrend(deptTrends: DeptTrend[]): 'improving' | 'declining' | 'stable' {
        if (deptTrends.length === 0) return 'stable';

        const avgTrendScore = deptTrends.reduce((sum, t) => sum + t.trendScore, 0) / deptTrends.length;

        if (avgTrendScore > 55) return 'improving';
        if (avgTrendScore < 45) return 'declining';
        return 'stable';
    }

    /**
     * 计算线性回归
     */
    private calculateLinearRegression(
        points: { x: number; y: number }[]
    ): { slope: number; intercept: number; rSquared: number } {
        if (points.length < 2) {
            return { slope: 0, intercept: 0, rSquared: 0 };
        }

        const n = points.length;
        const sumX = points.reduce((sum, p) => sum + p.x, 0);
        const sumY = points.reduce((sum, p) => sum + p.y, 0);
        const sumXY = points.reduce((sum, p) => sum + p.x * p.y, 0);
        const sumX2 = points.reduce((sum, p) => sum + p.x * p.x, 0);
        const sumY2 = points.reduce((sum, p) => sum + p.y * p.y, 0);

        const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
        const intercept = (sumY - slope * sumX) / n;

        // Calculate R-squared
        const meanY = sumY / n;
        const ssTotal = points.reduce((sum, p) => sum + Math.pow(p.y - meanY, 2), 0);
        const ssResidual = points.reduce((sum, p) => {
            const predicted = slope * p.x + intercept;
            return sum + Math.pow(p.y - predicted, 2);
        }, 0);

        const rSquared = ssTotal > 0 ? 1 - ssResidual / ssTotal : 0;

        return {
            slope: Math.round(slope * 1000) / 1000,
            intercept: Math.round(intercept * 1000) / 1000,
            rSquared: Math.round(rSquared * 1000) / 1000
        };
    }

    /**
     * 计算方差
     */
    private calculateVariance(values: number[]): number {
        if (values.length === 0) return 0;
        const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
        return values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
    }

    /**
     * 生成 ASCII 对比报告
     */
    generateAsciiReport(result: SeasonComparisonResult): string {
        let report = '='.repeat(70) + '\n';
        report += '赛季历史对比报告\n';
        report += '='.repeat(70) + '\n';
        report += `对比赛季数: ${result.totalSeasonsCompared}\n`;
        report += `整体趋势: ${this.translateTrend(result.overallTrend)}\n\n`;

        // Season summaries
        report += '-'.repeat(70) + '\n';
        report += '各赛季概况\n';
        report += '-'.repeat(70) + '\n';

        for (const entry of result.seasons) {
            const endDate = entry.season.endDate || '进行中';
            report += `\n赛季: ${entry.season.name} (${endDate})\n`;
            report += `状态: ${entry.season.status}\n`;
            report += `参与科室数: ${entry.stats.totalDepartments}\n`;
            report += `场均积分: ${entry.avgPoints.toFixed(1)}\n`;
            report += `场均排名: ${entry.avgRank.toFixed(1)}\n`;
        }

        // Department trends
        if (result.deptTrends.length > 0) {
            report += '\n' + '-'.repeat(70) + '\n';
            report += '科室趋势分析\n';
            report += '-'.repeat(70) + '\n';
            report += '科室名称          \t趋势      \t评分\t场均积分\t胜率\n';
            report += '-'.repeat(70) + '\n';

            // Sort by trend score descending
            const sortedTrends = [...result.deptTrends].sort((a, b) => b.trendScore - a.trendScore);

            for (const trend of sortedTrends) {
                const trendIcon = this.getTrendIcon(trend.trend);
                const trendText = this.translateTrend(trend.trend);
                report += `${trend.deptName.padEnd(18)}\t${trendIcon} ${trendText.padEnd(8)}\t`;
                report += `${trend.trendScore.toFixed(0).padStart(4)}\t`;
                report += `${trend.avgPoints.toFixed(1).padStart(8)}\t`;
                report += `${trend.winRate.toFixed(1)}%\n`;
            }
        }

        // Highlights
        if (result.mostImprovedDept || result.mostDeclinedDept) {
            report += '\n' + '-'.repeat(70) + '\n';
            report += '亮点分析\n';
            report += '-'.repeat(70) + '\n';

            if (result.mostImprovedDept) {
                const trend = result.deptTrends.find(t => t.deptId === result.mostImprovedDept);
                if (trend) {
                    report += `进步最大: ${trend.deptName} (评分: ${trend.trendScore.toFixed(0)})\n`;
                }
            }

            if (result.mostDeclinedDept) {
                const trend = result.deptTrends.find(t => t.deptId === result.mostDeclinedDept);
                if (trend) {
                    report += `下滑最大: ${trend.deptName} (评分: ${trend.trendScore.toFixed(0)})\n`;
                }
            }
        }

        report += '\n' + '='.repeat(70) + '\n';

        return report;
    }

    /**
     * 生成 ASCII 趋势线
     */
    generateAsciiTrendLine(line: TrendLine, width: number = 60): string {
        const metricLabel = this.translateMetric(line.metric);
        let chart = `${line.deptName} - ${metricLabel}\n`;
        chart += '-'.repeat(width) + '\n';

        if (line.points.length < 2) {
            return chart + '数据点不足，无法生成趋势线\n';
        }

        // Normalize values to chart height
        const values = line.points.map(p => p.value);
        const minVal = Math.min(...values);
        const maxVal = Math.max(...values);
        const range = maxVal - minVal || 1;
        const chartHeight = 8;
        const normalized = values.map(v => Math.round(((v - minVal) / range) * chartHeight));

        // Draw chart from top to bottom
        for (let row = chartHeight; row >= 0; row--) {
            let rowStr = '';
            for (let i = 0; i < line.points.length && i < width; i++) {
                const normalizedVal = normalized[i];
                if (normalizedVal === row) {
                    rowStr += '*';
                } else if (row === 0) {
                    rowStr += '-';
                } else {
                    rowStr += ' ';
                }
            }
            // Add Y-axis label
            const yVal = minVal + (row / chartHeight) * range;
            chart += `${yVal.toFixed(1).padStart(6)} |${rowStr}\n`;
        }

        // Add X-axis labels
        chart += '       +' + '-'.repeat(Math.min(line.points.length, width)) + '\n';
        const labelStep = Math.ceil(line.points.length / Math.min(line.points.length, width));
        let xLabels = '';
        for (let i = 0; i < line.points.length && i < width; i += labelStep) {
            const label = line.points[i].label.substring(0, 4);
            xLabels += label.padStart(label.length > 4 ? label.length : 4);
        }
        chart += '            ' + xLabels.substring(0, width) + '\n';

        // Add trend info
        chart += `\n趋势斜率: ${line.slope > 0 ? '+' : ''}${line.slope.toFixed(3)}\n`;
        chart += `相关系数: ${line.rSquared.toFixed(3)}\n`;

        return chart;
    }

    /**
     * 导出为 JSON
     */
    exportToJson(result: SeasonComparisonResult): string {
        return JSON.stringify(result, null, 2);
    }

    /**
     * 导出趋势线为 JSON
     */
    exportTrendLineToJson(line: TrendLine): string {
        return JSON.stringify(line, null, 2);
    }

    /**
     * 翻译趋势类型
     */
    private translateTrend(trend: 'improving' | 'declining' | 'stable' | 'volatile'): string {
        switch (trend) {
            case 'improving': return '上升';
            case 'declining': return '下降';
            case 'stable': return '稳定';
            case 'volatile': return '波动';
        }
    }

    /**
     * 翻译指标名称
     */
    private translateMetric(metric: 'points' | 'rank' | 'goalsFor' | 'goalDiff' | 'winRate'): string {
        switch (metric) {
            case 'points': return '积分';
            case 'rank': return '排名';
            case 'goalsFor': return '完成数';
            case 'goalDiff': return '净胜分';
            case 'winRate': return '胜率';
        }
    }

    /**
     * 获取趋势图标
     */
    private getTrendIcon(trend: 'improving' | 'declining' | 'stable' | 'volatile'): string {
        switch (trend) {
            case 'improving': return '↑';
            case 'declining': return '↓';
            case 'stable': return '→';
            case 'volatile': return '~';
        }
    }
}

/**
 * 创建历史分析器
 */
export function createHistoryAnalyzer(departments: Department[]): HistoryAnalyzer {
    return new HistoryAnalyzer(departments);
}

/**
 * 快速对比最近N个赛季
 */
export function quickCompare(
    departments: Department[],
    limit: number = 5
): SeasonComparisonResult {
    const analyzer = new HistoryAnalyzer(departments);
    return analyzer.compareSeasons({ limit });
}

/**
 * 获取科室趋势
 */
export function getDeptTrend(
    departments: Department[],
    deptId: string
): DeptTrend | null {
    const analyzer = new HistoryAnalyzer(departments);
    return analyzer.getDeptTrend(deptId);
}

/**
 * 生成趋势线
 */
export function generateTrendLine(
    departments: Department[],
    deptId: string,
    metric: 'points' | 'rank' | 'goalsFor' | 'goalDiff' | 'winRate'
): TrendLine | null {
    const analyzer = new HistoryAnalyzer(departments);
    return analyzer.generateTrendLine(deptId, metric);
}
