/**
 * 甘特图可视化模块
 * 展示会诊等待时间分布
 */

import type { GanttItem, RequestStatus, Urgency } from '../types/index.js';

/**
 * 甘特图配置
 */
export interface GanttConfig {
  width: number;           // ASCII 宽度
  height: number;          // ASCII 高度
  showUrgency: boolean;    // 显示紧急程度
  showLabels: boolean;     // 显示标签
  timeUnit: number;        // 时间单位（分钟）
  maxTime: number;         // 最大时间
  colorize: boolean;       // 使用颜色
}

/**
 * 默认甘特图配置
 */
export const DEFAULT_GANTT_CONFIG: GanttConfig = {
  width: 120,
  height: 40,
  showUrgency: true,
  showLabels: true,
  timeUnit: 60,           // 1小时为单位
  maxTime: 1440,         // 24小时
  colorize: true
};

/**
 * 甘特图行
 */
interface GanttRow {
  label: string;
  items: GanttBar[];
  departmentId: string;
}

/**
 * 甘特图条
 */
interface GanttBar {
  requestId: string;
  start: number;
  duration: number;
  status: RequestStatus;
  urgency: Urgency;
  deptName: string;
}

/**
 * 甘特图生成器类
 */
export class GanttChartGenerator {
  private config: GanttConfig;
  private items: GanttItem[];

  constructor(items: GanttItem[], config: Partial<GanttConfig> = {}) {
    this.items = items;
    this.config = { ...DEFAULT_GANTT_CONFIG, ...config };
  }

  /**
   * 生成 ASCII 甘特图
   */
  generateAscii(): string {
    if (this.items.length === 0) {
      return '没有数据可显示';
    }

    // 按科室分组
    const rows = this.groupByDepartment();

    // 构建甘特图
    const lines: string[] = [];

    // 时间轴头部
    lines.push(this.generateTimeHeader());

    // 分隔线
    lines.push('+' + '-'.repeat(this.config.width - 2) + '+');

    // 数据行
    for (const row of rows) {
      lines.push(this.generateRow(row));
      lines.push('+' + '-'.repeat(this.config.width - 2) + '+');
    }

    // 时间轴底部
    lines.push(this.generateTimeFooter());

    return lines.join('\n');
  }

  /**
   * 生成分组行
   */
  private groupByDepartment(): GanttRow[] {
    const groups = new Map<string, GanttRow>();

    for (const item of this.items) {
      if (!groups.has(item.deptId)) {
        groups.set(item.deptId, {
          label: item.deptName,
          departmentId: item.deptId,
          items: []
        });
      }
      groups.get(item.deptId)!.items.push({
        requestId: item.requestId,
        start: item.startTime,
        duration: item.duration,
        status: item.status,
        urgency: item.urgency,
        deptName: item.deptName
      });
    }

    return Array.from(groups.values());
  }

  /**
   * 生成时间轴头部
   */
  private generateTimeHeader(): string {
    const timeUnit = this.config.timeUnit;
    const width = this.config.width - 2;
    const numTicks = Math.floor(width / 10);
    const step = Math.max(1, Math.floor(this.config.maxTime / numTicks));

    let header = '|';
    for (let t = 0; t <= this.config.maxTime; t += step) {
      const label = this.formatTime(t);
      const padding = Math.max(0, 8 - label.length);
      header += ' '.repeat(padding / 2) + label + ' '.repeat(Math.ceil(padding / 2));
    }
    header += '|';
    return header;
  }

  /**
   * 生成时间轴底部
   */
  private generateTimeFooter(): string {
    return '时间单位：分钟 | 总时长：' + this.config.maxTime + ' 分钟';
  }

  /**
   * 格式化时间
   */
  private formatTime(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours > 0) {
      return `${hours}h${mins > 0 ? mins + 'm' : ''}`;
    }
    return `${mins}m`;
  }

  /**
   * 生成单行
   */
  private generateRow(row: GanttRow): string {
    // 标签部分
    let label = row.label.substring(0, 15);
    label = label.padEnd(15, ' ');
    let line = '|' + label + '|';

    // 甘特条部分
    const barWidth = this.config.width - 18; // 减去标签和边框
    const timeScale = barWidth / this.config.maxTime;

    // 创建时间条
    const timeBars: string[] = new Array(barWidth).fill(' ');

    // 绘制等待时间（浅色）
    for (const item of row.items) {
      const startPos = Math.floor(item.start * timeScale);
      const endPos = Math.min(barWidth, startPos + Math.ceil(item.duration * timeScale));

      // 根据紧急程度设置不同字符
      const urgencyChar = this.getUrgencyChar(item.urgency);
      const statusChar = this.getStatusChar(item.status);

      // 填充条形
      for (let i = startPos; i < endPos && i < barWidth; i++) {
        if (i === startPos) {
          timeBars[i] = '[';
        } else if (i === endPos - 1) {
          timeBars[i] = ']';
        } else {
          timeBars[i] = urgencyChar;
        }
      }
    }

    line += timeBars.join('') + '|';
    return line;
  }

  /**
   * 获取紧急程度字符
   */
  private getUrgencyChar(urgency: Urgency): string {
    switch (urgency) {
      case 'emergent': return '!';
      case 'urgent': return '~';
      case 'normal': return '-';
      default: return '-';
    }
  }

  /**
   * 获取状态字符
   */
  private getStatusChar(status: RequestStatus): string {
    switch (status) {
      case 'completed': return '=';
      case 'in_progress': return '>';
      case 'pending': return '-';
      case 'timeout': return 'X';
      case 'cancelled': return '~';
      default: return '-';
    }
  }

  /**
   * 生成 HTML 甘特图
   */
  generateHTML(): string {
    // 按科室分组
    const rows = this.groupByDepartment();

    let html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>会诊等待时间甘特图</title>
  <style>
    body {
      font-family: 'Microsoft YaHei', Arial, sans-serif;
      margin: 20px;
      background: #f5f5f5;
    }
    .gantt-container {
      background: white;
      border-radius: 8px;
      padding: 20px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    }
    h2 {
      color: #333;
      margin-bottom: 20px;
    }
    .time-header {
      display: flex;
      margin-left: 120px;
      border-bottom: 2px solid #ddd;
      padding-bottom: 10px;
      margin-bottom: 10px;
    }
    .time-tick {
      flex: 1;
      text-align: center;
      font-size: 12px;
      color: #666;
    }
    .gantt-row {
      display: flex;
      align-items: center;
      margin-bottom: 8px;
      min-height: 40px;
    }
    .dept-label {
      width: 120px;
      font-weight: bold;
      color: #333;
      padding-right: 10px;
      text-align: right;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .gantt-bar-container {
      flex: 1;
      height: 30px;
      background: #eee;
      border-radius: 4px;
      position: relative;
      overflow: hidden;
    }
    .gantt-bar {
      position: absolute;
      height: 100%;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-size: 11px;
      font-weight: bold;
      transition: all 0.3s;
    }
    .gantt-bar:hover {
      transform: scaleY(1.1);
      z-index: 10;
    }
    .bar-emergent {
      background: linear-gradient(90deg, #e74c3c, #c0392b);
    }
    .bar-urgent {
      background: linear-gradient(90deg, #f39c12, #e67e22);
    }
    .bar-normal {
      background: linear-gradient(90deg, #3498db, #2980b9);
    }
    .bar-completed {
      background: linear-gradient(90deg, #27ae60, #2ecc71);
    }
    .bar-timeout {
      background: linear-gradient(90deg, #7f8c8d, #95a5a6);
    }
    .bar-pending {
      background: linear-gradient(90deg, #9b59b6, #8e44ad);
    }
    .legend {
      display: flex;
      gap: 20px;
      margin-top: 20px;
      padding-top: 15px;
      border-top: 1px solid #eee;
    }
    .legend-item {
      display: flex;
      align-items: center;
      gap: 5px;
      font-size: 12px;
    }
    .legend-color {
      width: 20px;
      height: 15px;
      border-radius: 3px;
    }
    .stats {
      margin-top: 20px;
      padding: 15px;
      background: #f8f9fa;
      border-radius: 6px;
    }
    .stats-row {
      display: flex;
      justify-content: space-around;
    }
    .stat-item {
      text-align: center;
    }
    .stat-value {
      font-size: 24px;
      font-weight: bold;
      color: #3498db;
    }
    .stat-label {
      font-size: 12px;
      color: #666;
    }
  </style>
</head>
<body>
  <div class="gantt-container">
    <h2>会诊等待时间甘特图</h2>
    <div class="time-header">
      ${this.generateTimeHeaderHTML()}
    </div>
    <div class="gantt-chart">
      ${rows.map(row => this.generateRowHTML(row)).join('\n')}
    </div>
    <div class="legend">
      <div class="legend-item"><div class="legend-color bar-emergent"></div>紧急</div>
      <div class="legend-item"><div class="legend-color bar-urgent"></div>较急</div>
      <div class="legend-item"><div class="legend-color bar-normal"></div>普通</div>
      <div class="legend-item"><div class="legend-color bar-completed"></div>已完成</div>
      <div class="legend-item"><div class="legend-color bar-timeout"></div>超时</div>
    </div>
    <div class="stats">
      <div class="stats-row">
        <div class="stat-item">
          <div class="stat-value">${this.items.length}</div>
          <div class="stat-label">总会诊数</div>
        </div>
        <div class="stat-item">
          <div class="stat-value">${this.items.filter(i => i.status === 'completed').length}</div>
          <div class="stat-label">已完成</div>
        </div>
        <div class="stat-item">
          <div class="stat-value">${this.items.filter(i => i.status === 'timeout').length}</div>
          <div class="stat-label">超时数</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

    return html;
  }

  /**
   * 生成时间头部 HTML
   */
  private generateTimeHeaderHTML(): string {
    const numTicks = 12;
    const step = Math.floor(this.config.maxTime / numTicks);

    let html = '';
    for (let t = 0; t <= this.config.maxTime; t += step) {
      const label = this.formatTimeHTML(t);
      html += `<div class="time-tick">${label}</div>`;
    }
    return html;
  }

  /**
   * 格式化时间 HTML
   */
  private formatTimeHTML(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours > 0) {
      return `${hours}h${mins > 0 ? ' ' + mins + 'm' : ''}`;
    }
    return `${mins}m`;
  }

  /**
   * 生成行 HTML
   */
  private generateRowHTML(row: GanttRow): string {
    const timeScale = 100 / this.config.maxTime;

    const barsHtml = row.items.map(item => {
      const left = Math.max(0, item.start * timeScale);
      const width = Math.min(100 - left, item.duration * timeScale);
      const urgencyClass = `bar-${item.urgency}`;
      const statusClass = item.status === 'completed' ? 'bar-completed' : urgencyClass;

      return `<div class="gantt-bar ${statusClass}" style="left: ${left}%; width: ${width}%;" title="${item.deptName} - ${item.requestId}">
        ${width > 10 ? item.requestId.substring(0, 6) : ''}
      </div>`;
    }).join('');

    return `<div class="gantt-row">
      <div class="dept-label" title="${row.label}">${row.label}</div>
      <div class="gantt-bar-container">${barsHtml}</div>
    </div>`;
  }

  /**
   * 生成 SVG 甘特图
   */
  generateSVG(width: number = 800, height: number = 400): string {
    const rows = this.groupByDepartment();
    const rowHeight = Math.min(30, (height - 60) / Math.max(rows.length, 1));
    const labelWidth = 100;
    const chartWidth = width - labelWidth - 20;
    const timeScale = chartWidth / this.config.maxTime;

    let svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <style>
    .label { font-family: Microsoft YaHei, Arial; font-size: 12px; fill: #333; }
    .title { font-family: Microsoft YaHei, Arial; font-size: 16px; fill: #333; font-weight: bold; }
    .bar-emergent { fill: #e74c3c; }
    .bar-urgent { fill: #f39c12; }
    .bar-normal { fill: #3498db; }
    .grid-line { stroke: #ddd; stroke-width: 1; }
    .axis-label { font-family: Arial; font-size: 10px; fill: #666; }
  </style>
  <rect width="100%" height="100%" fill="#f5f5f5"/>
  <text x="${labelWidth}" y="25" class="title">会诊等待时间甘特图</text>`;

    // 时间轴
    const numTicks = 8;
    const step = Math.floor(this.config.maxTime / numTicks);
    for (let t = 0; t <= this.config.maxTime; t += step) {
      const x = labelWidth + t * timeScale;
      svg += `<line x1="${x}" y1="40" x2="${x}" y2="${height - 10}" class="grid-line"/>`;
      svg += `<text x="${x}" y="${height - 15}" class="axis-label">${this.formatTime(t)}</text>`;
    }

    // 数据行
    rows.forEach((row, index) => {
      const y = 50 + index * rowHeight;

      // 标签
      svg += `<text x="${labelWidth - 5}" y="${y + rowHeight / 2 + 4}" class="label" text-anchor="end">${this.escapeXml(row.label)}</text>`;

      // 甘特条
      for (const item of row.items) {
        const x = labelWidth + item.start * timeScale;
        const barWidth = Math.max(2, item.duration * timeScale);
        const barClass = `bar-${item.urgency}`;

        svg += `<rect x="${x}" y="${y}" width="${barWidth}" height="${rowHeight - 4}" rx="3" class="${barClass}">
          <title>${this.escapeXml(item.deptName)}: ${item.requestId} (${this.formatTime(item.start)} - ${this.formatTime(item.start + item.duration)})</title>
        </rect>`;
      }
    });

    svg += '</svg>';
    return svg;
  }

  /**
   * XML 转义
   */
  private escapeXml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  /**
   * 导出为文件
   */
  exportToFile(filename: string, format: 'ascii' | 'html' | 'svg'): string {
    let content: string;
    let extension: string;

    switch (format) {
      case 'ascii':
        content = this.generateAscii();
        extension = 'txt';
        break;
      case 'html':
        content = this.generateHTML();
        extension = 'html';
        break;
      case 'svg':
        content = this.generateSVG();
        extension = 'svg';
        break;
      default:
        throw new Error(`不支持的格式: ${format}`);
    }

    return content;
  }
}

/**
 * 从仿真结果创建甘特图数据
 */
export function createGanttItemsFromSimulation(
  requests: any[],
  responses: any[],
  departments: any[],
  maxTime: number = 1440
): GanttItem[] {
  const items: GanttItem[] = [];

  for (const request of requests) {
    const response = responses.find((r: any) => r.requestId === request.id);
    const dept = departments.find((d: any) => d.id === request.targetDeptId);

    const startTime = response?.waitingTime || 0;
    const duration = response?.actualDuration || request.estimatedDuration || 60;

    items.push({
      requestId: request.id,
      deptId: request.targetDeptId,
      deptName: dept?.name || request.targetDeptId,
      startTime,
      endTime: startTime + duration,
      duration,
      status: request.status,
      urgency: request.urgency
    });
  }

  return items;
}

/**
 * 创建甘特图生成器
 */
export function createGanttChartGenerator(
  items: GanttItem[],
  config?: Partial<GanttConfig>
): GanttChartGenerator {
  return new GanttChartGenerator(items, config);
}

export default {
  GanttChartGenerator,
  createGanttChartGenerator,
  createGanttItemsFromSimulation,
  DEFAULT_GANTT_CONFIG
};