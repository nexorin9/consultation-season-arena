/**
 * 进度条工具
 * 提供仿真过程中的实时进度反馈
 */

import chalk from 'chalk';

export interface ProgressBarOptions {
  total: number;
  width?: number;
  showPercentage?: boolean;
  showCount?: boolean;
  format?: 'percentage' | 'fraction' | 'both';
  prefix?: string;
  suffix?: string;
}

export interface ProgressBar {
  start(): void;
  update(current: number): void;
  increment(delta?: number): void;
  stop(): void;
  getProgress(): number;
}

/**
 * 创建进度条实例
 */
export function createProgressBar(options: ProgressBarOptions): ProgressBar {
  return new ProgressBarImpl(options);
}

/**
 * ASCII 进度条实现
 */
class ProgressBarImpl implements ProgressBar {
  private total: number;
  private current: number = 0;
  private width: number;
  private showPercentage: boolean;
  private showCount: boolean;
  private format: 'percentage' | 'fraction' | 'both';
  private prefix: string;
  private suffix: string;
  private startTime: number = 0;
  private lastUpdateTime: number = 0;
  private isActive: boolean = false;

  constructor(options: ProgressBarOptions) {
    this.total = options.total;
    this.width = options.width ?? 40;
    this.showPercentage = options.showPercentage ?? true;
    this.showCount = options.showCount ?? true;
    this.format = options.format ?? 'both';
    this.prefix = options.prefix ?? '';
    this.suffix = options.suffix ?? '';
  }

  start(): void {
    this.current = 0;
    this.startTime = Date.now();
    this.lastUpdateTime = this.startTime;
    this.isActive = true;
    this.render();
  }

  update(current: number): void {
    if (!this.isActive) {
      this.start();
    }
    this.current = Math.min(Math.max(0, current), this.total);
    const now = Date.now();
    // Throttle updates to avoid console flooding (max 10 times per second)
    if (now - this.lastUpdateTime >= 100) {
      this.render();
      this.lastUpdateTime = now;
    }
  }

  increment(delta: number = 1): void {
    this.update(this.current + delta);
  }

  stop(): void {
    this.isActive = false;
    this.current = this.total;
    this.render();
    console.log(''); // newline after progress bar
  }

  getProgress(): number {
    return this.total > 0 ? (this.current / this.total) * 100 : 0;
  }

  private render(): void {
    const percentage = this.getProgress();
    const filled = Math.floor((percentage / 100) * this.width);
    const empty = this.width - filled;

    const filledBar = '█'.repeat(filled);
    const emptyBar = '░'.repeat(empty);

    let info = '';
    if (this.format === 'percentage') {
      info = `${percentage.toFixed(1)}%`;
    } else if (this.format === 'fraction') {
      info = `${this.current}/${this.total}`;
    } else {
      info = `${percentage.toFixed(1)}% (${this.current}/${this.total})`;
    }

    const elapsed = this.startTime > 0 ? ((Date.now() - this.startTime) / 1000).toFixed(1) : '0.0';
    const speed = this.current > 0 && this.startTime > 0
      ? ((this.current / ((Date.now() - this.startTime) / 1000))).toFixed(1)
      : '0';

    const prefixStr = this.prefix ? `${this.prefix} ` : '';
    const suffixStr = this.suffix ? ` ${this.suffix}` : '';

    // \r to overwrite current line
    const line = `\r${prefixStr}[${chalk.cyan(filledBar)}${chalk.gray(emptyBar)}] ${chalk.white(info)} ${chalk.gray(`(${elapsed}s, ${speed}/s)`)}${suffixStr}`;

    // Pad with spaces to ensure full line overwrite
    const padding = ' '.repeat(Math.max(0, 100 - line.length));
    process.stdout.write(line + padding);
  }
}

/**
 * Spinner 显示
 */
export class Spinner {
  private frames: string[] = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  private currentFrame: number = 0;
  private message: string;
  private intervalId: NodeJS.Timeout | null = null;
  private isRunning: boolean = false;

  constructor(message: string = '处理中') {
    this.message = message;
  }

  start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.intervalId = setInterval(() => {
      this.currentFrame = (this.currentFrame + 1) % this.frames.length;
      const frame = this.frames[this.currentFrame];
      process.stdout.write(`\r${chalk.cyan(frame)} ${this.message}... `);
    }, 80);
  }

  setMessage(message: string): void {
    this.message = message;
  }

  stop(text?: string): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
    if (text) {
      process.stdout.write(`\r${chalk.green('✓')} ${text}\n`);
    } else {
      process.stdout.write('\r' + ' '.repeat(50) + '\r');
    }
  }
}

/**
 * 多进度跟踪器
 */
export interface MultiProgressTracker {
  addTask(id: string, name: string, total: number): void;
  updateTask(id: string, current: number): void;
  completeTask(id: string): void;
  render(): void;
}

export function createMultiProgressTracker(): MultiProgressTracker {
  return new MultiProgressTrackerImpl();
}

class MultiProgressTrackerImpl implements MultiProgressTracker {
  private tasks: Map<string, { name: string; total: number; current: number }> = new Map();

  addTask(id: string, name: string, total: number): void {
    this.tasks.set(id, { name, total, current: 0 });
  }

  updateTask(id: string, current: number): void {
    const task = this.tasks.get(id);
    if (task) {
      task.current = Math.min(current, task.total);
      this.render();
    }
  }

  completeTask(id: string): void {
    const task = this.tasks.get(id);
    if (task) {
      task.current = task.total;
      this.render();
    }
  }

  render(): void {
    const lines: string[] = [];
    for (const [id, task] of this.tasks) {
      const percentage = task.total > 0 ? (task.current / task.total) * 100 : 0;
      const barWidth = 20;
      const filled = Math.floor((percentage / 100) * barWidth);
      const empty = barWidth - filled;
      const bar = '█'.repeat(filled) + '░'.repeat(empty);
      lines.push(`${task.name}: [${bar}] ${percentage.toFixed(0)}% (${task.current}/${task.total})`);
    }
    // Move cursor up and overwrite
    const cursorUp = `\x1b[${this.tasks.size}A`;
    process.stdout.write(cursorUp);
    for (const line of lines) {
      process.stdout.write('\r' + line.padEnd(80) + '\n');
    }
  }
}

/**
 * 实时日志缓冲区
 * 用于在进度条下方显示实时日志
 */
export class LiveLogBuffer {
  private lines: string[] = [];
  private maxLines: number;
  private startY: number;

  constructor(maxLines: number = 3) {
    this.maxLines = maxLines;
    this.startY = 0;
  }

  setStartY(y: number): void {
    this.startY = y;
  }

  push(line: string): void {
    this.lines.push(line);
    if (this.lines.length > this.maxLines) {
      this.lines.shift();
    }
    this.render();
  }

  clear(): void {
    this.lines = [];
  }

  render(): void {
    // Move cursor to start position
    for (let i = 0; i < this.maxLines; i++) {
      process.stdout.write('\x1b[2K\r'); // Clear line
      if (i < this.lines.length) {
        process.stdout.write(chalk.gray(this.lines[i]));
      }
      if (i < this.maxLines - 1) {
        process.stdout.write('\n');
      }
    }
    // Move cursor back up
    process.stdout.write(`\x1b[${this.maxLines}A`);
  }
}

// 导出常用预设
export const progressPresets = {
  simulation: (total: number) => createProgressBar({
    total,
    width: 50,
    format: 'both',
    prefix: '仿真进度',
    suffix: ''
  }),

  loading: (total: number) => createProgressBar({
    total,
    width: 40,
    format: 'fraction',
    prefix: '加载',
    suffix: ''
  }),

  export: (total: number) => createProgressBar({
    total,
    width: 40,
    format: 'both',
    prefix: '导出',
    suffix: ''
  })
};