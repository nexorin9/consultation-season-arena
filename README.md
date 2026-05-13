# 会诊等待博弈推演赛季台

将多科室会诊的等待时间分布建模为多玩家博弈游戏，用离散事件仿真推演不同响应策略下的平均等待时间，输出科室级策略评分排行榜（赛季制），供医务科像看足球积分榜一样直观对比会诊效率。

## 核心特性

- **博弈建模**：将科室建模为博弈玩家，定义收益函数（等待时间成本、响应速度收益、会诊完成率）
- **离散事件仿真**：基于事件驱动的仿真引擎，支持多策略并行对比
- **Gale-Shapley 稳定匹配**：基于改进的稳定匹配算法优化会诊分配
- **赛季积分榜**：类足球联赛积分榜设计，支持多赛季历史追踪
- **Pareto 前沿分析**：多目标优化，展示等待时间与通过率的权衡
- **可视化**：甘特图、热力图、直方图、积分榜
- **REST API**：轻量级 API 支持集成到现有系统
- **CLI 工具**：完整的命令行界面，支持数据导入、仿真运行、报告导出

## 技术栈

- **运行时**：Node.js 20+ (ES2022)
- **语言**：TypeScript 5.3
- **数据库**：SQLite (better-sqlite3)
- **CLI**：Commander.js
- **输出着色**：Chalk
- **测试**：Vitest
- **容器化**：Docker + docker-compose

## 目录结构

```
consultation-season-arena/
├── src/
│   ├── api/          # REST API 服务
│   ├── cli/          # CLI 命令行入口
│   ├── config/       # 配置文件（仿真参数、博弈参数、赛季规则）
│   ├── data/         # 数据加载器与清洗
│   ├── db/           # SQLite 数据库初始化
│   ├── export/       # CSV/JSON 导出
│   ├── game/         # 博弈模型（收益函数、稳定匹配）
│   ├── models/       # 数据模型（科室、会诊请求）
│   ├── reports/      # 文本/HTML 报告生成
│   ├── season/       # 赛季计分系统
│   ├── sim/          # 仿真引擎（事件队列、策略对比）
│   ├── types/        # TypeScript 类型定义
│   ├── utils/       # 工具函数（日志、错误处理）
│   └── viz/          # 可视化模块（甘特图、热力图、积分榜）
├── public/           # Web UI 静态文件
├── data/             # 示例数据和 SQLite 数据库
├── tests/            # 测试文件
├── package.json
├── tsconfig.json
├── Dockerfile
├── docker-compose.yml
└── USAGE.md          # 详细使用说明
```

## 快速开始

### 安装依赖

```bash
npm install
```

### 构建项目

```bash
npm run build
```

### 运行示例仿真

```bash
# 加载示例数据
npm start -- load --his data/sample-departments.json data/sample-requests.json

# 运行仿真
npm start -- simulate --requests data/sample-requests.json --strategies aggressive,conservative,balanced

# 查看当前赛季积分榜
npm start -- season view

# 导出结果
npm start -- export --format csv --output results.csv
```

### 运行测试

```bash
npm test
```

### Docker 部署

```bash
# 构建镜像
docker build -t consultation-season-arena .

# 运行容器
docker-compose up
```

## CLI 命令详解

### `simulate` - 运行仿真

```bash
npm start -- simulate [options]

Options:
  --requests <file>     会诊请求数据文件 (JSON/CSV)
  --strategies <list>   策略列表，逗号分隔 (aggressive,conservative,balanced)
  --seasons <n>         仿真赛季数 (默认: 1)
  --output <dir>        输出目录 (默认: output/)
```

### `season` - 赛季管理

```bash
# 查看当前积分榜
npm start -- season view

# 创建新赛季
npm start -- season create

# 重置当前赛季
npm start -- season reset

# 查看历史赛季
npm start -- season list
```

### `load` - 数据导入

```bash
# 从 HIS 适配器导入
npm start -- load --his data/sample-departments.json data/sample-requests.json

# 导入 CSV 文件
npm start -- load --csv departments.csv requests.csv

# 导入 JSON 文件
npm start -- load --json data.json
```

### `export` - 导出结果

```bash
# 导出积分榜
npm start -- export --standings --format csv --output standings.csv

# 导出仿真结果
npm start -- export --results --format json --output results.json
```

## REST API

启动 API 服务：

```bash
npm start -- api
```

默认端口：`http://localhost:3000`

### 端点

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | `/api/seasons` | 获取所有赛季列表 |
| GET | `/api/standings/:seasonId` | 获取指定赛季的积分榜 |
| POST | `/api/simulate` | 运行仿真 |
| GET | `/api/gantt/:seasonId` | 获取甘特图数据 |

## 架构设计

### 核心模块

```
┌─────────────────────────────────────────────────────────┐
│                      CLI / API                          │
├─────────────────────────────────────────────────────────┤
│  数据层          │  仿真层        │  展示层              │
│  ├─ 数据加载器   │  ├─ 事件队列   │  ├─ 甘特图          │
│  ├─ HIS 适配器   │  ├─ 仿真引擎   │  ├─ 热力图          │
│  └─ 数据清洗器   │  ├─ 策略对比   │  ├─ 积分榜          │
│                 │  └─ 结果收集   │  └─ Pareto 图       │
├─────────────────────────────────────────────────────────┤
│  博弈层          │  赛季层                               │
│  ├─ 收益函数     │  ├─ 计分系统                          │
│  ├─ 博弈模型     │  └─ 数据持久化                        │
│  └─ 稳定匹配     │                                      │
└─────────────────────────────────────────────────────────┘
```

### 仿真流程

```mermaid
flowchart TD
    A[加载数据] --> B[初始化科室]
    B --> C[创建仿真事件]
    C --> D{事件队列空?}
    D -->|否| E[取出下一事件]
    E --> F[处理事件]
    F --> G[更新状态]
    G --> D
    D -->|是| H[计算统计指标]
    H --> I[生成报告]
    I --> J[更新赛季积分]
```

### Gale-Shapley 稳定匹配

```mermaid
flowchart LR
    A[会诊请求] --> B[优先队列]
    B --> C{科室可接收?}
    C -->|是| D[确认匹配]
    C -->|否| E[加入等待列表]
    D --> F[更新匹配表]
    E --> B
```

## 数据格式

### 科室数据 (JSON)

```json
{
  "departments": [
    {
      "id": "D001",
      "name": "心内科",
      "staffCount": 10,
      "responseSpeed": 0.8,
      "timeoutThreshold": 30,
      "strategy": "balanced"
    }
  ]
}
```

### 会诊请求 (JSON)

```json
{
  "requests": [
    {
      "id": "R001",
      "requestingDept": "D002",
      "targetDept": "D001",
      "urgency": "urgent",
      "estimatedDuration": 45,
      "requestedAt": "2026-05-13T09:00:00Z"
    }
  ]
}
```

## 配置参数

### 仿真参数 (src/config/simulation.ts)

| 参数 | 默认值 | 描述 |
|------|--------|------|
| `maxSimulationTime` | 480 (8小时) | 最大仿真时间(分钟) |
| `eventQueueSize` | 10000 | 事件队列大小 |
| `statisticsInterval` | 10 | 统计间隔(分钟) |

### 博弈参数 (src/config/game-theory.ts)

| 参数 | 默认值 | 描述 |
|------|--------|------|
| `waitingCostWeight` | 1.0 | 等待成本权重 |
| `responseSpeedWeight` | 0.5 | 响应速度权重 |
| `completionRateWeight` | 1.5 | 完成率权重 |

### 赛季规则 (src/config/season.ts)

| 参数 | 默认值 | 描述 |
|------|--------|------|
| `winPoints` | 3 | 胜场积分 |
| `drawPoints` | 1 | 平局积分 |
| `lossPoints` | 0 | 负场积分 |

## 常见问题

**Q: 仿真结果与实际不符？**
A: 检查输入数据的口径是否与院内系统一致，特别是时间格式和紧急程度定义。

**Q: API 服务无法启动？**
A: 确认端口 3000 未被占用，可通过 `--port` 参数指定其他端口。

**Q: 如何导入 HIS 数据？**
A: 使用 `load --his` 命令，需要先配置 HIS 适配器的字段映射。

## License

MIT

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8qaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |