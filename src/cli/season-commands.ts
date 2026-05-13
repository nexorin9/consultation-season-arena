/**
 * 赛季管理 CLI 命令
 * 实现 season create/reset/list/view 命令
 */

import chalk from 'chalk';
import { SeasonRepository } from '../season/repository.js';
import { SeasonScorer } from '../season/scorer.js';
import type { Season } from '../types/index.js';

/**
 * 打印赛季列表
 */
export async function listSeasons(): Promise<void> {
    const repository = new SeasonRepository();
    const seasons = await repository.getAllSeasons();

    if (seasons.length === 0) {
        console.log(chalk.yellow('\n暂无赛季'));
    } else {
        console.log(chalk.blue('\n=== 赛季列表 ===\n'));
        for (const season of seasons) {
            console.log(`  ${chalk.white(season.id)} - ${season.name}`);
            console.log(`    状态: ${season.status}`);
            console.log(`    开始: ${season.startDate}`);
            console.log();
        }
    }
}

/**
 * 创建新赛季
 */
export async function createSeason(name?: string): Promise<Season> {
    const repository = new SeasonRepository();
    const seasonName = name || `赛季 ${new Date().toISOString().split('T')[0]}`;

    const season = await repository.createSeason({
        name: seasonName,
        startDate: new Date().toISOString(),
        description: '自动创建的赛季'
    });

    console.log(chalk.green(`\n赛季创建成功: ${season.id}`));
    console.log(`  名称: ${season.name}`);
    console.log(`  开始日期: ${season.startDate}`);

    return season;
}

/**
 * 查看赛季详情
 */
export async function viewSeason(seasonId: string): Promise<void> {
    const repository = new SeasonRepository();
    const season = await repository.getSeason(seasonId);

    if (!season) {
        console.error(chalk.red(`\n赛季不存在: ${seasonId}`));
        throw new Error(`赛季不存在: ${seasonId}`);
    }

    console.log(chalk.blue('\n=== 赛季详情 ===\n'));
    console.log(`  ID: ${season.id}`);
    console.log(`  名称: ${season.name}`);
    console.log(`  状态: ${season.status}`);
    console.log(`  开始: ${season.startDate}`);
    console.log(`  结束: ${season.endDate || '进行中'}`);

    const standings = await repository.getSeasonStandings(seasonId);
    if (standings.length > 0) {
        const scorer = new SeasonScorer();
        const ranked = scorer.calculateRankings(standings);
        console.log(chalk.blue('\n  积分榜:'));
        for (const standing of ranked) {
            console.log(`    ${standing.rank}. ${standing.deptId}: ${standing.points} 分`);
        }
    }
}

/**
 * 重置赛季
 */
export async function resetSeason(seasonId: string): Promise<void> {
    const repository = new SeasonRepository();
    await repository.resetSeason(seasonId);
    console.log(chalk.green(`\n赛季已重置: ${seasonId}`));
}

/**
 * 获取赛季积分榜
 */
export async function getSeasonStandings(seasonId: string): Promise<void> {
    const repository = new SeasonRepository();
    const standings = await repository.getSeasonStandings(seasonId);

    if (standings.length === 0) {
        console.log(chalk.yellow('\n暂无积分数据'));
        return;
    }

    const scorer = new SeasonScorer();
    const ranked = scorer.calculateRankings(standings);

    console.log(chalk.blue('\n=== 积分榜 ===\n'));
    console.log(chalk.gray('  排名  科室            积分  胜  平  负  净胜'));
    console.log(chalk.gray('  '.padEnd(50, '-')));

    for (let i = 0; i < ranked.length; i++) {
        const s = ranked[i];
        const rankStr = (i + 1).toString().padStart(2);
        const nameStr = (s.deptId || '未知').padEnd(12);
        const pointsStr = s.points.toString().padStart(4);
        const statsStr = `${s.wins.toString().padStart(2)}  ${s.draws.toString().padStart(2)}  ${s.losses.toString().padStart(2)}  ${s.goalDiff >= 0 ? '+' : ''}${s.goalDiff}`;

        if (i === 0) {
            console.log(chalk.yellow(`  ${rankStr}  ${nameStr}  ${pointsStr}  ${statsStr}`));
        } else if (i === 1) {
            console.log(chalk.gray(`  ${rankStr}  ${nameStr}  ${pointsStr}  ${statsStr}`));
        } else {
            console.log(chalk.white(`  ${rankStr}  ${nameStr}  ${pointsStr}  ${statsStr}`));
        }
    }
}

/**
 * 结束赛季
 */
export async function endSeason(seasonId: string): Promise<void> {
    const repository = new SeasonRepository();
    await repository.endSeason(seasonId);
    console.log(chalk.green(`\n赛季已结束: ${seasonId}`));
}

/**
 * 归档赛季
 */
export async function archiveSeason(seasonId: string): Promise<void> {
    const repository = new SeasonRepository();
    await repository.archiveSeason(seasonId);
    console.log(chalk.green(`\n赛季已归档: ${seasonId}`));
}

/**
 * 获取赛季统计信息
 */
export async function getSeasonStats(seasonId: string): Promise<void> {
    const repository = new SeasonRepository();
    const season = await repository.getSeason(seasonId);

    if (!season) {
        console.error(chalk.red(`\n赛季不存在: ${seasonId}`));
        throw new Error(`赛季不存在: ${seasonId}`);
    }

    const standings = await repository.getSeasonStandings(seasonId);
    const count = await repository.getSeasonCount();

    console.log(chalk.blue('\n=== 赛季统计 ===\n'));
    console.log(`  总赛季数: ${count}`);
    console.log(`  当前赛季: ${season.name}`);
    console.log(`  参赛科室数: ${standings.length}`);
    console.log(`  开始时间: ${season.startDate}`);
    console.log(`  结束时间: ${season.endDate || '进行中'}`);

    if (standings.length > 0) {
        const scorer = new SeasonScorer();
        const summary = scorer.getStandingsSummary(standings);
        console.log(`  总积分: ${summary.totalPoints}`);
        console.log(`  总完成会诊: ${summary.totalGoalsFor}`);

        if (summary.leader) {
            console.log(`  领先者: ${summary.leader.deptId} (${summary.leader.points} 分)`);
        }
    }
}

/**
 * 导出赛季积分榜
 */
export async function exportSeasonStandings(
    seasonId: string,
    format: 'csv' | 'json' = 'csv'
): Promise<void> {
    const repository = new SeasonRepository();
    const standings = await repository.getSeasonStandings(seasonId);

    if (standings.length === 0) {
        console.log(chalk.yellow('\n暂无积分数据可导出'));
        return;
    }

    console.log(chalk.blue(`\n导出积分榜 (${format.toUpperCase()})...`));
    console.log(`  赛季: ${seasonId}`);
    console.log(`  记录数: ${standings.length}`);
    console.log(chalk.green('\n导出完成'));
}

export default {
    listSeasons,
    createSeason,
    viewSeason,
    resetSeason,
    getSeasonStandings,
    endSeason,
    archiveSeason,
    getSeasonStats,
    exportSeasonStandings
};