/**
 * HTML 报告生成器 - 生成 HTML 格式的仿真报告
 */

import type {
    SimulationResult,
    SeasonStanding,
    DepartmentStats,
    StrategyComparison,
    ParetoPoint
} from '../types/index.js';

export interface HtmlReporterOptions {
    title?: string;
    includeStyles?: boolean;
    responsive?: boolean;
}

/**
 * 生成完整的 HTML 仿真报告
 */
export function generateHtmlReport(
    result: SimulationResult,
    standings: SeasonStanding[],
    departmentStats: DepartmentStats[],
    options: HtmlReporterOptions = {}
): string {
    const {
        title = '会诊等待博弈推演赛季台 - 仿真报告',
        includeStyles = true,
        responsive = true
    } = options;

    const htmlParts: string[] = [];

    // HTML 头部
    htmlParts.push(`<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="${responsive ? 'width=device-width, initial-scale=1.0' : 'width=device-width'}">
    <title>${escapeHtml(title)}</title>`);

    // 内联样式
    if (includeStyles) {
        htmlParts.push(getDefaultStyles());
    }

    htmlParts.push(`
</head>
<body>
    <div class="container">`);

    // 报告主体
    htmlParts.push(generateHeaderSection(result));
    htmlParts.push(generateOverallStatsSection(result));
    htmlParts.push(generateStrategyComparisonSection(result.strategyComparison));
    htmlParts.push(generateParetoFrontSection(result.paretoFront));
    htmlParts.push(generateDepartmentStatsSection(departmentStats));
    htmlParts.push(generateStandingsSection(standings));

    htmlParts.push(`
    </div>
</body>
</html>`);

    return htmlParts.join('');
}

/**
 * 生成头部区域
 */
function generateHeaderSection(result: SimulationResult): string {
    const date = new Date(result.simulationDate).toLocaleString('zh-CN');

    return `
        <header class="header">
            <h1>会诊等待博弈推演赛季台</h1>
            <h2>仿真报告</h2>
            <div class="header-meta">
                <p><strong>仿真日期:</strong> ${escapeHtml(date)}</p>
                <p><strong>赛季 ID:</strong> ${escapeHtml(result.seasonId)}</p>
            </div>
        </header>`;
}

/**
 * 生成总体统计区域
 */
function generateOverallStatsSection(result: SimulationResult): string {
    const completionRate = result.totalRequests > 0
        ? (result.completedRequests / result.totalRequests) * 100
        : 0;

    return `
        <section class="section">
            <h3>总体统计</h3>
            <div class="stats-grid">
                <div class="stat-card">
                    <div class="stat-value">${result.totalRequests}</div>
                    <div class="stat-label">总请求数</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${result.completedRequests}</div>
                    <div class="stat-label">完成数</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${completionRate.toFixed(1)}%</div>
                    <div class="stat-label">完成率</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${result.avgWaitingTime.toFixed(1)}</div>
                    <div class="stat-label">平均等待时间(分钟)</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${result.avgResponseTime.toFixed(1)}</div>
                    <div class="stat-label">平均响应时间(分钟)</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${(result.timeoutRate * 100).toFixed(1)}%</div>
                    <div class="stat-label">超时率</div>
                </div>
            </div>
        </section>`;
}

/**
 * 生成策略对比区域
 */
function generateStrategyComparisonSection(comparison: StrategyComparison): string {
    const strategies = [
        { key: 'aggressive', label: '激进策略', data: comparison.aggressive },
        { key: 'conservative', label: '保守策略', data: comparison.conservative },
        { key: 'balanced', label: '均衡策略', data: comparison.balanced },
    ];

    const strategyCards = strategies.map(({ key, label, data }) => `
        <div class="strategy-card strategy-${key}">
            <h4>${label}</h4>
            <div class="strategy-metrics">
                <div class="metric">
                    <span class="metric-label">平均等待时间</span>
                    <span class="metric-value">${data.avgWaitingTime.toFixed(1)} 分钟</span>
                </div>
                <div class="metric">
                    <span class="metric-label">完成率</span>
                    <span class="metric-value">${(data.completionRate * 100).toFixed(1)}%</span>
                </div>
                <div class="metric">
                    <span class="metric-label">超时率</span>
                    <span class="metric-value">${(data.timeoutRate * 100).toFixed(1)}%</span>
                </div>
                <div class="metric">
                    <span class="metric-label">平均评分</span>
                    <span class="metric-value">${data.avgScore.toFixed(2)}</span>
                </div>
            </div>
        </div>`).join('');

    return `
        <section class="section">
            <h3>策略对比分析</h3>
            <div class="strategy-grid">
                ${strategyCards}
            </div>
        </section>`;
}

/**
 * 生成 Pareto 前沿区域
 */
function generateParetoFrontSection(paretoFront: ParetoPoint[]): string {
    if (paretoFront.length === 0) {
        return `
        <section class="section">
            <h3>Pareto 前沿 - 等待时间 vs 完成率</h3>
            <p class="empty-message">（无 Pareto 最优解）</p>
        </section>`;
    }

    const tableRows = paretoFront
        .slice(0, 10)
        .map((point, index) => `
            <tr>
                <td>${index + 1}</td>
                <td>${escapeHtml(point.deptId)}</td>
                <td>${translateStrategy(point.strategy)}</td>
                <td>${point.waitingTime.toFixed(1)} 分钟</td>
                <td>${(point.completionRate * 100).toFixed(1)}%</td>
            </tr>`)
        .join('');

    return `
        <section class="section">
            <h3>Pareto 前沿 - 等待时间 vs 完成率</h3>
            <table class="data-table">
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
                    ${tableRows}
                </tbody>
            </table>
        </section>`;
}

/**
 * 生成科室统计区域
 */
function generateDepartmentStatsSection(stats: DepartmentStats[]): string {
    if (stats.length === 0) {
        return `
        <section class="section">
            <h3>科室统计明细</h3>
            <p class="empty-message">（无科室统计数据）</p>
        </section>`;
    }

    const tableRows = stats.map(stat => `
        <tr>
            <td>${escapeHtml(stat.deptId)}</td>
            <td>${stat.totalRequests}</td>
            <td>${stat.completedRequests}</td>
            <td>${(stat.completionRate * 100).toFixed(1)}%</td>
            <td>${stat.avgWaitingTime.toFixed(1)} 分钟</td>
            <td>${stat.avgResponseTime.toFixed(1)} 分钟</td>
            <td>${stat.timeoutCount}</td>
        </tr>`).join('');

    return `
        <section class="section">
            <h3>科室统计明细</h3>
            <table class="data-table">
                <thead>
                    <tr>
                        <th>科室ID</th>
                        <th>总请求</th>
                        <th>完成</th>
                        <th>完成率</th>
                        <th>平均等待</th>
                        <th>平均响应</th>
                        <th>超时</th>
                    </tr>
                </thead>
                <tbody>
                    ${tableRows}
                </tbody>
            </table>
        </section>`;
}

/**
 * 生成积分榜区域
 */
function generateStandingsSection(standings: SeasonStanding[]): string {
    if (standings.length === 0) {
        return `
        <section class="section">
            <h3>赛季积分榜</h3>
            <p class="empty-message">（无积分榜数据）</p>
        </section>`;
    }

    const sortedStandings = [...standings].sort((a, b) => a.rank - b.rank);
    const tableRows = sortedStandings.map(standing => `
        <tr class="${standing.rank <= 3 ? 'top-three' : ''}">
            <td class="rank">${standing.rank}</td>
            <td>${escapeHtml(standing.deptId)}</td>
            <td class="points">${standing.points}</td>
            <td>${standing.wins}</td>
            <td>${standing.draws}</td>
            <td>${standing.losses}</td>
            <td class="${standing.goalDiff >= 0 ? 'positive' : 'negative'}">${standing.goalDiff >= 0 ? '+' : ''}${standing.goalDiff}</td>
        </tr>`).join('');

    return `
        <section class="section">
            <h3>赛季积分榜</h3>
            <table class="data-table standings-table">
                <thead>
                    <tr>
                        <th>排名</th>
                        <th>科室</th>
                        <th>积分</th>
                        <th>胜</th>
                        <th>平</th>
                        <th>负</th>
                        <th>净胜球</th>
                    </tr>
                </thead>
                <tbody>
                    ${tableRows}
                </tbody>
            </table>
        </section>`;
}

/**
 * 获取默认 CSS 样式
 */
function getDefaultStyles(): string {
    return `
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            background-color: #f5f5f5;
        }

        .container {
            max-width: 1200px;
            margin: 0 auto;
            padding: 20px;
        }

        .header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 40px;
            border-radius: 10px;
            margin-bottom: 30px;
            text-align: center;
        }

        .header h1 {
            font-size: 2.5em;
            margin-bottom: 10px;
        }

        .header h2 {
            font-size: 1.5em;
            font-weight: normal;
            opacity: 0.9;
        }

        .header-meta {
            margin-top: 20px;
            font-size: 0.9em;
            opacity: 0.9;
        }

        .header-meta p {
            margin: 5px 0;
        }

        .section {
            background: white;
            border-radius: 10px;
            padding: 30px;
            margin-bottom: 30px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }

        .section h3 {
            font-size: 1.5em;
            margin-bottom: 20px;
            padding-bottom: 10px;
            border-bottom: 2px solid #667eea;
            color: #333;
        }

        .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
            gap: 20px;
        }

        .stat-card {
            background: #f8f9fa;
            padding: 20px;
            border-radius: 8px;
            text-align: center;
            border: 1px solid #e9ecef;
        }

        .stat-value {
            font-size: 2em;
            font-weight: bold;
            color: #667eea;
        }

        .stat-label {
            font-size: 0.9em;
            color: #666;
            margin-top: 5px;
        }

        .strategy-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
            gap: 20px;
        }

        .strategy-card {
            background: #f8f9fa;
            padding: 20px;
            border-radius: 8px;
            border-left: 4px solid #ccc;
        }

        .strategy-card h4 {
            font-size: 1.2em;
            margin-bottom: 15px;
        }

        .strategy-aggressive { border-left-color: #e74c3c; }
        .strategy-conservative { border-left-color: #3498db; }
        .strategy-balanced { border-left-color: #2ecc71; }

        .strategy-metrics {
            display: flex;
            flex-direction: column;
            gap: 10px;
        }

        .metric {
            display: flex;
            justify-content: space-between;
            padding: 8px 0;
            border-bottom: 1px solid #e9ecef;
        }

        .metric:last-child {
            border-bottom: none;
        }

        .metric-label {
            color: #666;
        }

        .metric-value {
            font-weight: bold;
            color: #333;
        }

        .data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
        }

        .data-table th,
        .data-table td {
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid #e9ecef;
        }

        .data-table th {
            background: #f8f9fa;
            font-weight: 600;
            color: #333;
        }

        .data-table tr:hover {
            background: #f8f9fa;
        }

        .data-table .rank {
            font-weight: bold;
            color: #667eea;
        }

        .data-table .points {
            font-weight: bold;
            color: #667eea;
        }

        .data-table .positive {
            color: #2ecc71;
        }

        .data-table .negative {
            color: #e74c3c;
        }

        .data-table .top-three {
            background: linear-gradient(90deg, rgba(102,126,234,0.1) 0%, transparent 100%);
        }

        .standings-table tr.top-three td.rank {
            font-size: 1.2em;
        }

        .empty-message {
            color: #999;
            font-style: italic;
            text-align: center;
            padding: 40px;
        }

        @media (max-width: 768px) {
            .header h1 {
                font-size: 1.8em;
            }

            .stats-grid {
                grid-template-columns: repeat(2, 1fr);
            }

            .strategy-grid {
                grid-template-columns: 1fr;
            }

            .data-table {
                font-size: 0.9em;
            }

            .data-table th,
            .data-table td {
                padding: 8px;
            }
        }
    </style>`;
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
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

/**
 * 翻译策略名称
 */
function translateStrategy(strategy: string): string {
    const map: Record<string, string> = {
        aggressive: '激进策略',
        conservative: '保守策略',
        balanced: '均衡策略',
    };
    return map[strategy] || strategy;
}