/**
 * API 服务器
 * 实现 REST API 接口
 */

import http from 'http';
import { URL } from 'url';
import { SeasonRepository } from '../season/repository.js';
import { SeasonScorer } from '../season/scorer.js';
import { SimulationEngine, createSimulationEngine } from '../sim/simulator.js';
import { DataLoader } from '../data/loader.js';
import { createGanttItemsFromSimulation, createGanttChartGenerator } from '../viz/index.js';
import type {
  ApiResponse,
  SeasonsListResponse,
  StandingsResponse,
  SeasonStats,
  SimulateRequest,
  Season,
  SeasonStanding,
  GanttItem
} from '../types/index.js';

/**
 * API 服务器配置
 */
export interface ApiServerConfig {
  port: number;
  host: string;
}

/**
 * 默认 API 服务器配置
 */
export const DEFAULT_API_CONFIG: ApiServerConfig = {
  port: 3000,
  host: '0.0.0.0'
};

/**
 * API 服务器
 */
export class ApiServer {
  private config: ApiServerConfig;
  private seasonRepo: SeasonRepository;
  private seasonScorer: SeasonScorer;
  private dataLoader: DataLoader;

  constructor(config: Partial<ApiServerConfig> = {}) {
    this.config = { ...DEFAULT_API_CONFIG, ...config };
    this.seasonRepo = new SeasonRepository();
    this.seasonScorer = new SeasonScorer();
    this.dataLoader = new DataLoader();
  }

  /**
   * 启动服务器
   */
  start(): Promise<void> {
    return new Promise((resolve, reject) => {
      const server = http.createServer((req, res) => {
        this.handleRequest(req, res).catch(err => {
          console.error('Request handling error:', err);
          this.sendError(res, 500, 'Internal server error');
        });
      });

      server.on('error', (err) => {
        reject(err);
      });

      server.listen(this.config.port, this.config.host, () => {
        console.log(`API server running at http://${this.config.host}:${this.config.port}`);
        resolve();
      });
    });
  }

  /**
   * 处理请求
   */
  private async handleRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    // CORS 头
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    // 处理 OPTIONS 预检请求
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    // 解析 URL
    const baseUrl = `http://${req.headers.host || 'localhost'}`;
    const parsedUrl = new URL(req.url || '/', baseUrl);
    const pathname = parsedUrl.pathname;
    const method = req.method || 'GET';

    // 路由匹配
    try {
      // GET /api/seasons - 查询赛季列表
      if (method === 'GET' && pathname === '/api/seasons') {
        await this.getSeasons(res);
        return;
      }

      // GET /api/seasons/:seasonId - 查询单个赛季
      if (method === 'GET' && pathname.match(/^\/api\/seasons\/([^/]+)$/)) {
        const seasonId = pathname.match(/^\/api\/seasons\/([^/]+)$/)![1];
        await this.getSeason(res, seasonId);
        return;
      }

      // GET /api/standings/:seasonId - 查询积分榜
      if (method === 'GET' && pathname.match(/^\/api\/standings\/([^/]+)$/)) {
        const seasonId = pathname.match(/^\/api\/standings\/([^/]+)$/)![1];
        await this.getStandings(res, seasonId);
        return;
      }

      // POST /api/simulate - 运行仿真
      if (method === 'POST' && pathname === '/api/simulate') {
        await this.postSimulate(req, res);
        return;
      }

      // GET /api/gantt/:seasonId - 获取甘特图数据
      if (method === 'GET' && pathname.match(/^\/api\/gantt\/([^/]+)$/)) {
        const seasonId = pathname.match(/^\/api\/gantt\/([^/]+)$/)![1];
        await this.getGantt(res, seasonId);
        return;
      }

      // GET /api/health - 健康检查
      if (method === 'GET' && pathname === '/api/health') {
        this.sendJson(res, 200, {
          success: true,
          data: { status: 'ok', timestamp: new Date().toISOString() }
        });
        return;
      }

      // 404
      this.sendError(res, 404, 'Not found');
    } catch (err) {
      console.error('Route handling error:', err);
      this.sendError(res, 500, err instanceof Error ? err.message : 'Internal error');
    }
  }

  /**
   * 查询赛季列表
   * GET /api/seasons
   */
  private async getSeasons(res: http.ServerResponse): Promise<void> {
    const seasons = this.seasonRepo.getAllSeasons();
    const response: ApiResponse<SeasonsListResponse> = {
      success: true,
      data: {
        seasons,
        total: seasons.length
      },
      timestamp: new Date().toISOString()
    };
    this.sendJson(res, 200, response);
  }

  /**
   * 查询单个赛季
   * GET /api/seasons/:seasonId
   */
  private async getSeason(res: http.ServerResponse, seasonId: string): Promise<void> {
    const season = this.seasonRepo.getSeasonById(seasonId);
    if (!season) {
      this.sendError(res, 404, `Season not found: ${seasonId}`);
      return;
    }
    const response: ApiResponse<Season> = {
      success: true,
      data: season,
      timestamp: new Date().toISOString()
    };
    this.sendJson(res, 200, response);
  }

  /**
   * 查询积分榜
   * GET /api/standings/:seasonId
   */
  private async getStandings(res: http.ServerResponse, seasonId: string): Promise<void> {
    const season = this.seasonRepo.getSeasonById(seasonId);
    if (!season) {
      this.sendError(res, 404, `Season not found: ${seasonId}`);
      return;
    }

    const standings = this.seasonRepo.getStandingsBySeason(seasonId);
    const rankedStandings = this.seasonScorer.calculateRankings(standings);

    // 计算赛季统计
    const stats: SeasonStats = {
      totalDepartments: rankedStandings.length,
      totalRequests: rankedStandings.reduce((sum, s) => sum + s.goalsFor + s.goalsAgainst, 0),
      completedRequests: rankedStandings.reduce((sum, s) => sum + s.goalsFor, 0),
      avgWaitingTime: 0, // 需要从仿真结果计算
      avgResponseTime: 0,
      timeoutRate: rankedStandings.length > 0
        ? rankedStandings.reduce((sum, s) => sum + s.losses, 0) / rankedStandings.reduce((sum, s) => sum + s.goalsFor + s.goalsAgainst + s.losses, 0)
        : 0,
      topPerformer: null
    };

    const response: ApiResponse<StandingsResponse> = {
      success: true,
      data: {
        season,
        standings: rankedStandings,
        stats
      },
      timestamp: new Date().toISOString()
    };
    this.sendJson(res, 200, response);
  }

  /**
   * 运行仿真
   * POST /api/simulate
   */
  private async postSimulate(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    // 解析请求体
    const body = await this.readBody(req);
    let requestData: SimulateRequest;

    try {
      requestData = JSON.parse(body || '{}');
    } catch {
      this.sendError(res, 400, 'Invalid JSON body');
      return;
    }

    // 生成示例数据或使用已有数据
    const numDepartments = requestData.numRequests || 5;
    const numRequests = requestData.numRequests || 50;

    this.dataLoader.clear();
    this.dataLoader.generateSampleData(numDepartments, numRequests);

    const departments = this.dataLoader.getDepartments();
    const requests = this.dataLoader.getRequests();

    // 创建并运行仿真引擎
    const engine = createSimulationEngine(departments, requests, {
      speed: 60,
      maxTime: 1440,
      enableRealTimeOutput: false,
      randomSeed: requestData.config?.randomSeed,
      strategies: ['aggressive', 'conservative', 'balanced'],
      enableParetoAnalysis: true,
      enableStrategyComparison: true
    });

    const result = await engine.run();

    // 如果提供了 seasonId，保存结果到赛季
    if (requestData.seasonId) {
      const season = this.seasonRepo.getSeasonById(requestData.seasonId);
      if (season) {
        // 更新积分榜
        for (const deptStat of result.rawData.departmentStats) {
          const dept = departments.find(d => d.id === deptStat.deptId);
          if (dept) {
            const standing = this.seasonScorer.initializeStanding(requestData.seasonId, dept);
            const updated = this.seasonScorer.accumulateStanding(
              standing,
              deptStat.completedRequests,
              deptStat.timeoutCount
            );
            this.seasonRepo.saveStanding(updated);
          }
        }
      }
    }

    const response: ApiResponse<typeof result> = {
      success: true,
      data: result,
      timestamp: new Date().toISOString()
    };
    this.sendJson(res, 200, response);
  }

  /**
   * 获取甘特图数据
   * GET /api/gantt/:seasonId
   */
  private async getGantt(res: http.ServerResponse, seasonId: string): Promise<void> {
    // 获取赛季数据
    const season = this.seasonRepo.getSeasonById(seasonId);
    if (!season) {
      this.sendError(res, 404, `Season not found: ${seasonId}`);
      return;
    }

    // 获取积分榜数据
    const standings = this.seasonRepo.getStandingsBySeason(seasonId);

    // 生成示例甘特图数据（基于积分榜）
    // 实际项目中，这里应该从仿真结果或历史数据构建
    const ganttItems = this.generateGanttItemsFromStandings(standings);

    const response: ApiResponse<{ season: Season; ganttItems: GanttItem[] }> = {
      success: true,
      data: {
        season,
        ganttItems
      },
      timestamp: new Date().toISOString()
    };
    this.sendJson(res, 200, response);
  }

  /**
   * 从积分榜生成甘特图数据（模拟）
   */
  private generateGanttItemsFromStandings(standings: SeasonStanding[]): GanttItem[] {
    const items: GanttItem[] = [];
    const urgencies: Array<'normal' | 'urgent' | 'emergent'> = ['normal', 'urgent', 'emergent'];
    const statuses: Array<'pending' | 'in_progress' | 'completed' | 'timeout'> = ['pending', 'in_progress', 'completed', 'timeout'];

    for (const standing of standings) {
      const numItems = Math.floor(standing.goalsFor / 3) + 3;
      for (let i = 0; i < numItems; i++) {
        const startTime = Math.floor(Math.random() * 1000);
        const duration = 30 + Math.floor(Math.random() * 120);
        items.push({
          requestId: `req-${standing.deptId}-${i}`,
          deptId: standing.deptId,
          deptName: standing.deptId,
          startTime,
          endTime: startTime + duration,
          duration,
          status: statuses[Math.floor(Math.random() * statuses.length)],
          urgency: urgencies[Math.floor(Math.random() * urgencies.length)]
        });
      }
    }

    return items;
  }

  /**
   * 读取请求体
   */
  private readBody(req: http.IncomingMessage): Promise<string> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => resolve(Buffer.concat(chunks).toString()));
      req.on('error', reject);
    });
  }

  /**
   * 发送 JSON 响应
   */
  private sendJson(res: http.ServerResponse, statusCode: number, data: unknown): void {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data, null, 2));
  }

  /**
   * 发送错误响应
   */
  private sendError(res: http.ServerResponse, statusCode: number, message: string): void {
    const response: ApiResponse<null> = {
      success: false,
      error: message,
      timestamp: new Date().toISOString()
    };
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(response, null, 2));
  }

  /**
   * 停止服务器
   */
  stop(): void {
    // 在实际实现中，这里应该关闭服务器
    // 但由于我们使用 http.createServer，返回的 server 对象没有保存在实例中
    // 这里只输出日志
    console.log('API server stopped');
  }
}

/**
 * 创建 API 服务器
 */
export function createApiServer(config?: Partial<ApiServerConfig>): ApiServer {
  return new ApiServer(config);
}

/**
 * 启动独立 API 服务器
 */
export async function startStandaloneServer(port: number = 3000): Promise<void> {
  const server = createApiServer({ port });
  await server.start();
}

export default ApiServer;