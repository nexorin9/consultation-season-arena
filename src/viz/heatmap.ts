/**
 * 热力图可视化模块
 * 展示科室会诊效率矩阵
 */

import type { HeatmapPoint } from '../types/index.js';

/**
 * 热力图配置
 */
export interface HeatmapConfig {
  width: number;           // ASCII 宽度
  height: number;          // ASCII 高度
  colorScheme: 'default' | 'green' | 'blue' | 'red';
  showValues: boolean;     // 显示数值
  normalize: boolean;       // 归一化显示
}

/**
 * 默认热力图配置
 */
export const DEFAULT_HEATMAP_CONFIG: HeatmapConfig = {
  width: 80,
  height: 40,
  colorScheme: 'default',
  showValues: true,
  normalize: true
};

/**
 * 热力图数据矩阵
 */
interface HeatmapMatrix {
  rows: string[];          // 行标签（源科室）
  cols: string[];          // 列标签（目标科室）
  values: number[][];      // 数值矩阵
  counts: number[][];      // 样本数矩阵
}

/**
 * ASCII 颜色代码
 */
const Colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  brightRed: '\x1b[91m',
  brightGreen: '\x1b[92m',
  brightYellow: '\x1b[93m',
  brightBlue: '\x1b[94m',
  brightMagenta: '\x1b[95m',
  brightCyan: '\x1b[96m'
};

/**
 * 热力图生成器类
 */
export class HeatmapGenerator {
  private config: HeatmapConfig;
  private points: HeatmapPoint[];
  private matrix: HeatmapMatrix;

  constructor(points: HeatmapPoint[], config: Partial<HeatmapConfig> = {}) {
    this.points = points;
    this.config = { ...DEFAULT_HEATMAP_CONFIG, ...config };
    this.matrix = this.buildMatrix();
  }

  /**
   * 构建数据矩阵
   */
  private buildMatrix(): HeatmapMatrix {
    const rowSet = new Set<string>();
    const colSet = new Set<string>();
    const valueMap = new Map<string, { sum: number; count: number }>();

    // 收集所有行列标签
    for (const point of this.points) {
      rowSet.add(point.x);
      colSet.add(point.y);
      const key = `${point.x}|${point.y}`;
      const existing = valueMap.get(key) || { sum: 0, count: 0 };
      existing.sum += point.value;
      existing.count += point.count;
      valueMap.set(key, existing);
    }

    const rows = Array.from(rowSet).sort();
    const cols = Array.from(colSet).sort();

    // 构建数值矩阵
    const values: number[][] = [];
    const counts: number[][] = [];

    for (const row of rows) {
      const rowValues: number[] = [];
      const rowCounts: number[] = [];
      for (const col of cols) {
        const key = `${row}|${col}`;
        const data = valueMap.get(key);
        rowValues.push(data ? data.sum / data.count : 0);
        rowCounts.push(data ? data.count : 0);
      }
      values.push(rowValues);
      counts.push(rowCounts);
    }

    return { rows, cols, values, counts };
  }

  /**
   * 生成 ASCII 热力图
   */
  generateAscii(): string {
    const lines: string[] = [];

    // 找出最大最小值用于归一化
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (const row of this.matrix.values) {
      for (const val of row) {
        if (val > 0) {
          minVal = Math.min(minVal, val);
          maxVal = Math.max(maxVal, val);
        }
      }
    }

    if (!isFinite(minVal) || !isFinite(maxVal)) {
      return '没有数据可显示';
    }

    // 表头
    const colWidth = 12;
    const header = ' '.repeat(colWidth) + '|' + this.matrix.cols.map(c => this.centerStr(c.substring(0, 8), colWidth)).join('|');
    lines.push(header);
    lines.push('='.repeat(header.length));

    // 数据行
    for (let i = 0; i < this.matrix.rows.length; i++) {
      const row = this.matrix.rows[i];
      let line = this.rightAlign(row.substring(0, colWidth - 1), colWidth) + '|';

      for (let j = 0; j < this.matrix.cols.length; j++) {
        const value = this.matrix.values[i][j];
        const count = this.matrix.counts[i][j];

        const normalized = this.config.normalize && maxVal > minVal
          ? (value - minVal) / (maxVal - minVal)
          : value > 0 ? 1 : 0;

        const cell = this.getColorCell(normalized, value, count, false);
        line += cell + '|';
      }

      lines.push(line);
    }

    // 图例
    lines.push('='.repeat(header.length));
    lines.push('颜色图例: ');
    lines.push(`  低效率 (红色)  →  高效率 (绿色)`);
    lines.push(`  数值范围: ${minVal.toFixed(1)} - ${maxVal.toFixed(1)}`);

    return lines.join('\n');
  }

  /**
   * 生成带颜色的单元格
   */
  private getColorCell(normalized: number, value: number, count: number, useColor: boolean): string {
    const displayValue = value.toFixed(1);
    const cellStr = count > 0 ? displayValue.padStart(8) : '     -  ';

    if (!useColor || !this.config.showValues) {
      const bgCode = Math.floor(normalized * 5) + 1;
      return '\x1b[' + (40 + bgCode % 8) + 'm' + cellStr + Colors.reset;
    }

    // 根据值选择颜色
    let color = Colors.white;
    if (normalized > 0.8) {
      color = Colors.brightGreen;
    } else if (normalized > 0.6) {
      color = Colors.green;
    } else if (normalized > 0.4) {
      color = Colors.yellow;
    } else if (normalized > 0.2) {
      color = Colors.red;
    } else {
      color = Colors.brightRed;
    }

    return color + cellStr + Colors.reset;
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
   * 右对齐
   */
  private rightAlign(str: string, width: number): string {
    const pad = Math.max(0, width - str.length);
    return ' '.repeat(pad) + str;
  }

  /**
   * 生成 HTML 热力图
   */
  generateHTML(): string {
    // 找出最大最小值
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (const row of this.matrix.values) {
      for (const val of row) {
        if (val > 0) {
          minVal = Math.min(minVal, val);
          maxVal = Math.max(maxVal, val);
        }
      }
    }

    let html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>科室会诊效率热力图</title>
  <style>
    body {
      font-family: 'Microsoft YaHei', Arial, sans-serif;
      margin: 20px;
      background: #f5f5f5;
    }
    .heatmap-container {
      background: white;
      border-radius: 8px;
      padding: 20px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
      max-width: 100%;
      overflow-x: auto;
    }
    h2 {
      color: #333;
      margin-bottom: 20px;
    }
    table {
      border-collapse: collapse;
      margin: 0 auto;
    }
    th, td {
      padding: 8px 12px;
      text-align: center;
      min-width: 80px;
      border: 1px solid #ddd;
    }
    th {
      background: #f8f9fa;
      font-weight: bold;
      color: #333;
    }
    .row-label {
      background: #f8f9fa;
      font-weight: bold;
      text-align: right !important;
    }
    .cell {
      transition: all 0.2s;
      cursor: pointer;
    }
    .cell:hover {
      transform: scale(1.05);
      box-shadow: 0 2px 8px rgba(0,0,0,0.2);
      z-index: 10;
    }
    .legend {
      display: flex;
      justify-content: center;
      gap: 20px;
      margin-top: 20px;
      padding-top: 15px;
      border-top: 1px solid #eee;
    }
    .legend-gradient {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .gradient-bar {
      width: 200px;
      height: 20px;
      background: linear-gradient(to right, #e74c3c, #f39c12, #f1c40f, #2ecc71);
      border-radius: 4px;
    }
    .gradient-labels {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      color: #666;
    }
    .stats {
      margin-top: 20px;
      padding: 15px;
      background: #f8f9fa;
      border-radius: 6px;
    }
  </style>
</head>
<body>
  <div class="heatmap-container">
    <h2>科室会诊效率热力图</h2>
    <table>
      <thead>
        <tr>
          <th></th>
          ${this.matrix.cols.map(c => `<th>${this.escapeHtml(c)}</th>`).join('')}
        </tr>
      </thead>
      <tbody>
        ${this.matrix.rows.map((row, i) => `
        <tr>
          <td class="row-label">${this.escapeHtml(row)}</td>
          ${this.matrix.cols.map((col, j) => {
            const value = this.matrix.values[i][j];
            const count = this.matrix.counts[i][j];
            const normalized = this.config.normalize && maxVal > minVal && maxVal > minVal
              ? (value - minVal) / (maxVal - minVal)
              : value > 0 ? 1 : 0;
            const bgColor = this.getHeatmapColor(normalized);
            return `<td class="cell" style="background: ${bgColor}; color: ${normalized > 0.5 ? 'white' : '#333'};">
              ${count > 0 ? value.toFixed(1) : '-'}
              <br><small style="opacity:0.7">n=${count}</small>
            </td>`;
          }).join('')}
        </tr>`).join('')}
      </tbody>
    </table>
    <div class="legend">
      <div class="legend-gradient">
        <span>低效率</span>
        <div class="gradient-bar"></div>
        <span>高效率</span>
      </div>
    </div>
    <div class="stats">
      <strong>说明：</strong>数值表示平均等待时间（分钟），颜色越深（红色）表示效率越低，颜色越浅（绿色）表示效率越高。
    </div>
  </div>
</body>
</html>`;

    return html;
  }

  /**
   * 获取热力图颜色
   */
  private getHeatmapColor(normalized: number): string {
    // 红 -> 黄 -> 绿 渐变
    if (normalized < 0.25) {
      return `rgb(231, 76, 60)`;       // 红色
    } else if (normalized < 0.5) {
      return `rgb(243, 156, 18)`;      // 橙色
    } else if (normalized < 0.75) {
      return `rgb(241, 196, 15)`;      // 黄色
    } else {
      return `rgb(46, 204, 113)`;      // 绿色
    }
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
 * 从仿真结果创建热力图数据
 */
export function createHeatmapPointsFromSimulation(
  requests: any[],
  responses: any[],
  departments: any[]
): HeatmapPoint[] {
  const pointMap = new Map<string, { sum: number; count: number }>();

  for (const request of requests) {
    const response = responses.find((r: any) => r.requestId === request.id);
    if (!response || response.waitingTime === null) continue;

    const srcDept = departments.find((d: any) => d.id === request.requestingDeptId);
    const tgtDept = departments.find((d: any) => d.id === request.targetDeptId);

    if (!srcDept || !tgtDept) continue;

    const key = `${srcDept.name}|${tgtDept.name}`;
    const existing = pointMap.get(key) || { sum: 0, count: 0 };
    existing.sum += response.waitingTime;
    existing.count += 1;
    pointMap.set(key, existing);
  }

  const points: HeatmapPoint[] = [];
  for (const [key, data] of pointMap) {
    const [x, y] = key.split('|');
    points.push({
      x,
      y,
      value: data.sum / data.count,
      count: data.count
    });
  }

  return points;
}

/**
 * 创建热力图生成器
 */
export function createHeatmapGenerator(
  points: HeatmapPoint[],
  config?: Partial<HeatmapConfig>
): HeatmapGenerator {
  return new HeatmapGenerator(points, config);
}

export default {
  HeatmapGenerator,
  createHeatmapGenerator,
  createHeatmapPointsFromSimulation,
  DEFAULT_HEATMAP_CONFIG
};