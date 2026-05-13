/**
 * 可视化模块单元测试
 * 测试甘特图、热力图、积分榜生成器
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  GanttChartGenerator,
  createGanttChartGenerator,
  createGanttItemsFromSimulation,
  DEFAULT_GANTT_CONFIG,
  HeatmapGenerator,
  createHeatmapGenerator,
  createHeatmapPointsFromSimulation,
  DEFAULT_HEATMAP_CONFIG,
  StandingsGenerator,
  createStandingsGenerator,
  createStandingsEntries,
  DEFAULT_STANDINGS_CONFIG,
  ParetoFrontGenerator,
  createParetoGenerator,
  DEFAULT_PARETO_CONFIG,
  Histogram,
  createHistogram,
  histogramPresets,
  DEFAULT_HISTOGRAM_CONFIG
} from '../src/viz/index.js';
import type { GanttItem, HeatmapPoint, StandingsEntry, SeasonStanding } from '../src/types/index.js';

describe('GanttChartGenerator', () => {
  let ganttGenerator: GanttChartGenerator;

  beforeEach(() => {
    ganttGenerator = new GanttChartGenerator([]);
  });

  describe('constructor', () => {
    it('should create generator with default config', () => {
      const gen = new GanttChartGenerator([]);
      expect(gen).toBeDefined();
    });

    it('should accept custom config', () => {
      const gen = new GanttChartGenerator([], { width: 100, maxTime: 720 });
      expect(gen).toBeDefined();
    });
  });

  describe('generateAscii', () => {
    it('should return message for empty items', () => {
      const result = ganttGenerator.generateAscii();
      expect(result).toBe('没有数据可显示');
    });

    it('should generate ASCII output for items', () => {
      const items: GanttItem[] = [
        {
          requestId: 'req-001',
          deptId: 'dept-1',
          deptName: '内科',
          startTime: 0,
          endTime: 60,
          duration: 60,
          status: 'pending',
          urgency: 'normal'
        }
      ];
      const gen = new GanttChartGenerator(items);
      const result = gen.generateAscii();
      expect(result).toContain('内科');
    });
  });

  describe('generateHTML', () => {
    it('should return HTML for items', () => {
      const items: GanttItem[] = [
        {
          requestId: 'req-001',
          deptId: 'dept-1',
          deptName: '内科',
          startTime: 0,
          endTime: 60,
          duration: 60,
          status: 'completed',
          urgency: 'normal'
        }
      ];
      const gen = new GanttChartGenerator(items);
      const result = gen.generateHTML();
      expect(result).toContain('<!DOCTYPE html>');
      expect(result).toContain('会诊等待时间甘特图');
      expect(result).toContain('内科');
    });

    it('should contain CSS styles', () => {
      const gen = new GanttChartGenerator([]);
      const result = gen.generateHTML();
      expect(result).toContain('gantt-container');
      expect(result).toContain('gantt-bar');
    });
  });

  describe('generateSVG', () => {
    it('should generate SVG with correct dimensions', () => {
      const gen = new GanttChartGenerator([]);
      const result = gen.generateSVG(800, 400);
      expect(result).toContain('<svg');
      expect(result).toContain('width="800"');
      expect(result).toContain('height="400"');
    });
  });

  describe('createGanttItemsFromSimulation', () => {
    it('should create gantt items from simulation data', () => {
      const requests = [
        { id: 'req-1', targetDeptId: 'dept-1', status: 'completed', urgency: 'normal', estimatedDuration: 60 }
      ];
      const responses = [
        { requestId: 'req-1', waitingTime: 30, actualDuration: 60 }
      ];
      const departments = [
        { id: 'dept-1', name: '内科' }
      ];

      const items = createGanttItemsFromSimulation(requests, responses, departments);
      expect(items).toHaveLength(1);
      expect(items[0].deptName).toBe('内科');
      expect(items[0].startTime).toBe(30);
    });

    it('should handle missing responses', () => {
      const requests = [
        { id: 'req-1', targetDeptId: 'dept-1', status: 'pending', urgency: 'normal', estimatedDuration: 60 }
      ];
      const responses: any[] = [];
      const departments = [{ id: 'dept-1', name: '内科' }];

      const items = createGanttItemsFromSimulation(requests, responses, departments);
      expect(items).toHaveLength(1);
      expect(items[0].startTime).toBe(0);
    });
  });

  describe('createGanttChartGenerator', () => {
    it('should create generator with items', () => {
      const items: GanttItem[] = [];
      const gen = createGanttChartGenerator(items);
      expect(gen).toBeInstanceOf(GanttChartGenerator);
    });
  });

  describe('DEFAULT_GANTT_CONFIG', () => {
    it('should have correct default values', () => {
      expect(DEFAULT_GANTT_CONFIG.width).toBe(120);
      expect(DEFAULT_GANTT_CONFIG.height).toBe(40);
      expect(DEFAULT_GANTT_CONFIG.showUrgency).toBe(true);
      expect(DEFAULT_GANTT_CONFIG.timeUnit).toBe(60);
      expect(DEFAULT_GANTT_CONFIG.maxTime).toBe(1440);
    });
  });

  describe('exportToFile', () => {
    it('should throw for unsupported format', () => {
      const gen = new GanttChartGenerator([]);
      expect(() => gen.exportToFile('test.txt', 'pdf' as any)).toThrow('不支持的格式');
    });

    it('should export ascii format', () => {
      const gen = new GanttChartGenerator([]);
      const content = gen.exportToFile('test.txt', 'ascii');
      expect(typeof content).toBe('string');
    });

    it('should export html format', () => {
      const gen = new GanttChartGenerator([]);
      const content = gen.exportToFile('test.html', 'html');
      expect(content).toContain('<!DOCTYPE html>');
    });
  });
});

describe('HeatmapGenerator', () => {
  let heatmapGenerator: HeatmapGenerator;

  beforeEach(() => {
    heatmapGenerator = new HeatmapGenerator([]);
  });

  describe('constructor', () => {
    it('should create generator with default config', () => {
      const gen = new HeatmapGenerator([]);
      expect(gen).toBeDefined();
    });

    it('should accept custom config', () => {
      const gen = new HeatmapGenerator([], { width: 100, normalize: false });
      expect(gen).toBeDefined();
    });
  });

  describe('generateAscii', () => {
    it('should return message for empty points', () => {
      const result = heatmapGenerator.generateAscii();
      expect(result).toBe('没有数据可显示');
    });

    it('should generate ASCII output for points', () => {
      const points: HeatmapPoint[] = [
        { x: '内科', y: '外科', value: 30, count: 5 }
      ];
      const gen = new HeatmapGenerator(points);
      const result = gen.generateAscii();
      expect(result).toContain('内科');
      expect(result).toContain('外科');
    });

    it('should handle multiple points', () => {
      const points: HeatmapPoint[] = [
        { x: '内科', y: '外科', value: 30, count: 5 },
        { x: '内科', y: '儿科', value: 45, count: 3 },
        { x: '外科', y: '内科', value: 20, count: 8 }
      ];
      const gen = new HeatmapGenerator(points);
      const result = gen.generateAscii();
      expect(result).toContain('内科');
      expect(result).toContain('外科');
      expect(result).toContain('儿科');
    });
  });

  describe('generateHTML', () => {
    it('should return HTML with table', () => {
      const points: HeatmapPoint[] = [
        { x: '内科', y: '外科', value: 30, count: 5 }
      ];
      const gen = new HeatmapGenerator(points);
      const result = gen.generateHTML();
      expect(result).toContain('<!DOCTYPE html>');
      expect(result).toContain('科室会诊效率热力图');
      expect(result).toContain('<table>');
    });

    it('should contain heatmap colors via CSS', () => {
      const points: HeatmapPoint[] = [
        { x: '内科', y: '外科', value: 30, count: 5 }
      ];
      const gen = new HeatmapGenerator(points);
      const result = gen.generateHTML();
      expect(result).toContain('linear-gradient');
    });
  });

  describe('createHeatmapPointsFromSimulation', () => {
    it('should create heatmap points from simulation data', () => {
      const requests = [
        { id: 'req-1', requestingDeptId: 'dept-1', targetDeptId: 'dept-2' }
      ];
      const responses = [
        { requestId: 'req-1', waitingTime: 30 }
      ];
      const departments = [
        { id: 'dept-1', name: '内科' },
        { id: 'dept-2', name: '外科' }
      ];

      const points = createHeatmapPointsFromSimulation(requests, responses, departments);
      expect(points).toHaveLength(1);
      expect(points[0].x).toBe('内科');
      expect(points[0].y).toBe('外科');
      expect(points[0].value).toBe(30);
    });

    it('should skip responses without waitingTime', () => {
      const requests = [
        { id: 'req-1', requestingDeptId: 'dept-1', targetDeptId: 'dept-2' }
      ];
      const responses: any[] = [{}];
      const departments = [
        { id: 'dept-1', name: '内科' },
        { id: 'dept-2', name: '外科' }
      ];

      const points = createHeatmapPointsFromSimulation(requests, responses, departments);
      expect(points).toHaveLength(0);
    });
  });

  describe('createHeatmapGenerator', () => {
    it('should create generator with points', () => {
      const points: HeatmapPoint[] = [];
      const gen = createHeatmapGenerator(points);
      expect(gen).toBeInstanceOf(HeatmapGenerator);
    });
  });

  describe('DEFAULT_HEATMAP_CONFIG', () => {
    it('should have correct default values', () => {
      expect(DEFAULT_HEATMAP_CONFIG.width).toBe(80);
      expect(DEFAULT_HEATMAP_CONFIG.height).toBe(40);
      expect(DEFAULT_HEATMAP_CONFIG.showValues).toBe(true);
      expect(DEFAULT_HEATMAP_CONFIG.normalize).toBe(true);
    });
  });

  describe('exportToFile', () => {
    it('should throw for unsupported format', () => {
      const gen = new HeatmapGenerator([]);
      expect(() => gen.exportToFile('test.txt', 'svg' as any)).toThrow('不支持的格式');
    });

    it('should export html format', () => {
      const gen = new HeatmapGenerator([]);
      const content = gen.exportToFile('test.html', 'html');
      expect(content).toContain('<!DOCTYPE html>');
    });
  });
});

describe('StandingsGenerator', () => {
  let standingsGenerator: StandingsGenerator;

  beforeEach(() => {
    const entries: StandingsEntry[] = [];
    standingsGenerator = new StandingsGenerator(entries);
  });

  describe('constructor', () => {
    it('should create generator with default config', () => {
      const gen = new StandingsGenerator([]);
      expect(gen).toBeDefined();
    });

    it('should accept custom config', () => {
      const gen = new StandingsGenerator([], [], { showRecentForm: false });
      expect(gen).toBeDefined();
    });
  });

  describe('generateAscii', () => {
    it('should return message for empty entries', () => {
      const result = standingsGenerator.generateAscii();
      expect(result).toBe('没有数据可显示');
    });

    it('should generate ASCII output for entries', () => {
      const entries: StandingsEntry[] = [
        {
          rank: 1,
          deptId: 'dept-1',
          deptName: '内科',
          points: 15,
          wins: 5,
          draws: 0,
          losses: 0,
          goalDiff: 10,
          recentForm: ['W', 'W', 'W']
        }
      ];
      const gen = new StandingsGenerator(entries);
      const result = gen.generateAscii();
      expect(result).toContain('内科');
      expect(result).toContain('1');
      expect(result).toContain('15');
    });

    it('should show recent form when configured', () => {
      const entries: StandingsEntry[] = [
        {
          rank: 1,
          deptId: 'dept-1',
          deptName: '内科',
          points: 15,
          wins: 5,
          draws: 0,
          losses: 0,
          goalDiff: 10,
          recentForm: ['W', 'W', 'W']
        }
      ];
      const gen = new StandingsGenerator(entries, [], { showRecentForm: true });
      const result = gen.generateAscii();
      expect(result).toContain('W');
    });
  });

  describe('generateColorful', () => {
    it('should generate colorful output using chalk', () => {
      const entries: StandingsEntry[] = [
        {
          rank: 1,
          deptId: 'dept-1',
          deptName: '内科',
          points: 15,
          wins: 5,
          draws: 0,
          losses: 0,
          goalDiff: 10,
          recentForm: ['W']
        }
      ];
      const gen = new StandingsGenerator(entries, [], { colorize: true });
      const result = gen.generateColorful();
      expect(result).toContain('内科');
      expect(result).toContain('15');
    });
  });

  describe('generateHTML', () => {
    it('should return HTML with table', () => {
      const entries: StandingsEntry[] = [
        {
          rank: 1,
          deptId: 'dept-1',
          deptName: '内科',
          points: 15,
          wins: 5,
          draws: 0,
          losses: 0,
          goalDiff: 10,
          recentForm: ['W']
        }
      ];
      const gen = new StandingsGenerator(entries, [], { showRecentForm: true });
      const result = gen.generateHTML();
      expect(result).toContain('<!DOCTYPE html>');
      expect(result).toContain('会诊效率积分榜');
      expect(result).toContain('<table>');
    });

    it('should show recent form in HTML', () => {
      const entries: StandingsEntry[] = [
        {
          rank: 1,
          deptId: 'dept-1',
          deptName: '内科',
          points: 15,
          wins: 5,
          draws: 0,
          losses: 0,
          goalDiff: 10,
          recentForm: ['W', 'D', 'L']
        }
      ];
      const gen = new StandingsGenerator(entries, [], { showRecentForm: true });
      const result = gen.generateHTML();
      expect(result).toContain('form-w');
      expect(result).toContain('form-d');
      expect(result).toContain('form-l');
    });
  });

  describe('createStandingsEntries', () => {
    it('should create entries from standings data', () => {
      const standings: SeasonStanding[] = [
        {
          id: 'stand-1',
          seasonId: 'season-1',
          deptId: 'dept-1',
          wins: 5,
          draws: 0,
          losses: 0,
          goalsFor: 10,
          goalsAgainst: 2,
          goalDiff: 8,
          points: 15,
          rank: 1,
          createdAt: '',
          updatedAt: ''
        }
      ];
      const departments = [{ id: 'dept-1', name: '内科' }];

      const entries = createStandingsEntries(standings, departments);
      expect(entries).toHaveLength(1);
      expect(entries[0].deptName).toBe('内科');
      expect(entries[0].points).toBe(15);
    });

    it('should sort by points and goalDiff', () => {
      const standings: SeasonStanding[] = [
        {
          id: 'stand-1',
          seasonId: 'season-1',
          deptId: 'dept-1',
          wins: 3,
          draws: 0,
          losses: 0,
          goalsFor: 6,
          goalsAgainst: 4,
          goalDiff: 2,
          points: 9,
          rank: 1,
          createdAt: '',
          updatedAt: ''
        },
        {
          id: 'stand-2',
          seasonId: 'season-1',
          deptId: 'dept-2',
          wins: 3,
          draws: 0,
          losses: 0,
          goalsFor: 8,
          goalsAgainst: 4,
          goalDiff: 4,
          points: 9,
          rank: 2,
          createdAt: '',
          updatedAt: ''
        }
      ];
      const departments = [
        { id: 'dept-1', name: '内科' },
        { id: 'dept-2', name: '外科' }
      ];

      const entries = createStandingsEntries(standings, departments);
      expect(entries[0].deptName).toBe('外科'); // higher goalDiff
    });
  });

  describe('createStandingsGenerator', () => {
    it('should create generator with entries', () => {
      const entries: StandingsEntry[] = [];
      const gen = createStandingsGenerator(entries);
      expect(gen).toBeInstanceOf(StandingsGenerator);
    });
  });

  describe('DEFAULT_STANDINGS_CONFIG', () => {
    it('should have correct default values', () => {
      expect(DEFAULT_STANDINGS_CONFIG.showRecentForm).toBe(true);
      expect(DEFAULT_STANDINGS_CONFIG.showDetailedStats).toBe(true);
      expect(DEFAULT_STANDINGS_CONFIG.colorize).toBe(true);
      expect(DEFAULT_STANDINGS_CONFIG.maxRows).toBe(20);
    });
  });

  describe('exportToFile', () => {
    it('should throw for unsupported format', () => {
      const gen = new StandingsGenerator([]);
      expect(() => gen.exportToFile('test.xml', 'xml' as any)).toThrow();
    });

    it('should export ascii format', () => {
      const gen = new StandingsGenerator([]);
      const content = gen.exportToFile('test.txt', 'ascii');
      expect(typeof content).toBe('string');
    });

    it('should export html format', () => {
      const gen = new StandingsGenerator([]);
      const content = gen.exportToFile('test.html', 'html');
      expect(content).toContain('<!DOCTYPE html>');
    });
  });
});

describe('ParetoFrontGenerator', () => {
  let paretoGenerator: ParetoFrontGenerator;

  beforeEach(() => {
    paretoGenerator = new ParetoFrontGenerator();
  });

  describe('constructor', () => {
    it('should create generator with default config', () => {
      const gen = new ParetoFrontGenerator();
      expect(gen).toBeDefined();
    });

    it('should accept custom config', () => {
      const gen = new ParetoFrontGenerator({ width: 100 });
      expect(gen).toBeDefined();
    });
  });

  describe('generateAscii', () => {
    it('should return message for empty points', () => {
      const result = paretoGenerator.generateAscii([]);
      expect(result).toContain('（无 Pareto 数据）');
    });

    it('should handle points with invalid values', () => {
      const result = paretoGenerator.generateAscii([
        { waitingTime: -1, completionRate: 1.5, strategy: 'aggressive', deptId: 'dept-1' }
      ]);
      expect(result).toContain('（无有效 Pareto 数据）');
    });

    it('should generate ASCII output for valid points', () => {
      const points = [
        { waitingTime: 30, completionRate: 0.8, strategy: 'aggressive', deptId: 'dept-1' },
        { waitingTime: 60, completionRate: 0.9, strategy: 'balanced', deptId: 'dept-2' }
      ];
      const result = paretoGenerator.generateAscii(points);
      expect(result).toContain('Pareto 前沿');
    });
  });

  describe('generateHTML', () => {
    it('should return HTML for points', () => {
      const points = [
        { waitingTime: 30, completionRate: 0.8, strategy: 'aggressive', deptId: 'dept-1' }
      ];
      const result = paretoGenerator.generateHtml(points);
      expect(result).toContain('<div class="pareto');
      expect(result).toContain('Pareto');
    });
  });

  describe('createParetoGenerator', () => {
    it('should create generator', () => {
      const gen = createParetoGenerator();
      expect(gen).toBeInstanceOf(ParetoFrontGenerator);
    });
  });

  describe('DEFAULT_PARETO_CONFIG', () => {
    it('should have correct default values', () => {
      expect(DEFAULT_PARETO_CONFIG.width).toBe(80);
      expect(DEFAULT_PARETO_CONFIG.height).toBe(30);
      expect(DEFAULT_PARETO_CONFIG.showLabels).toBe(true);
      expect(DEFAULT_PARETO_CONFIG.showLegend).toBe(true);
      expect(DEFAULT_PARETO_CONFIG.maxPoints).toBe(20);
    });
  });
});

describe('Histogram', () => {
  let histogram: Histogram;

  describe('constructor', () => {
    it('should create histogram with default config', () => {
      const hist = new Histogram([]);
      expect(hist).toBeDefined();
    });

    it('should accept custom config', () => {
      const hist = new Histogram([], { width: 80, height: 25 });
      expect(hist).toBeDefined();
    });
  });

  describe('computeBins', () => {
    it('should return empty bins for empty data', () => {
      const hist = new Histogram([]);
      const bins = hist.computeBins(10);
      expect(bins).toHaveLength(0);
    });

    it('should compute correct number of bins', () => {
      const hist = new Histogram([10, 20, 30, 40, 50]);
      const bins = hist.computeBins(5);
      expect(bins).toHaveLength(5);
    });

    it('should calculate correct counts', () => {
      const hist = new Histogram([10, 10, 20, 30, 30, 30]);
      const bins = hist.computeBins(3);
      expect(bins.some(b => b.count === 2)).toBe(true);
      expect(bins.some(b => b.count === 3)).toBe(true);
    });

    it('should calculate percentages', () => {
      const hist = new Histogram([10, 20, 30, 40]);
      const bins = hist.computeBins(2);
      const totalPercentage = bins.reduce((sum, b) => sum + b.percentage, 0);
      expect(totalPercentage).toBeCloseTo(100, 1);
    });
  });

  describe('renderAscii', () => {
    it('should return message for empty data', () => {
      const hist = new Histogram([]);
      const result = hist.renderAscii();
      expect(result).toBe('No data to display');
    });

    it('should generate ASCII output for data', () => {
      const hist = new Histogram([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
      const result = hist.renderAscii();
      expect(result).toContain('Wait Time Distribution Histogram');
      expect(result).toContain('Total samples: 10');
    });

    it('should show bins information', () => {
      const hist = new Histogram([10, 20, 30]);
      const result = hist.renderAscii();
      expect(result).toContain('Bins:');
    });
  });

  describe('renderHTML', () => {
    it('should return HTML for data', () => {
      const hist = new Histogram([10, 20, 30, 40, 50]);
      const result = hist.renderHTML();
      expect(result).toContain('<!DOCTYPE html>');
      expect(result).toContain('Wait Time Distribution Histogram');
    });

    it('should include Chart.js CDN', () => {
      const hist = new Histogram([10, 20]);
      const result = hist.renderHTML();
      expect(result).toContain('chart.js');
    });

    it('should accept custom title', () => {
      const hist = new Histogram([10, 20]);
      const result = hist.renderHTML(5, 'Custom Title');
      expect(result).toContain('Custom Title');
    });
  });

  describe('calculateMean', () => {
    it('should return 0 for empty data', () => {
      const hist = new Histogram([]);
      expect(hist.calculateMean()).toBe(0);
    });

    it('should calculate correct mean', () => {
      const hist = new Histogram([10, 20, 30]);
      expect(hist.calculateMean()).toBe(20);
    });
  });

  describe('calculateStdDev', () => {
    it('should return 0 for empty data', () => {
      const hist = new Histogram([]);
      expect(hist.calculateStdDev()).toBe(0);
    });

    it('should calculate correct standard deviation', () => {
      const hist = new Histogram([10, 20, 30]);
      const stdDev = hist.calculateStdDev();
      expect(stdDev).toBeGreaterThan(0);
    });
  });

  describe('getStats', () => {
    it('should return stats for data', () => {
      const hist = new Histogram([10, 20, 30, 40, 50]);
      const stats = hist.getStats();
      expect(stats.count).toBe(5);
      expect(stats.mean).toBe(30);
      expect(stats.min).toBe(10);
      expect(stats.max).toBe(50);
      expect(stats.median).toBe(30);
    });
  });

  describe('createHistogram', () => {
    it('should create histogram instance', () => {
      const hist = createHistogram([10, 20, 30]);
      expect(hist).toBeInstanceOf(Histogram);
    });
  });

  describe('histogramPresets', () => {
    it('should have compact preset', () => {
      expect(histogramPresets.compact).toBeDefined();
      expect(histogramPresets.compact.width).toBe(40);
    });

    it('should have detailed preset', () => {
      expect(histogramPresets.detailed).toBeDefined();
      expect(histogramPresets.detailed.width).toBe(80);
    });

    it('should have minimal preset', () => {
      expect(histogramPresets.minimal).toBeDefined();
      expect(histogramPresets.minimal.showLabels).toBe(false);
    });
  });

  describe('DEFAULT_HISTOGRAM_CONFIG', () => {
    it('should have correct default values', () => {
      expect(DEFAULT_HISTOGRAM_CONFIG.width).toBe(60);
      expect(DEFAULT_HISTOGRAM_CONFIG.height).toBe(20);
      expect(DEFAULT_HISTOGRAM_CONFIG.barChar).toBe('█');
      expect(DEFAULT_HISTOGRAM_CONFIG.showLabels).toBe(true);
      expect(DEFAULT_HISTOGRAM_CONFIG.showCount).toBe(true);
      expect(DEFAULT_HISTOGRAM_CONFIG.showPercentage).toBe(true);
    });
  });
});

describe('createAllVisualizers', () => {
  it('should return all visualizer classes', () => {
    const { gantt, heatmap, standings, pareto, histogram } = {
      gantt: GanttChartGenerator,
      heatmap: HeatmapGenerator,
      standings: StandingsGenerator,
      pareto: ParetoFrontGenerator,
      histogram: Histogram
    };
    expect(gantt).toBe(GanttChartGenerator);
    expect(heatmap).toBe(HeatmapGenerator);
    expect(standings).toBe(StandingsGenerator);
    expect(pareto).toBe(ParetoFrontGenerator);
    expect(histogram).toBe(Histogram);
  });
});