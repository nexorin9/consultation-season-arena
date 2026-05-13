/**
 * 仿真模块导出
 */

export { SimulationEngine, SimulationStatus, createSimulationEngine } from './simulator.js';
export { EventQueue, EventScheduler } from './event-queue.js';
export { EventFactory, EventPriority, compareEventPriority, serializeEvent, deserializeEvent } from './event.js';
export { ResultCollector, createResultCollector } from './result-collector.js';
export { StrategyComparator, createStrategyComparator } from './strategy-comparator.js';

export type { SimulatorConfig } from './simulator.js';
export type { StrategyComparisonResult, StrategyRecommendation } from './strategy-comparator.js';