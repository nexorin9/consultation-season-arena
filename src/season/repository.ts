/**
 * 赛季数据仓库
 * 实现赛季数据存储到 SQLite，支持多赛季历史查询
 */

import { getDb } from '../db/init.js';
import { Season, SeasonStanding, CreateSeason, SeasonRulesConfig, DEFAULT_SEASON_RULES } from '../types/index.js';

function generateId(): string {
    return `s_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * 赛季数据仓库
 */
export class SeasonRepository {
    /**
     * 创建新赛季
     */
    createSeason(data: CreateSeason): Season {
        const db = getDb();
        const id = generateId();
        const now = new Date().toISOString();

        const season: Season = {
            id,
            name: data.name,
            startDate: data.startDate,
            endDate: data.endDate || null,
            status: 'active',
            description: data.description || null,
            createdAt: now,
            updatedAt: now
        };

        const stmt = db.prepare(`
            INSERT INTO seasons (id, name, start_date, end_date, status, description, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `);

        stmt.run(
            season.id,
            season.name,
            season.startDate,
            season.endDate,
            season.status,
            season.description,
            season.createdAt,
            season.updatedAt
        );

        return season;
    }

    /**
     * 更新赛季状态
     */
    updateSeasonStatus(seasonId: string, status: 'active' | 'completed' | 'archived'): void {
        const db = getDb();
        const stmt = db.prepare(`
            UPDATE seasons SET status = ?, updated_at = ? WHERE id = ?
        `);
        stmt.run(status, new Date().toISOString(), seasonId);
    }

    /**
     * 结束赛季
     */
    endSeason(seasonId: string): void {
        const db = getDb();
        const stmt = db.prepare(`
            UPDATE seasons SET end_date = ?, status = ?, updated_at = ? WHERE id = ?
        `);
        stmt.run(new Date().toISOString(), 'completed', new Date().toISOString(), seasonId);
    }

    /**
     * 获取赛季详情
     */
    getSeasonById(seasonId: string): Season | null {
        const db = getDb();
        const stmt = db.prepare('SELECT * FROM seasons WHERE id = ?');
        const row = stmt.get(seasonId) as Record<string, unknown> | undefined;

        if (!row) return null;

        return this.mapRowToSeason(row);
    }

    /**
     * 获取所有赛季列表
     */
    getAllSeasons(): Season[] {
        const db = getDb();
        const stmt = db.prepare('SELECT * FROM seasons ORDER BY created_at DESC');
        const rows = stmt.all() as Record<string, unknown>[];
        return rows.map(row => this.mapRowToSeason(row));
    }

    /**
     * 获取活跃赛季
     */
    getActiveSeason(): Season | null {
        const db = getDb();
        const stmt = db.prepare("SELECT * FROM seasons WHERE status = 'active' ORDER BY created_at DESC LIMIT 1");
        const row = stmt.get() as Record<string, unknown> | undefined;

        if (!row) return null;

        return this.mapRowToSeason(row);
    }

    /**
     * 保存科室赛季积分
     */
    saveStanding(standing: SeasonStanding): void {
        const db = getDb();
        const stmt = db.prepare(`
            INSERT OR REPLACE INTO season_standings
            (id, season_id, dept_id, wins, draws, losses, goals_for, goals_against, goal_diff, points, rank, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        stmt.run(
            standing.id,
            standing.seasonId,
            standing.deptId,
            standing.wins,
            standing.draws,
            standing.losses,
            standing.goalsFor,
            standing.goalsAgainst,
            standing.goalDiff,
            standing.points,
            standing.rank,
            standing.createdAt,
            standing.updatedAt
        );
    }

    /**
     * 批量保存积分榜
     */
    saveStandingsBatch(standings: SeasonStanding[]): void {
        const db = getDb();
        const stmt = db.prepare(`
            INSERT OR REPLACE INTO season_standings
            (id, season_id, dept_id, wins, draws, losses, goals_for, goals_against, goal_diff, points, rank, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        const insertMany = db.transaction((items: SeasonStanding[]) => {
            for (const standing of items) {
                stmt.run(
                    standing.id,
                    standing.seasonId,
                    standing.deptId,
                    standing.wins,
                    standing.draws,
                    standing.losses,
                    standing.goalsFor,
                    standing.goalsAgainst,
                    standing.goalDiff,
                    standing.points,
                    standing.rank,
                    standing.createdAt,
                    standing.updatedAt
                );
            }
        });

        insertMany(standings);
    }

    /**
     * 获取赛季积分榜
     */
    getStandingsBySeason(seasonId: string): SeasonStanding[] {
        const db = getDb();
        const stmt = db.prepare('SELECT * FROM season_standings WHERE season_id = ? ORDER BY rank ASC');
        const rows = stmt.all(seasonId) as Record<string, unknown>[];
        return rows.map(row => this.mapRowToStanding(row));
    }

    /**
     * 获取科室在赛季的积分
     */
    getStanding(seasonId: string, deptId: string): SeasonStanding | null {
        const db = getDb();
        const stmt = db.prepare('SELECT * FROM season_standings WHERE season_id = ? AND dept_id = ?');
        const row = stmt.get(seasonId, deptId) as Record<string, unknown> | undefined;

        if (!row) return null;

        return this.mapRowToStanding(row);
    }

    /**
     * 获取历史赛季列表
     */
    getHistoricalSeasons(limit: number = 10): Season[] {
        const db = getDb();
        const stmt = db.prepare("SELECT * FROM seasons WHERE status IN ('completed', 'archived') ORDER BY end_date DESC LIMIT ?");
        const rows = stmt.all(limit) as Record<string, unknown>[];
        return rows.map(row => this.mapRowToSeason(row));
    }

    /**
     * 获取赛季历史对比
     */
    compareSeasons(seasonIds: string[]): Array<{ season: Season; standings: SeasonStanding[] }> {
        return seasonIds.map(seasonId => {
            const season = this.getSeasonById(seasonId);
            const standings = season ? this.getStandingsBySeason(seasonId) : [];
            return { season, standings };
        }).filter(item => item.season !== null) as Array<{ season: Season; standings: SeasonStanding[] }>;
    }

    /**
     * 获取赛季总数
     */
    getSeasonCount(): number {
        const db = getDb();
        const stmt = db.prepare('SELECT COUNT(*) as count FROM seasons');
        const row = stmt.get() as { count: number };
        return row.count;
    }

    /**
     * 删除赛季（仅归档，不删除数据）
     */
    archiveSeason(seasonId: string): void {
        this.updateSeasonStatus(seasonId, 'archived');
    }

    /**
     * 重置赛季积分
     */
    resetSeasonStandings(seasonId: string): void {
        const db = getDb();
        const stmt = db.prepare('DELETE FROM season_standings WHERE season_id = ?');
        stmt.run(seasonId);
    }

    /**
     * 删除赛季（彻底删除）
     */
    deleteSeason(seasonId: string): void {
        const db = getDb();
        db.transaction(() => {
            db.prepare('DELETE FROM season_standings WHERE season_id = ?').run(seasonId);
            db.prepare('DELETE FROM simulation_results WHERE season_id = ?').run(seasonId);
            db.prepare('DELETE FROM seasons WHERE id = ?').run(seasonId);
        })();
    }

    /**
     * 获取赛季详情
     */
    getSeason(seasonId: string): Season | null {
        return this.getSeasonById(seasonId);
    }

    /**
     * 获取赛季积分榜
     */
    getSeasonStandings(seasonId: string): SeasonStanding[] {
        return this.getStandingsBySeason(seasonId);
    }

    /**
     * 重置赛季
     */
    resetSeason(seasonId: string): void {
        this.resetSeasonStandings(seasonId);
        this.updateSeasonStatus(seasonId, 'active');
    }

    private mapRowToSeason(row: Record<string, unknown>): Season {
        return {
            id: row.id as string,
            name: row.name as string,
            startDate: row.start_date as string,
            endDate: row.end_date as string | null,
            status: row.status as 'active' | 'completed' | 'archived',
            description: row.description as string | null,
            createdAt: row.created_at as string,
            updatedAt: row.updated_at as string
        };
    }

    private mapRowToStanding(row: Record<string, unknown>): SeasonStanding {
        return {
            id: row.id as string,
            seasonId: row.season_id as string,
            deptId: row.dept_id as string,
            wins: row.wins as number,
            draws: row.draws as number,
            losses: row.losses as number,
            goalsFor: row.goals_for as number,
            goalsAgainst: row.goals_against as number,
            goalDiff: row.goal_diff as number,
            points: row.points as number,
            rank: row.rank as number,
            createdAt: row.created_at as string,
            updatedAt: row.updated_at as string
        };
    }
}

export default SeasonRepository;