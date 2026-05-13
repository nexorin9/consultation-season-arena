/**
 * JSON 导出器
 */

import { writeFileSync } from 'fs';
import type { SeasonStanding, SimulationResult, Season } from '../types/index.js';

export class JsonExporter {
  /**
   * 导出积分榜到 JSON
   */
  async exportStandings(standings: SeasonStanding[], filePath: string): Promise<void> {
    const data = {
      standings,
      exportedAt: new Date().toISOString()
    };
    writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  /**
   * 导出仿真结果到 JSON
   */
  async exportSimulationResult(result: SimulationResult, filePath: string): Promise<void> {
    const data = {
      ...result,
      exportedAt: new Date().toISOString()
    };
    writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  /**
   * 导出赛季列表到 JSON
   */
  async exportSeasons(seasons: Season[], filePath: string): Promise<void> {
    const data = {
      seasons,
      total: seasons.length,
      exportedAt: new Date().toISOString()
    };
    writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  }
}

export default JsonExporter;