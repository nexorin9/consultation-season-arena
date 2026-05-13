# Consultation Waiting Game Tournament Dashboard

Models multi-department consultation waiting time distributions as a multi-player game, uses discrete-event simulation to deduce average waiting times under different response strategies, and outputs department-level strategy ranking leaderboards (season-based), allowing the medical affairs office to intuitively compare consultation efficiency just like viewing a football league standings table.

## Core Features

- **Game Theory Modeling**: Models departments as game players, defines utility functions (waiting time cost, response speed gain, consultation completion rate)
- **Discrete-Event Simulation**: Event-driven simulation engine supporting multi-strategy parallel comparison
- **Gale-Shapley Stable Matching**: Optimized consultation assignment based on improved stable matching algorithm
- **Season Leaderboard**: Football league-style design supporting multi-season historical tracking
- **Pareto Frontier Analysis**: Multi-objective optimization showing trade-offs between waiting time and pass-through rate
- **Visualization**: Gantt charts, heatmaps, histograms, standings
- **REST API**: Lightweight API supporting integration with existing systems
- **CLI Tool**: Full command-line interface supporting data import, simulation runs, and report export

## Tech Stack

- **Runtime**: Node.js 20+ (ES2022)
- **Language**: TypeScript 5.3
- **Database**: SQLite (better-sqlite3)
- **CLI**: Commander.js
- **Output Coloring**: Chalk
- **Testing**: Vitest
- **Containerization**: Docker + docker-compose

## Directory Structure

```
consultation-season-arena/
├── src/
│   ├── api/          # REST API server
│   ├── cli/          # CLI command entry
│   ├── config/       # Configuration files (simulation params, game theory params, season rules)
│   ├── data/         # Data loaders and cleaners
│   ├── db/           # SQLite database initialization
│   ├── export/       # CSV/JSON export
│   ├── game/         # Game theory model (utility functions, stable matching)
│   ├── models/       # Data models (departments, consultation requests)
│   ├── reports/      # Text/HTML report generation
│   ├── season/       # Season scoring system
│   ├── sim/          # Simulation engine (event queue, strategy comparison)
│   ├── types/        # TypeScript type definitions
│   ├── utils/        # Utility functions (logging, error handling)
│   └── viz/          # Visualization module (Gantt chart, heatmap, standings)
├── public/           # Web UI static files
├── data/             # Sample data and SQLite database
├── tests/            # Test files
├── package.json
├── tsconfig.json
├── Dockerfile
├── docker-compose.yml
└── USAGE.md          # Detailed usage instructions
```

## Quick Start

### Install Dependencies

```bash
npm install
```

### Build Project

```bash
npm run build
```

### Run Example Simulation

```bash
# Load sample data
npm start -- load --his data/sample-departments.json data/sample-requests.json

# Run simulation
npm start -- simulate --requests data/sample-requests.json --strategies aggressive,conservative,balanced

# View current season standings
npm start -- season view

# Export results
npm start -- export --format csv --output results.csv
```

### Run Tests

```bash
npm test
```

### Docker Deployment

```bash
# Build image
docker build -t consultation-season-arena .

# Run container
docker-compose up
```

## CLI Commands

### `simulate` - Run Simulation

```bash
npm start -- simulate [options]

Options:
  --requests <file>     Consultation request data file (JSON/CSV)
  --strategies <list>   Strategy list, comma-separated (aggressive,conservative,balanced)
  --seasons <n>         Number of simulation seasons (default: 1)
  --output <dir>        Output directory (default: output/)
```

### `season` - Season Management

```bash
# View current standings
npm start -- season view

# Create new season
npm start -- season create

# Reset current season
npm start -- season reset

# View historical seasons
npm start -- season list
```

### `load` - Data Import

```bash
# Import from HIS adapter
npm start -- load --his data/sample-departments.json data/sample-requests.json

# Import CSV files
npm start -- load --csv departments.csv requests.csv

# Import JSON file
npm start -- load --json data.json
```

### `export` - Export Results

```bash
# Export standings
npm start -- export --standings --format csv --output standings.csv

# Export simulation results
npm start -- export --results --format json --output results.json
```

## REST API

Start API server:

```bash
npm start -- api
```

Default port: `http://localhost:3000`

### Endpoints

| Method | Path | Description |
|------|------|------|
| GET | `/api/seasons` | Get all seasons list |
| GET | `/api/standings/:seasonId` | Get standings for specified season |
| POST | `/api/simulate` | Run simulation |
| GET | `/api/gantt/:seasonId` | Get Gantt chart data |

## Architecture Design

### Core Modules

```
┌─────────────────────────────────────────────────────────┐
│                      CLI / API                          │
├─────────────────────────────────────────────────────────┤
│  Data Layer       │  Simulation   │  Presentation      │
│  ├─ Data Loader   │  ├─ Event Queue│  ├─ Gantt Chart   │
│  ├─ HIS Adapter   │  ├─ Sim Engine │  ├─ Heatmap       │
│  └─ Data Cleaner  │  ├─ Strategy   │  ├─ Standings     │
│                   │  │ Comparison  │  └─ Pareto Chart │
│                   │  └─ Result     │                  │
│                   │    Collection  │                   │
├─────────────────────────────────────────────────────────┤
│  Game Theory      │  Season Layer                      │
│  ├─ Utility Func  │  ├─ Scoring System                 │
│  ├─ Game Model    │  └─ Data Persistence              │
│  └─ Stable Matching│                                   │
└─────────────────────────────────────────────────────────┘
```

### Simulation Flow

```mermaid
flowchart TD
    A[Load Data] --> B[Initialize Departments]
    B --> C[Create Simulation Events]
    C --> D{Event Queue Empty?}
    D -->|No| E[Dequeue Next Event]
    E --> F[Process Event]
    F --> G[Update State]
    G --> D
    D -->|Yes| H[Calculate Statistics]
    H --> I[Generate Report]
    I --> J[Update Season Scores]
```

### Gale-Shapley Stable Matching

```mermaid
flowchart LR
    A[Consult Request] --> B[Priority Queue]
    B --> C{Department Acceptable?}
    C -->|Yes| D[Confirm Match]
    C -->|No| E[Add to Waiting List]
    D --> F[Update Matching Table]
    E --> B
```

## Data Format

### Department Data (JSON)

```json
{
  "departments": [
    {
      "id": "D001",
      "name": "Cardiology",
      "staffCount": 10,
      "responseSpeed": 0.8,
      "timeoutThreshold": 30,
      "strategy": "balanced"
    }
  ]
}
```

### Consultation Request (JSON)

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

## Configuration Parameters

### Simulation Parameters (src/config/simulation.ts)

| Parameter | Default | Description |
|------|--------|------|
| `maxSimulationTime` | 480 (8 hours) | Maximum simulation time (minutes) |
| `eventQueueSize` | 10000 | Event queue size |
| `statisticsInterval` | 10 | Statistics interval (minutes) |

### Game Theory Parameters (src/config/game-theory.ts)

| Parameter | Default | Description |
|------|--------|------|
| `waitingCostWeight` | 1.0 | Waiting cost weight |
| `responseSpeedWeight` | 0.5 | Response speed weight |
| `completionRateWeight` | 1.5 | Completion rate weight |

### Season Rules (src/config/season.ts)

| Parameter | Default | Description |
|------|--------|------|
| `winPoints` | 3 | Points for a win |
| `drawPoints` | 1 | Points for a draw |
| `lossPoints` | 0 | Points for a loss |

## FAQ

**Q: Simulation results don't match actual?**
A: Check if the input data format is consistent with your hospital system, especially time formats and urgency definitions.

**Q: API server won't start?**
A: Confirm port 3000 is not in use; you can specify another port via the `--port` parameter.

**Q: How to import HIS data?**
A: Use the `load --his` command; you need to configure field mapping for the HIS adapter first.

## License

MIT

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
