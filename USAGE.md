# 使用指南 - 会诊等待博弈推演赛季台

## 概述

会诊等待博弈推演赛季台是一个将多科室会诊的等待时间分布建模为多玩家博弈游戏的仿真系统。用赛季积分榜的方式展示各科室会诊效率，供医务科直观对比会诊质量。

## 安装

```bash
# 安装依赖
npm install

# 构建 TypeScript
npm run build
```

## 快速开始

```bash
# 生成示例数据并运行仿真
npm run start -- simulate

# 查看帮助
npm run start -- --help
```

## 命令详解

### simulate - 运行仿真

```bash
# 基本用法
node dist/cli/index.js simulate

# 指定参数
node dist/cli/index.js simulate -d 10 -r 100 -s 30 -m 2880

# 导出结果到文件
node dist/cli/index.js simulate -d 10 -r 100 --output results.json
```

**参数说明：**

| 参数 | 简写 | 默认值 | 说明 |
|------|------|--------|------|
| --departments &lt;number&gt; | -d | 5 | 参与会诊的科室数量 |
| --requests &lt;number&gt; | -r | 50 | 会诊请求总数 |
| --speed &lt;number&gt; | -s | 60 | 仿真速度（分钟/秒） |
| --max-time &lt;number&gt; | -m | 1440 | 最大仿真时间（分钟） |
| --output &lt;path&gt; | -o | - | 结果输出文件路径 |
| --no-color | - | - | 禁用彩色输出 |

### season - 赛季管理

```bash
# 创建新赛季
node dist/cli/index.js season create --name "2024Q1赛季"

# 查看所有赛季
node dist/cli/index.js season list

# 查看赛季详情
node dist/cli/index.js season view --id <season-id>

# 重置赛季
node dist/cli/index.js season reset --id <season-id>
```

### standings - 积分榜

```bash
# 查看当前赛季积分榜
node dist/cli/index.js standings --season <season-id>

# 显示前10名
node dist/cli/index.js standings --season <season-id> --top 10
```

### load - 导入数据

```bash
# 自动识别文件类型
node dist/cli/index.js load ./data/departments.json

# 指定数据类型
node dist/cli/index.js load ./data/departments.json --type departments
node dist/cli/index.js load ./data/requests.json --type requests
```

**支持格式：** JSON、CSV

### export - 导出数据

```bash
# 导出积分榜为 CSV
node dist/cli/index.js export standings ./standings.csv --season <season-id>

# 导出积分榜为 JSON
node dist/cli/index.js export standings ./standings.json --season <season-id> --format json
```

### clean - 数据清理

```bash
# 删除重复记录
node dist/cli/index.js clean --duplicates

# 删除不完整记录
node dist/cli/index.js clean --incomplete

# 同时执行两种清理
node dist/cli/index.js clean --duplicates --incomplete
```

### api - API 服务器

```bash
# 启动 API 服务器（默认端口 3000）
node dist/cli/index.js api

# 指定端口和主机
node dist/cli/index.js api --port 8080 --host 127.0.0.1
```

**API 端点：**

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/health | 健康检查 |
| GET | /api/seasons | 获取赛季列表 |
| GET | /api/seasons/:id | 获取单个赛季详情 |
| GET | /api/standings/:id | 获取积分榜 |
| POST | /api/simulate | 运行仿真 |
| GET | /api/gantt/:id | 获取甘特图数据 |

## 配置文件

项目根目录的 `.env.example` 包含环境变量模板：

```bash
# 仿真速度（分钟/秒）
SIMULATION_SPEED=60

# 最大仿真时间（分钟）
MAX_SIMULATION_TIME=1440

# 数据库路径
DATABASE_PATH=./data/consultation.db

# API 服务器端口
API_PORT=3000
API_HOST=0.0.0.0
```

复制为 `.env` 后根据需要修改。

## 输出示例

### 仿真结果

```
=== 会诊等待博弈仿真 ===

已生成示例数据:
  科室数量: 5
  会诊请求: 50

仿真配置:
  速度: 60 分钟/秒
  最大时间: 1440 分钟

正在运行仿真...

=== 仿真完成 ===

  总请求数: 50
  完成数: 48
  平均等待时间: 35.23 分钟
  超时率: 4.00%

=== Pareto 前沿 ===
  心内科: 等待 28.5 分钟, 完成率 96.0%
  呼吸科: 等待 32.1 分钟, 完成率 94.0%
  消化科: 等待 38.7 分钟, 完成率 90.0%
```

### 积分榜

```
=== 积分榜 ===

  排名  科室            积分  胜  平  负  净胜
  --------------------------------------------------
   1   心内科           18    6   0   1   +5
   2   呼吸科           15    5   0   2   +3
   3   消化科           12    4   0   3   +1
   4   神经科            6    2   0   4   -2
   5   内分泌科          3    1   0   5   -7
```

## 常见问题

### Q: 仿真运行缓慢怎么办？
A: 调整 `-s` 参数增加仿真速度，例如 `-s 360` 表示每秒模拟6分钟。

### Q: 如何导出历史赛季数据？
A: 使用 `season list` 查看所有赛季，然后用 `export standings` 导出特定赛季的积分榜。

### Q: 数据导入支持哪些格式？
A: 目前支持 JSON 和 CSV 格式。JSON 文件需符合项目定义的数据模型结构。

### Q: API 服务器如何配置 HTTPS？
A: 当前版本 API 服务器不支持 HTTPS，可通过 Nginx 反向代理实现。

## 算法说明

### 博弈模型

系统将每个科室建模为博弈玩家，收益函数考虑：
- **等待时间成本**：患者等待时间越长，成本越高
- **响应速度收益**：快速响应会诊请求获得奖励
- **会诊完成率**：成功完成的会诊数量

### 稳定匹配

采用 Gale-Shapley 算法的改进版本进行会诊分配，确保：
- 每个请求都能找到最优科室
- 匹配结果具有稳定性（不存在双方都更偏好对方的匹配）

### 赛季计分

采用标准胜平负计分：
- 胜利：3分
- 平局：1分
- 失败：0分

同分时按净胜分、进球数排序。