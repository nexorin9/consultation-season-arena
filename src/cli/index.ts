/**
 * CLI 主入口
 * 会诊等待博弈推演赛季台
 */

import { Command } from 'commander';
import chalk from 'chalk';
import { DataLoader } from '../data/loader.js';
import { SimulationEngine, SimulationStatus } from '../sim/simulator.js';
import { SeasonScorer } from '../season/scorer.js';
import { SeasonRepository } from '../season/repository.js';
import { CsvExporter } from '../export/csv-exporter.js';
import { JsonExporter } from '../export/json-exporter.js';
import { DataCleaner } from '../data/cleaner.js';
import { ApiServer, createApiServer } from '../api/server.js';
import { setCurrentLanguage, detectLanguageFromArgs, i18n } from '../i18n/index.js';
import { createProgressBar, progressPresets } from '../utils/progress.js';
import type { Department, ConsultationRequest, SimulationConfig, Season } from '../types/index.js';

// 解析命令行参数以检测语言设置
setCurrentLanguage(detectLanguageFromArgs(process.argv));

const program = new Command();

// 全局数据存储
let currentDepartments: Department[] = [];
let currentRequests: ConsultationRequest[] = [];
let currentSeasonId: string = '';

/**
 * 初始化数据加载
 */
async function initializeData(): Promise<{
  loader: DataLoader;
  departments: Department[];
  requests: ConsultationRequest[];
}> {
  const loader = new DataLoader();
  loader.generateSampleData(5, 50);
  currentDepartments = loader.getDepartments();
  currentRequests = loader.getRequests();

  console.log(chalk.blue('已生成示例数据:'));
  console.log(`  科室数量: ${currentDepartments.length}`);
  console.log(`  会诊请求: ${currentRequests.length}`);

  return { loader, departments: currentDepartments, requests: currentRequests };
}

/**
 * simulate 命令 - 运行仿真
 */
program
  .command('simulate')
  .description('运行会诊等待博弈仿真')
  .option('-d, --departments <number>', '科室数量', '5')
  .option('-r, --requests <number>', '会诊请求数量', '50')
  .option('-s, --speed <number>', '仿真速度（分钟/秒）', '60')
  .option('-m, --max-time <number>', '最大仿真时间（分钟）', '1440')
  .option('-o, --output <path>', '输出文件路径')
  .option('--no-color', '禁用颜色输出')
  .action(async (options) => {
    try {
      console.log(chalk.blue('\n=== 会诊等待博弈仿真 ===\n'));

      // 加载数据
      const { departments, requests } = await initializeData();

      // 配置仿真参数
      const config: Partial<SimulationConfig> = {
        simulationSpeed: parseInt(options.speed),
        maxSimulationTime: parseInt(options.maxTime),
        enableRealTimeOutput: true
      };

      console.log(chalk.gray(`\n仿真配置:`));
      console.log(`  速度: ${config.simulationSpeed} 分钟/秒`);
      console.log(`  最大时间: ${config.maxSimulationTime} 分钟`);

      // 创建仿真引擎
      const engine = new SimulationEngine(departments, requests, {
        speed: config.simulationSpeed!,
        maxTime: config.maxSimulationTime!,
        enableRealTimeOutput: config.enableRealTimeOutput
      });

      // 运行仿真
      console.log(chalk.yellow('\n正在运行仿真...\n'));

      const progressBar = progressPresets.simulation(config.maxSimulationTime!);
      progressBar.start();

      const result = await engine.run((progress) => {
        progressBar.update(progress);
      });

      progressBar.stop();

      console.log(chalk.green('\n\n=== 仿真完成 ===\n'));
      console.log(chalk.white(`  总请求数: ${result.totalRequests}`));
      console.log(chalk.white(`  完成数: ${result.completedRequests}`));
      console.log(chalk.white(`  平均等待时间: ${result.avgWaitingTime.toFixed(2)} 分钟`));
      console.log(chalk.white(`  超时率: ${(result.timeoutRate * 100).toFixed(2)}%`));

      // 显示 Pareto 前沿
      if (result.paretoFront.length > 0) {
        console.log(chalk.blue('\n=== Pareto 前沿 ==='));
        for (const point of result.paretoFront) {
          const dept = departments.find(d => d.id === point.deptId);
          console.log(`  ${dept?.name || point.deptId}: 等待 ${point.waitingTime.toFixed(1)} 分钟, 完成率 ${(point.completionRate * 100).toFixed(1)}%`);
        }
      }

      // 导出结果
      if (options.output) {
        const jsonExporter = new JsonExporter();
        await jsonExporter.exportSimulationResult(result, options.output);
        console.log(chalk.green(`\n结果已导出到: ${options.output}`));
      }

    } catch (error) {
      console.error(chalk.red('\n仿真失败:'), error);
      process.exit(1);
    }
  });

/**
 * season 命令 - 赛季管理
 */
program
  .command('season')
  .description('管理会诊赛季')
  .argument('<action>', '操作: create, list, view, reset')
  .option('-n, --name <name>', '赛季名称')
  .option('-i, --id <id>', '赛季ID')
  .action(async (action, options) => {
    try {
      const repository = new SeasonRepository();

      switch (action) {
        case 'create': {
          const name = options.name || `赛季 ${new Date().toISOString().split('T')[0]}`;
          const season = await repository.createSeason({
            name,
            startDate: new Date().toISOString(),
            description: '自动创建的赛季'
          });
          currentSeasonId = season.id;
          console.log(chalk.green(`\n赛季创建成功: ${season.id}`));
          console.log(`  名称: ${season.name}`);
          console.log(`  开始日期: ${season.startDate}`);
          break;
        }

        case 'list': {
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
          break;
        }

        case 'view': {
          const seasonId = options.id || currentSeasonId;
          if (!seasonId) {
            console.error(chalk.red('\n请指定赛季ID: --id <id>'));
            process.exit(1);
          }
          const season = await repository.getSeason(seasonId);
          if (!season) {
            console.error(chalk.red(`\n赛季不存在: ${seasonId}`));
            process.exit(1);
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
          break;
        }

        case 'reset': {
          const seasonId = options.id || currentSeasonId;
          if (!seasonId) {
            console.error(chalk.red('\n请指定赛季ID: --id <id>'));
            process.exit(1);
          }
          await repository.resetSeason(seasonId);
          console.log(chalk.green(`\n赛季已重置: ${seasonId}`));
          break;
        }

        default:
          console.error(chalk.red(`\n未知操作: ${action}`));
          console.log('可用操作: create, list, view, reset');
          process.exit(1);
      }

    } catch (error) {
      console.error(chalk.red('\n赛季操作失败:'), error);
      process.exit(1);
    }
  });

/**
 * load 命令 - 导入数据
 */
program
  .command('load')
  .description('从文件导入数据')
  .argument('<file>', '数据文件路径')
  .option('-t, --type <type>', '数据类型: departments, requests, responses, auto', 'auto')
  .action(async (file, options) => {
    try {
      console.log(chalk.blue(`\n正在加载数据: ${file}`));

      const loader = new DataLoader();
      await loader.loadFile(file);

      const type = options.type === 'auto' ? undefined : options.type;

      if (!type || type === 'departments') {
        currentDepartments = loader.getDepartments();
        console.log(chalk.green(`  科室: ${currentDepartments.length} 条`));
      }

      if (!type || type === 'requests') {
        currentRequests = loader.getRequests();
        console.log(chalk.green(`  会诊请求: ${currentRequests.length} 条`));
      }

      console.log(chalk.green('\n数据加载完成'));

    } catch (error) {
      console.error(chalk.red('\n数据加载失败:'), error);
      process.exit(1);
    }
  });

/**
 * export 命令 - 导出数据
 */
program
  .command('export')
  .description('导出仿真结果')
  .argument('<type>', '导出类型: standings, results, gantt')
  .argument('<file>', '输出文件路径')
  .option('-f, --format <format>', '格式: csv, json', 'csv')
  .option('-s, --season <id>', '赛季ID')
  .action(async (type, file, options) => {
    try {
      console.log(chalk.blue(`\n正在导出 ${type} 到 ${file}`));

      const repository = new SeasonRepository();
      const seasonId = options.season || currentSeasonId;

      if (type === 'standings') {
        if (!seasonId) {
          console.error(chalk.red('\n请先指定赛季ID: --season <id>'));
          process.exit(1);
        }

        const standings = await repository.getSeasonStandings(seasonId);

        if (options.format === 'json') {
          const exporter = new JsonExporter();
          await exporter.exportStandings(standings, file);
        } else {
          const exporter = new CsvExporter();
          await exporter.exportStandings(standings, file);
        }

        console.log(chalk.green(`\n积分榜已导出到: ${file}`));

      } else if (type === 'results') {
        console.log(chalk.yellow('\n请先运行仿真，使用 --output 指定输出路径'));

      } else if (type === 'gantt') {
        console.log(chalk.yellow('\n甘特图数据导出需要先运行仿真'));

      } else {
        console.error(chalk.red(`\n未知导出类型: ${type}`));
        process.exit(1);
      }

    } catch (error) {
      console.error(chalk.red('\n导出失败:'), error);
      process.exit(1);
    }
  });

/**
 * 排行榜命令 - 显示当前积分榜
 */
program
  .command('standings')
  .description('显示赛季积分榜')
  .option('-s, --season <id>', '赛季ID')
  .option('--top <n>', '显示前N名', '10')
  .action(async (options) => {
    try {
      const repository = new SeasonRepository();
      const seasonId = options.season || currentSeasonId;

      if (!seasonId) {
        console.error(chalk.red('\n请先指定赛季ID: --season <id>'));
        process.exit(1);
      }

      const standings = await repository.getSeasonStandings(seasonId);

      if (standings.length === 0) {
        console.log(chalk.yellow('\n暂无积分数据'));
        return;
      }

      const scorer = new SeasonScorer();
      const ranked = scorer.calculateRankings(standings);
      const top = Math.min(parseInt(options.top), ranked.length);

      console.log(chalk.blue('\n=== 积分榜 ===\n'));
      console.log(chalk.gray('  排名  科室            积分  胜  平  负  净胜'));
      console.log(chalk.gray('  '.padEnd(50, '-')));

      for (let i = 0; i < top; i++) {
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

    } catch (error) {
      console.error(chalk.red('\n获取积分榜失败:'), error);
      process.exit(1);
    }
  });

/**
 * 清理命令 - 清理脏数据
 */
program
  .command('clean')
  .description('清理数据中的重复和无效记录')
  .option('--duplicates', '删除重复记录')
  .option('--incomplete', '删除不完整记录')
  .action(async (options) => {
    try {
      console.log(chalk.blue('\n=== 数据清理 ===\n'));

      const cleaner = new DataCleaner();

      if (options.duplicates) {
        const deptCount = currentDepartments.length;
        currentDepartments = cleaner.removeDuplicateDepartments(currentDepartments);
        console.log(chalk.green(`  科室: ${deptCount} -> ${currentDepartments.length} (删除 ${deptCount - currentDepartments.length} 重复)`));
      }

      if (options.incomplete) {
        const reqCount = currentRequests.length;
        currentRequests = cleaner.removeIncompleteRequests(currentRequests);
        console.log(chalk.green(`  请求: ${reqCount} -> ${currentRequests.length} (删除 ${reqCount - currentRequests.length} 不完整)`));
      }

      console.log(chalk.green('\n清理完成'));

    } catch (error) {
      console.error(chalk.red('\n清理失败:'), error);
      process.exit(1);
    }
  });

/**
 * api 命令 - 启动 API 服务器
 */
program
  .command('api')
  .description('启动 REST API 服务器')
  .option('-p, --port <port>', '端口号', '3000')
  .option('-h, --host <host>', '主机地址', '0.0.0.0')
  .action(async (options) => {
    try {
      const port = parseInt(options.port);
      const host = options.host;

      console.log(chalk.blue('\n=== 启动 API 服务器 ===\n'));
      console.log(chalk.gray(`  端口: ${port}`));
      console.log(chalk.gray(`  主机: ${host}`));
      console.log(chalk.gray('\n可用端点:'));
      console.log(chalk.cyan('  GET  /api/health          - 健康检查'));
      console.log(chalk.cyan('  GET  /api/seasons         - 查询赛季列表'));
      console.log(chalk.cyan('  GET  /api/seasons/:id     - 查询单个赛季'));
      console.log(chalk.cyan('  GET  /api/standings/:id   - 查询积分榜'));
      console.log(chalk.cyan('  POST /api/simulate         - 运行仿真'));
      console.log(chalk.cyan('  GET  /api/gantt/:id       - 获取甘特图数据'));
      console.log();

      const server = createApiServer({ port, host });
      await server.start();

      console.log(chalk.green('\nAPI 服务器已启动，按 Ctrl+C 停止\n'));

    } catch (error) {
      console.error(chalk.red('\nAPI 服务器启动失败:'), error);
      process.exit(1);
    }
  });

// 解析命令行参数前先应用语言设置
program.hook('preAction', (thisCommand) => {
  const langOption = thisCommand.opts().lang;
  if (langOption === 'en' || langOption === 'english') {
    setCurrentLanguage('en');
  } else {
    setCurrentLanguage('zh');
  }
});

// 配置全局选项
program
  .name('consultation-season-arena')
  .description('会诊等待博弈推演赛季台 - 将多科室会诊的等待时间分布建模为多玩家博弈游戏')
  .version('1.0.0')
  .option('-l, --lang <lang>', '语言 / Language (zh/en)', 'zh');

// 解析命令行参数
program.parse();