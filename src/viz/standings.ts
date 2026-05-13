/**
 * 积分榜可视化模块
 * 类似足球积分榜的展示
 */

import chalk from 'chalk';
import type { StandingsEntry, SeasonStanding } from '../types/index.js';

/**
 * 积分榜配置
 */
export interface StandingsConfig {
  showRecentForm: boolean;   // 显示最近表现
  showDetailedStats: boolean; // 显示详细统计
  colorize: boolean;         // 使用颜色
  maxRows: number;           // 最大行数
}

/**
 * 默认积分榜配置
 */
export const DEFAULT_STANDINGS_CONFIG: StandingsConfig = {
  showRecentForm: true,
  showDetailedStats: true,
  colorize: true,
  maxRows: 20
};

/**
 * ASCII 颜色代码
 */
const Colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  brightGreen: '\x1b[92m',
  brightYellow: '\x1b[93m',
  brightCyan: '\x1b[96m',
  bold: '\x1b[1m',
  dim: '\x1b[2m'
};

/**
 * 积分榜生成器类
 */
export class StandingsGenerator {
  private config: StandingsConfig;
  private entries: StandingsEntry[];
  private rawStandings: SeasonStanding[];

  constructor(
    entries: StandingsEntry[],
    rawStandings: SeasonStanding[] = [],
    config: Partial<StandingsConfig> = {}
  ) {
    this.entries = entries;
    this.rawStandings = rawStandings;
    this.config = { ...DEFAULT_STANDINGS_CONFIG, ...config };
  }

  /**
   * 生成 ASCII 积分榜
   */
  generateAscii(): string {
    if (this.entries.length === 0) {
      return '没有数据可显示';
    }

    const lines: string[] = [];
    const useColor = this.config.colorize;

    // 表头
    const header = this.generateHeader();
    lines.push(header);
    lines.push('='.repeat(header.length));

    // 数据行
    for (const entry of this.entries.slice(0, this.config.maxRows)) {
      lines.push(this.generateRow(entry, useColor));
    }

    lines.push('='.repeat(header.length));

    // 图例
    lines.push(this.generateLegend());

    return lines.join('\n');
  }

  /**
   * 生成表头
   */
  private generateHeader(): string {
    const pos = this.centerStr('#', 3);
    const team = this.centerStr('科室', 15);
    const mp = this.centerStr('赛', 3);
    const w = this.centerStr('胜', 3);
    const d = this.centerStr('平', 3);
    const l = this.centerStr('负', 3);
    const gf = this.centerStr('进', 3);
    const ga = this.centerStr('失', 3);
    const gd = this.centerStr('净', 3);
    const pts = this.centerStr('分', 4);

    let header = `${pos} ${team} ${mp} ${w} ${d} ${l} ${gf} ${ga} ${gd} ${pts}`;

    if (this.config.showRecentForm) {
      header += ' ' + this.centerStr('近期', 9);
    }

    return header;
  }

  /**
   * 生成单行数据
   */
  private generateRow(entry: StandingsEntry, useColor: boolean): string {
    const rankStr = entry.rank.toString().padStart(2);
    const teamStr = entry.deptName.substring(0, 13).padEnd(13);
    const mp = entry.wins + entry.draws + entry.losses;
    const w = entry.wins.toString();
    const d = entry.draws.toString();
    const l = entry.losses.toString();
    const gf = entry.goalDiff >= 0 ? '+' + entry.goalDiff : entry.goalDiff.toString();
    const pts = entry.points.toString();

    let row = `${rankStr} ${teamStr} ${mp.toString().padStart(2)} ${w.padStart(2)} ${d.padStart(2)} ${l.padStart(2)} ${gf.padStart(3)} ${pts.padStart(3)}`;

    if (useColor) {
      // 排名颜色：前3名绿色，后3名红色，中间黄色
      if (entry.rank <= 3) {
        row = Colors.brightGreen + row + Colors.reset;
      } else if (entry.rank > this.entries.length - 3 && this.entries.length > 3) {
        row = Colors.red + row + Colors.reset;
      }
    }

    if (this.config.showRecentForm && entry.recentForm.length > 0) {
      const formStr = entry.recentForm.slice(-5).map(f => {
        switch (f) {
          case 'W': return useColor ? Colors.brightGreen + 'W' + Colors.reset : 'W';
          case 'D': return useColor ? Colors.yellow + 'D' + Colors.reset : 'D';
          case 'L': return useColor ? Colors.red + 'L' + Colors.reset : 'L';
          default: return '-';
        }
      }).join('');
      row += ' ' + formStr.padStart(9);
    }

    return row;
  }

  /**
   * 生成图例
   */
  private generateLegend(): string {
    let legend = '图例: ';
    legend += Colors.brightGreen + 'W=胜' + Colors.reset + ' ';
    legend += Colors.yellow + 'D=平' + Colors.reset + ' ';
    legend += Colors.red + 'L=负' + Colors.reset + ' ';
    legend += 'GF=进球(完成) GA=失球(超时/拒绝) GD=净胜分 PTS=积分';
    return legend;
  }

  /**
   * 字符串居中
   */
  private centerStr(str: string, width: number): string {
    const pad = Math.max(0, width - str.length);
    const leftPad = Math.floor(pad / 2);
    const rightPad = Math.ceil(pad / 2);
    return ' '.repeat(leftPad) + str + ' '.repeat(rightPad);
  }

  /**
   * 生成彩色积分榜（使用 chalk）
   */
  generateColorful(): string {
    const lines: string[] = [];

    // 表头
    const header = this.generateHeader();
    lines.push(header);
    lines.push('='.repeat(header.length));

    // 数据行
    for (const entry of this.entries.slice(0, this.config.maxRows)) {
      lines.push(this.generateColorfulRow(entry));
    }

    lines.push('='.repeat(header.length));
    lines.push(this.generateLegend());

    return lines.join('\n');
  }

  /**
   * 生成彩色行（需要 chalk）
   */
  private generateColorfulRow(entry: StandingsEntry): string {

    const rankStr = entry.rank.toString().padStart(2);
    const teamStr = entry.deptName.substring(0, 13).padEnd(13);
    const mp = entry.wins + entry.draws + entry.losses;
    const w = entry.wins.toString();
    const d = entry.draws.toString();
    const l = entry.losses.toString();
    const gf = entry.goalDiff >= 0 ? '+' + entry.goalDiff : entry.goalDiff.toString();
    const pts = entry.points.toString();

    // 排名颜色
    let rankColor = chalk.white;
    if (entry.rank <= 3) {
      rankColor = chalk.green;
    } else if (entry.rank > this.entries.length - 3 && this.entries.length > 3) {
      rankColor = chalk.red;
    }

    let row = rankColor(rankStr) + ' ' + teamStr + ' ' + mp.toString().padStart(2) + ' ' +
              w.padStart(2) + ' ' + d.padStart(2) + ' ' + l.padStart(2) + ' ' +
              gf.padStart(3) + ' ' + pts.padStart(3);

    // 积分颜色
    if (entry.points >= 15) {
      row = row.replace(pts.padStart(3), chalk.green(pts.padStart(3)));
    } else if (entry.points <= 3) {
      row = row.replace(pts.padStart(3), chalk.red(pts.padStart(3)));
    }

    if (this.config.showRecentForm && entry.recentForm.length > 0) {
      const formStr = entry.recentForm.slice(-5).map(f => {
        switch (f) {
          case 'W': return chalk.green('W');
          case 'D': return chalk.yellow('D');
          case 'L': return chalk.red('L');
          default: return '-';
        }
      }).join('');
      row += ' ' + formStr.padStart(9);
    }

    return row;
  }

  /**
   * 生成 HTML 积分榜
   */
  generateHTML(): string {
    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>会诊效率积分榜</title>
  <style>
    body {
      font-family: 'Microsoft YaHei', Arial, sans-serif;
      margin: 20px;
      background: #f5f5f5;
    }
    .standings-container {
      background: white;
      border-radius: 8px;
      padding: 20px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    }
    h2 {
      color: #333;
      margin-bottom: 20px;
      text-align: center;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th, td {
      padding: 12px 8px;
      text-align: center;
      border-bottom: 1px solid #eee;
    }
    th {
      background: #f8f9fa;
      font-weight: bold;
      color: #333;
      position: sticky;
      top: 0;
    }
    .rank-col { width: 50px; }
    .team-col { text-align: left !important; padding-left: 20px; }
    .points-col { font-weight: bold; font-size: 18px; }
    .pos-top { color: #27ae60; }
    .pos-middle { color: #f39c12; }
    .pos-bottom { color: #e74c3c; }
    .form-w { color: #27ae60; font-weight: bold; }
    .form-d { color: #f39c12; font-weight: bold; }
    .form-l { color: #e74c3c; font-weight: bold; }
    .legend {
      display: flex;
      justify-content: center;
      gap: 20px;
      margin-top: 20px;
      padding-top: 15px;
      border-top: 1px solid #eee;
    }
    .legend-item {
      display: flex;
      align-items: center;
      gap: 5px;
      font-size: 14px;
    }
    .stats-summary {
      display: flex;
      justify-content: space-around;
      margin-top: 20px;
      padding: 15px;
      background: #f8f9fa;
      border-radius: 6px;
    }
    .stat-item {
      text-align: center;
    }
    .stat-value {
      font-size: 28px;
      font-weight: bold;
      color: #3498db;
    }
    .stat-label {
      font-size: 12px;
      color: #666;
      margin-top: 5px;
    }
  </style>
</head>
<body>
  <div class="standings-container">
    <h2>会诊效率积分榜</h2>
    <table>
      <thead>
        <tr>
          <th class="rank-col">#</th>
          <th class="team-col">科室</th>
          <th>赛</th>
          <th>胜</th>
          <th>平</th>
          <th>负</th>
          <th>净</th>
          <th class="points-col">分</th>
          ${this.config.showRecentForm ? '<th>近期</th>' : ''}
        </tr>
      </thead>
      <tbody>
        ${this.entries.slice(0, this.config.maxRows).map(entry => {
          const posClass = entry.rank <= 3 ? 'pos-top' : (entry.rank > this.entries.length - 3 && this.entries.length > 3 ? 'pos-bottom' : 'pos-middle');
          const formHtml = this.config.showRecentForm && entry.recentForm.length > 0
            ? `<td>${entry.recentForm.slice(-5).map(f => `<span class="form-${f.toLowerCase()}">${f}</span>`).join(' ')}</td>`
            : '';
          return `<tr>
            <td class="${posClass}">${entry.rank}</td>
            <td class="team-col">${this.escapeHtml(entry.deptName)}</td>
            <td>${entry.wins + entry.draws + entry.losses}</td>
            <td>${entry.wins}</td>
            <td>${entry.draws}</td>
            <td>${entry.losses}</td>
            <td>${entry.goalDiff >= 0 ? '+' : ''}${entry.goalDiff}</td>
            <td class="points-col">${entry.points}</td>
            ${formHtml}
          </tr>`;
        }).join('')}
      </tbody>
    </table>
    <div class="legend">
      <div class="legend-item"><span class="form-w">W</span> 胜</div>
      <div class="legend-item"><span class="form-d">D</span> 平</div>
      <div class="legend-item"><span class="form-l">L</span> 负</div>
    </div>
    <div class="stats-summary">
      <div class="stat-item">
        <div class="stat-value">${this.entries.length}</div>
        <div class="stat-label">参赛科室</div>
      </div>
      <div class="stat-item">
        <div class="stat-value">${this.entries.reduce((sum, e) => sum + e.wins + e.draws + e.losses, 0)}</div>
        <div class="stat-label">总场次</div>
      </div>
      <div class="stat-item">
        <div class="stat-value">${this.entries.reduce((sum, e) => sum + e.points, 0)}</div>
        <div class="stat-label">积分总数</div>
      </div>
    </div>
  </div>
</body>
</html>`;

    return html;
  }

  /**
   * HTML 转义
   */
  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * 导出为文件
   */
  exportToFile(filename: string, format: 'ascii' | 'html'): string {
    let content: string;

    switch (format) {
      case 'ascii':
        content = this.generateAscii();
        break;
      case 'html':
        content = this.generateHTML();
        break;
      default:
        throw new Error(`不支持的格式: ${format}`);
    }

    return content;
  }
}

/**
 * 从赛季数据创建积分榜条目
 */
export function createStandingsEntries(
  standings: SeasonStanding[],
  departments: any[]
): StandingsEntry[] {
  const entries: StandingsEntry[] = [];

  for (const standing of standings) {
    const dept = departments.find((d: any) => d.id === standing.deptId);
    const recentForm: ('W' | 'D' | 'L')[] = [];

    // 简化：从得失球差判断近期表现趋势
    if (standing.goalDiff > 5) {
      recentForm.push('W', 'W', 'W');
    } else if (standing.goalDiff > 0) {
      recentForm.push('W', 'D', 'W');
    } else if (standing.goalDiff < -5) {
      recentForm.push('L', 'L', 'L');
    } else {
      recentForm.push('D', 'D', 'D');
    }

    entries.push({
      rank: standing.rank,
      deptId: standing.deptId,
      deptName: dept?.name || standing.deptId,
      points: standing.points,
      wins: standing.wins,
      draws: standing.draws,
      losses: standing.losses,
      goalDiff: standing.goalDiff,
      recentForm
    });
  }

  // 按积分排序
  entries.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    return b.goalDiff - a.goalDiff;
  });

  // 更新排名
  entries.forEach((entry, index) => {
    entry.rank = index + 1;
  });

  return entries;
}

/**
 * 创建积分榜生成器
 */
export function createStandingsGenerator(
  entries: StandingsEntry[],
  rawStandings?: SeasonStanding[],
  config?: Partial<StandingsConfig>
): StandingsGenerator {
  return new StandingsGenerator(entries, rawStandings, config);
}

export default {
  StandingsGenerator,
  createStandingsGenerator,
  createStandingsEntries,
  DEFAULT_STANDINGS_CONFIG
};