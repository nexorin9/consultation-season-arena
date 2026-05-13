/**
 * 可视化模块索引
 * 统一导出所有可视化组件
 */

import { GanttChartGenerator, createGanttChartGenerator, createGanttItemsFromSimulation, DEFAULT_GANTT_CONFIG } from './gantt.js';
import { HeatmapGenerator, createHeatmapGenerator, createHeatmapPointsFromSimulation, DEFAULT_HEATMAP_CONFIG } from './heatmap.js';
import { StandingsGenerator, createStandingsGenerator, createStandingsEntries, DEFAULT_STANDINGS_CONFIG } from './standings.js';
import { ParetoFrontGenerator, createParetoGenerator, createParetoPointsFromSimulation, DEFAULT_PARETO_CONFIG } from './pareto.js';
import { Histogram, createHistogram, histogramPresets, DEFAULT_HISTOGRAM_CONFIG } from './histogram.js';

// Re-export classes and functions
export {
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
  createParetoPointsFromSimulation,
  DEFAULT_PARETO_CONFIG,
  Histogram,
  createHistogram,
  histogramPresets,
  DEFAULT_HISTOGRAM_CONFIG
};

/**
 * 创建所有可视化组件
 */
export function createAllVisualizers() {
  return {
    gantt: GanttChartGenerator,
    heatmap: HeatmapGenerator,
    standings: StandingsGenerator,
    pareto: ParetoFrontGenerator,
    histogram: Histogram
  };
}

export default {
  GanttChartGenerator,
  HeatmapGenerator,
  StandingsGenerator,
  ParetoFrontGenerator,
  Histogram,
  createGanttChartGenerator,
  createHeatmapGenerator,
  createStandingsGenerator,
  createParetoGenerator,
  createGanttItemsFromSimulation,
  createHeatmapPointsFromSimulation,
  createStandingsEntries,
  createParetoPointsFromSimulation,
  createHistogram,
  histogramPresets
};