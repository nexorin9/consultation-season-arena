/**
 * CSV 导出器
 */

import { writeFileSync } from 'fs';
import type { SeasonStanding, SimulationResult } from '../types/index.js';

export class CsvExporter {
  /**
   * 导出积分榜到 CSV
   */
  async exportStandings(standings: SeasonStanding[], filePath: string): Promise<void> {
    const headers = ['排名', '科室ID', '积分', '胜', '平', '负', '净胜分', '进球', '失球'];
    const rows = standings.map(s => [
      s.rank.toString(),
      s.deptId,
      s.points.toString(),
      s.wins.toString(),
      s.draws.toString(),
      s.losses.toString(),
      s.goalDiff.toString(),
      s.goalsFor.toString(),
      s.goalsAgainst.toString()
    ]);

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    writeFileSync(filePath, csv, 'utf-8');
  }

  /**
   * 导出仿真结果到 CSV
   */
  async exportSimulationResult(result: SimulationResult, filePath: string): Promise<void> {
    const headers = ['指标', '数值'];
    const rows = [
      ['总请求数', result.totalRequests.toString()],
      ['完成数', result.completedRequests.toString()],
      ['平均等待时间', result.avgWaitingTime.toFixed(2)],
      ['平均响应时间', result.avgResponseTime.toFixed(2)],
      ['超时率', (result.timeoutRate * 100).toFixed(2) + '%']
    ];

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    writeFileSync(filePath, csv, 'utf-8');
  }
}

export default CsvExporter;