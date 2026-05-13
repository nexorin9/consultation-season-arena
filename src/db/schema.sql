-- 科室表
CREATE TABLE IF NOT EXISTS departments (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    code TEXT UNIQUE NOT NULL,
    response_speed REAL DEFAULT 1.0,
    timeout_threshold INTEGER DEFAULT 30,
    strategy_type TEXT DEFAULT 'balanced',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- 会诊请求表
CREATE TABLE IF NOT EXISTS consultation_requests (
    id TEXT PRIMARY KEY,
    patient_id TEXT NOT NULL,
    requesting_dept_id TEXT NOT NULL,
    target_dept_id TEXT NOT NULL,
    urgency TEXT CHECK(urgency IN ('normal', 'urgent', ' emergent')) DEFAULT 'normal',
    estimated_duration INTEGER DEFAULT 30,
    request_time TEXT NOT NULL,
    status TEXT CHECK(status IN ('pending', 'assigned', 'in_progress', 'completed', 'cancelled', 'timeout')) DEFAULT 'pending',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (requesting_dept_id) REFERENCES departments(id),
    FOREIGN KEY (target_dept_id) REFERENCES departments(id)
);

-- 会诊响应表
CREATE TABLE IF NOT EXISTS consultation_responses (
    id TEXT PRIMARY KEY,
    request_id TEXT NOT NULL,
    dept_id TEXT NOT NULL,
    response_time TEXT,
    start_time TEXT,
    end_time TEXT,
    actual_duration INTEGER,
    waiting_time INTEGER,
    status TEXT CHECK(status IN ('pending', 'accepted', 'rejected', 'completed', 'cancelled')) DEFAULT 'pending',
    score REAL,
    notes TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (request_id) REFERENCES consultation_requests(id),
    FOREIGN KEY (dept_id) REFERENCES departments(id)
);

-- 赛季积分表
CREATE TABLE IF NOT EXISTS season_standings (
    id TEXT PRIMARY KEY,
    season_id TEXT NOT NULL,
    dept_id TEXT NOT NULL,
    wins INTEGER DEFAULT 0,
    draws INTEGER DEFAULT 0,
    losses INTEGER DEFAULT 0,
    goals_for INTEGER DEFAULT 0,
    goals_against INTEGER DEFAULT 0,
    goal_diff INTEGER DEFAULT 0,
    points INTEGER DEFAULT 0,
    rank INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (season_id) REFERENCES seasons(id),
    FOREIGN KEY (dept_id) REFERENCES departments(id),
    UNIQUE(season_id, dept_id)
);

-- 赛季表
CREATE TABLE IF NOT EXISTS seasons (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT,
    status TEXT CHECK(status IN ('active', 'completed', 'archived')) DEFAULT 'active',
    description TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- 仿真结果表
CREATE TABLE IF NOT EXISTS simulation_results (
    id TEXT PRIMARY KEY,
    season_id TEXT NOT NULL,
    simulation_date TEXT NOT NULL,
    total_requests INTEGER DEFAULT 0,
    completed_requests INTEGER DEFAULT 0,
    avg_waiting_time REAL DEFAULT 0,
    avg_response_time REAL DEFAULT 0,
    timeout_rate REAL DEFAULT 0,
    pareto_front TEXT,
    strategy_comparison TEXT,
    raw_data TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (season_id) REFERENCES seasons(id)
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_requests_status ON consultation_requests(status);
CREATE INDEX IF NOT EXISTS idx_requests_target ON consultation_requests(target_dept_id);
CREATE INDEX IF NOT EXISTS idx_requests_time ON consultation_requests(request_time);
CREATE INDEX IF NOT EXISTS idx_responses_request ON consultation_responses(request_id);
CREATE INDEX IF NOT EXISTS idx_standings_season ON season_standings(season_id);
CREATE INDEX IF NOT EXISTS idx_sim_results_season ON simulation_results(season_id);