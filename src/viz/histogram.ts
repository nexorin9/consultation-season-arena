import chalk from 'chalk';

/**
 * Histogram data point
 */
export interface HistogramBin {
  range: string;
  count: number;
  percentage: number;
}

/**
 * Histogram configuration
 */
export interface HistogramConfig {
  width?: number;
  height?: number;
  barChar?: string;
  showLabels?: boolean;
  showCount?: boolean;
  showPercentage?: boolean;
}

/**
 * Wait time distribution histogram visualization
 */
export class Histogram {
  private data: number[];
  private config: Required<HistogramConfig>;

  constructor(data: number[], config: HistogramConfig = {}) {
    this.data = data;
    this.config = {
      width: config.width ?? 60,
      height: config.height ?? 20,
      barChar: config.barChar ?? '█',
      showLabels: config.showLabels ?? true,
      showCount: config.showCount ?? true,
      showPercentage: config.showPercentage ?? true,
    };
  }

  /**
   * Compute histogram bins using equal-width binning
   */
  computeBins(numBins: number = 10): HistogramBin[] {
    if (this.data.length === 0) {
      return [];
    }

    const min = Math.min(...this.data);
    const max = Math.max(...this.data);
    const binWidth = (max - min) / numBins || 1;

    const bins: HistogramBin[] = [];
    for (let i = 0; i < numBins; i++) {
      const rangeStart = min + i * binWidth;
      const rangeEnd = min + (i + 1) * binWidth;
      const range = `${rangeStart.toFixed(1)}-${rangeEnd.toFixed(1)}`;

      const count = this.data.filter(v => v >= rangeStart && (i === numBins - 1 ? v <= rangeEnd : v < rangeEnd)).length;

      bins.push({
        range,
        count,
        percentage: (count / this.data.length) * 100,
      });
    }

    return bins;
  }

  /**
   * Find optimal number of bins using Sturges' rule
   */
  private getOptimalBins(): number {
    const n = this.data.length;
    if (n <= 1) return 1;
    if (n <= 2) return 2;
    if (n <= 4) return 3;
    if (n <= 8) return 4;
    if (n <= 16) return 5;
    return Math.ceil(Math.log2(n) + 1);
  }

  /**
   * Render ASCII histogram
   */
  renderAscii(numBins?: number): string {
    const bins = this.computeBins(numBins ?? this.getOptimalBins());
    if (bins.length === 0) {
      return 'No data to display';
    }

    const maxCount = Math.max(...bins.map(b => b.count));
    const maxBarHeight = this.config.height - (this.config.showLabels ? 4 : 2);

    const lines: string[] = [];

    // Title
    lines.push(chalk.bold('Wait Time Distribution Histogram'));
    lines.push('');

    // Y-axis label
    const yLabel = 'Count';
    lines.push(chalk.gray(yLabel.padStart(this.config.width / 2)));

    // Bars
    for (let row = maxBarHeight; row >= 0; row--) {
      let line = '';
      for (const bin of bins) {
        const barHeight = maxCount > 0 ? Math.round((bin.count / maxCount) * maxBarHeight) : 0;
        if (barHeight >= row + 1) {
          line += this.config.barChar.repeat(Math.floor(this.config.width / bins.length));
        } else {
          line += ' '.repeat(Math.floor(this.config.width / bins.length));
        }
      }
      // Y-axis scale
      const scaleLabel = maxCount > 0 ? Math.round((row / maxBarHeight) * maxCount) : 0;
      line = chalk.gray(scaleLabel.toString().padStart(4)) + line;
      lines.push(line);
    }

    // X-axis
    const xAxisLine = ' '.repeat(4) + '─'.repeat(this.config.width);
    lines.push(xAxisLine);

    // X-axis labels
    if (this.config.showLabels) {
      const labelLine = bins.map(b => {
        const label = b.range.split('-')[0];
        return label.padStart(Math.floor(this.config.width / bins.length) / 2, ' ').slice(-Math.floor(this.config.width / bins.length));
      }).join('');
      lines.push(' '.repeat(4) + labelLine);
    }

    // Legend
    lines.push('');
    lines.push(chalk.gray(`Total samples: ${this.data.length}`));
    lines.push(chalk.gray(`Bins: ${bins.length}`));
    if (this.config.showCount || this.config.showPercentage) {
      lines.push('');
      bins.forEach(bin => {
        const countStr = this.config.showCount ? `Count: ${bin.count}` : '';
        const pctStr = this.config.showPercentage ? ` (${bin.percentage.toFixed(1)}%)` : '';
        lines.push(`  ${bin.range}: ${countStr}${pctStr}`);
      });
    }

    return lines.join('\n');
  }

  /**
   * Render HTML histogram
   */
  renderHTML(numBins?: number, title?: string): string {
    const bins = this.computeBins(numBins ?? this.getOptimalBins());
    if (bins.length === 0) {
      return '<p>No data to display</p>';
    }

    const maxCount = Math.max(...bins.map(b => b.count));

    const binsJSON = JSON.stringify(bins);
    const chartDataJSON = JSON.stringify(bins.map(b => ({ label: b.range, value: b.count })));

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${title ?? 'Wait Time Distribution'}</title>
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"></script>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      max-width: 900px;
      margin: 0 auto;
      padding: 20px;
      background: #f5f5f5;
    }
    .container {
      background: white;
      border-radius: 8px;
      padding: 20px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    h1 {
      color: #333;
      margin-bottom: 20px;
    }
    .chart-container {
      height: 400px;
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 15px;
      margin-top: 20px;
    }
    .stat-card {
      background: #f8f9fa;
      padding: 15px;
      border-radius: 6px;
      text-align: center;
    }
    .stat-value {
      font-size: 24px;
      font-weight: bold;
      color: #2563eb;
    }
    .stat-label {
      color: #666;
      font-size: 14px;
      margin-top: 5px;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>${title ?? 'Wait Time Distribution Histogram'}</h1>
    <div class="chart-container">
      <canvas id="histogramChart"></canvas>
    </div>
    <div class="stats">
      <div class="stat-card">
        <div class="stat-value">${this.data.length}</div>
        <div class="stat-label">Total Samples</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${bins.length}</div>
        <div class="stat-label">Bins</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${this.calculateMean().toFixed(1)}</div>
        <div class="stat-label">Mean (min)</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${this.calculateStdDev().toFixed(1)}</div>
        <div class="stat-label">Std Dev</div>
      </div>
    </div>
  </div>
  <script>
    const chartData = ${chartDataJSON};
    const ctx = document.getElementById('histogramChart').getContext('2d');
    new Chart(ctx, {
      type: 'bar',
      data: {
        labels: chartData.map(d => d.label),
        datasets: [{
          label: 'Count',
          data: chartData.map(d => d.value),
          backgroundColor: 'rgba(37, 99, 235, 0.6)',
          borderColor: 'rgba(37, 99, 235, 1)',
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function(context) {
                const bin = ${binsJSON}[context.dataIndex];
                return [
                  'Count: ' + bin.count,
                  'Percentage: ' + bin.percentage.toFixed(1) + '%'
                ];
              }
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            title: { display: true, text: 'Count' }
          },
          x: {
            title: { display: true, text: 'Wait Time Range (minutes)' }
          }
        }
      }
    });
  </script>
</body>
</html>`;
  }

  /**
   * Calculate mean of data
   */
  calculateMean(): number {
    if (this.data.length === 0) return 0;
    return this.data.reduce((sum, v) => sum + v, 0) / this.data.length;
  }

  /**
   * Calculate standard deviation
   */
  calculateStdDev(): number {
    if (this.data.length === 0) return 0;
    const mean = this.calculateMean();
    const squaredDiffs = this.data.map(v => Math.pow(v - mean, 2));
    return Math.sqrt(squaredDiffs.reduce((sum, v) => sum + v, 0) / this.data.length);
  }

  /**
   * Get summary statistics
   */
  getStats(): { count: number; mean: number; stdDev: number; min: number; max: number; median: number } {
    const sorted = [...this.data].sort((a, b) => a - b);
    return {
      count: this.data.length,
      mean: this.calculateMean(),
      stdDev: this.calculateStdDev(),
      min: sorted[0] ?? 0,
      max: sorted[sorted.length - 1] ?? 0,
      median: sorted[Math.floor(sorted.length / 2)] ?? 0,
    };
  }
}

/**
 * Factory function for quick histogram creation
 */
export function createHistogram(data: number[], config?: HistogramConfig): Histogram {
  return new Histogram(data, config);
}

/**
 * Preset configurations for common use cases
 */
export const histogramPresets = {
  compact: {
    width: 40,
    height: 10,
    showLabels: true,
    showCount: false,
    showPercentage: true,
  },
  detailed: {
    width: 80,
    height: 25,
    showLabels: true,
    showCount: true,
    showPercentage: true,
  },
  minimal: {
    width: 30,
    height: 8,
    showLabels: false,
    showCount: false,
    showPercentage: false,
  },
};

/**
 * Default histogram configuration
 */
export const DEFAULT_HISTOGRAM_CONFIG: Required<HistogramConfig> = {
  width: 60,
  height: 20,
  barChar: '█',
  showLabels: true,
  showCount: true,
  showPercentage: true,
};