/**
 * 会诊等待博弈推演赛季台 - TypeScript 类型定义
 */

// ============== 基础枚举类型 ==============

/** 会诊紧急程度 */
export type Urgency = 'normal' | 'urgent' | 'emergent';

/** 会诊请求状态 */
export type RequestStatus = 'pending' | 'assigned' | 'in_progress' | 'completed' | 'cancelled' | 'timeout';

/** 会诊响应状态 */
export type ResponseStatus = 'pending' | 'accepted' | 'rejected' | 'completed' | 'cancelled';

/** 科室响应策略类型 */
export type StrategyType = 'aggressive' | 'conservative' | 'balanced';

/** 赛季状态 */
export type SeasonStatus = 'active' | 'completed' | 'archived';

// ============== 科室相关类型 ==============

/** 科室数据模型 */
export interface Department {
    id: string;
    name: string;
    code: string;
    responseSpeed: number;        // 响应速度因子 (0.5-2.0)
    timeoutThreshold: number;     // 超时阈值（分钟）
    strategyType: StrategyType;    // 响应策略
    createdAt: string;
    updatedAt: string;
}

/** 科室配置参数 */
export interface DepartmentConfig {
    baseResponseTime: number;      // 基础响应时间（分钟）
    maxWaitingTime: number;        // 最大等待时间（分钟）
    priorityWeight: number;        // 紧急程度权重
    workloadLimit: number;         // 最大并行处理数
}

// ============== 会诊请求相关类型 ==============

/** 会诊请求数据模型 */
export interface ConsultationRequest {
    id: string;
    patientId: string;
    requestingDeptId: string;     // 申请科室ID
    targetDeptId: string;         // 目标科室ID
    urgency: Urgency;
    estimatedDuration: number;      // 预估时长（分钟）
    requestTime: string;          // ISO 时间字符串
    status: RequestStatus;
    createdAt: string;
    updatedAt: string;
}

/** 会诊请求创建参数 */
export interface CreateConsultationRequest {
    patientId: string;
    requestingDeptId: string;
    targetDeptId: string;
    urgency?: Urgency;
    estimatedDuration?: number;
    requestTime?: string;
}

/** 等待成本计算结果 */
export interface WaitingCost {
    timeCost: number;             // 时间成本
    urgencyMultiplier: number;      // 紧急程度乘数
    totalCost: number;            // 总成本
}

// ============== 会诊响应相关类型 ==============

/** 会诊响应数据模型 */
export interface ConsultationResponse {
    id: string;
    requestId: string;
    deptId: string;
    responseTime: string | null;   // 响应时间
    startTime: string | null;     // 开始时间
    endTime: string | null;       // 结束时间
    actualDuration: number | null; // 实际时长
    waitingTime: number | null;    // 等待时间
    status: ResponseStatus;
    score: number | null;         // 评分
    notes: string | null;
    createdAt: string;
}

/** 响应记录创建参数 */
export interface CreateConsultationResponse {
    requestId: string;
    deptId: string;
    responseTime?: string;
    startTime?: string;
    endTime?: string;
    actualDuration?: number;
    waitingTime?: number;
    status?: ResponseStatus;
    score?: number;
    notes?: string;
}

// ============== 赛季相关类型 ==============

/** 赛季数据模型 */
export interface Season {
    id: string;
    name: string;
    startDate: string;
    endDate: string | null;
    status: SeasonStatus;
    description: string | null;
    createdAt: string;
    updatedAt: string;
}

/** 赛季积分榜数据模型 */
export interface SeasonStanding {
    id: string;
    seasonId: string;
    deptId: string;
    wins: number;                 // 胜场
    draws: number;                // 平场
    losses: number;               // 负场
    goalsFor: number;             // 进球（完成会诊数）
    goalsAgainst: number;         // 失球（超时/拒绝数）
    goalDiff: number;             // 净胜分
    points: number;               // 积分
    rank: number;                 // 排名
    createdAt: string;
    updatedAt: string;
}

/** 赛季创建参数 */
export interface CreateSeason {
    name: string;
    startDate: string;
    endDate?: string;
    description?: string;
}

/** 赛季统计信息 */
export interface SeasonStats {
    totalDepartments: number;
    totalRequests: number;
    completedRequests: number;
    avgWaitingTime: number;
    avgResponseTime: number;
    timeoutRate: number;
    topPerformer: Department | null;
}

// ============== 仿真相关类型 ==============

/** 仿真结果数据模型 */
export interface SimulationResult {
    id: string;
    seasonId: string;
    simulationDate: string;
    totalRequests: number;
    completedRequests: number;
    avgWaitingTime: number;
    avgResponseTime: number;
    timeoutRate: number;
    paretoFront: ParetoPoint[];
    strategyComparison: StrategyComparison;
    rawData: SimulationRawData;
    createdAt: string;
}

/** Pareto 最优解点 */
export interface ParetoPoint {
    waitingTime: number;
    completionRate: number;
    strategy: StrategyType;
    deptId: string;
}

/** 策略对比结果 */
export interface StrategyComparison {
    aggressive: StrategyMetrics;
    conservative: StrategyMetrics;
    balanced: StrategyMetrics;
}

/** 策略指标 */
export interface StrategyMetrics {
    avgWaitingTime: number;
    completionRate: number;
    timeoutRate: number;
    avgScore: number;
}

/** 仿真原始数据 */
export interface SimulationRawData {
    requests: ConsultationRequest[];
    responses: ConsultationResponse[];
    departmentStats: DepartmentStats[];
    eventLog: SimulationEvent[];
}

/** 科室统计 */
export interface DepartmentStats {
    deptId: string;
    totalRequests: number;
    completedRequests: number;
    avgWaitingTime: number;
    avgResponseTime: number;
    timeoutCount: number;
    completionRate: number;
}

/** 仿真事件 */
export interface SimulationEvent {
    type: EventType;
    time: number;                 // 仿真时间（分钟）
    deptId?: string;
    requestId?: string;
    data: Record<string, unknown>;
}

/** 事件类型 */
export type EventType =
    | 'request_created'
    | 'request_assigned'
    | 'response_started'
    | 'response_completed'
    | 'request_timeout'
    | 'strategy_changed';

/** 仿真参数配置 */
export interface SimulationConfig {
    simulationSpeed: number;       // 仿真速度（分钟/秒）
    maxSimulationTime: number;     // 最大仿真时间（分钟）
    enableRealTimeOutput: boolean; // 启用实时输出
    randomSeed?: number;           // 随机种子
}

// ============== 博弈论相关类型 ==============

/** 收益矩阵 */
export interface PayoffMatrix {
    deptId: string;
    strategies: StrategyType[];
    payoffs: number[][];           // 二维收益矩阵
}

/** 博弈玩家 */
export interface GamePlayer {
    deptId: string;
    name: string;
    currentStrategy: StrategyType;
    historicalPayoffs: number[];
    equilibriumReached: boolean;
}

/** 博弈结果 */
export interface GameResult {
    players: GamePlayer[];
    equilibriumStrategies: Map<string, StrategyType>;
    convergenceIteration: number;
    finalPayoffs: Map<string, number>;
}

/** 稳定匹配结果 */
export interface StableMatchingResult {
    matchedPairs: MatchedPair[];
    unmatchedRequests: ConsultationRequest[];
    matchingQuality: number;       // 匹配质量分数
}

/** 匹配对 */
export interface MatchedPair {
    requestId: string;
    deptId: string;
    waitingTime: number;
    priority: number;
}

// ============== 可视化相关类型 ==============

/** 甘特图数据项 */
export interface GanttItem {
    requestId: string;
    deptId: string;
    deptName: string;
    startTime: number;
    endTime: number;
    duration: number;
    status: RequestStatus;
    urgency: Urgency;
}

/** 热力图数据点 */
export interface HeatmapPoint {
    x: string;                    // 源科室
    y: string;                    // 目标科室
    value: number;                // 等待时间/完成率
    count: number;                 // 样本数
}

/** 积分榜条目 */
export interface StandingsEntry {
    rank: number;
    deptId: string;
    deptName: string;
    points: number;
    wins: number;
    draws: number;
    losses: number;
    goalDiff: number;
    recentForm: ('W' | 'D' | 'L')[];
}

/** 直方图数据桶 */
export interface HistogramBucket {
    rangeStart: number;
    rangeEnd: number;
    count: number;
    percentage: number;
}

// ============== API 相关类型 ==============

/** API 响应封装 */
export interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: string;
    timestamp: string;
}

/** 赛季列表响应 */
export interface SeasonsListResponse {
    seasons: Season[];
    total: number;
}

/** 积分榜响应 */
export interface StandingsResponse {
    season: Season;
    standings: SeasonStanding[];
    stats: SeasonStats;
}

/** 仿真请求 */
export interface SimulateRequest {
    seasonId?: string;
    numRequests?: number;
    strategyMix?: StrategyMix;
    config?: Partial<SimulationConfig>;
}

/** 策略配比 */
export interface StrategyMix {
    aggressive: number;            // 0-1
    conservative: number;         // 0-1
    balanced: number;             // 0-1
}

// ============== 数据导入相关类型 ==============

/** HIS 数据适配器接口 */
export interface HisDataAdapter {
    adaptDepartments(data: unknown): Department[];
    adaptConsultationRequests(data: unknown): ConsultationRequest[];
    adaptConsultationResponses(data: unknown): ConsultationResponse[];
}

/** CSV/JSON 导入配置 */
export interface ImportConfig {
    filePath: string;
    fileType: 'csv' | 'json';
    adapter: HisDataAdapter;
    onProgress?: (current: number, total: number) => void;
}

/** 数据验证结果 */
export interface ValidationResult {
    valid: boolean;
    errors: ValidationError[];
    warnings: ValidationWarning[];
}

/** 验证错误 */
export interface ValidationError {
    field: string;
    message: string;
    row?: number;
}

/** 验证警告 */
export interface ValidationWarning {
    field: string;
    message: string;
    row?: number;
}

// ============== 配置相关类型 ==============

/** 博弈参数配置 */
export interface GameTheoryConfig {
    waitingCostPerMinute: number; // 每分钟等待成本
    urgencyMultipliers: Record<Urgency, number>;
    responseReward: number;       // 响应奖励
    timeoutPenalty: number;       // 超时惩罚
    completionBonus: number;     // 完成奖励
}

/** 赛季规则配置 */
export interface SeasonRulesConfig {
    winPoints: number;            // 胜场积分
    drawPoints: number;           // 平局积分
    lossPoints: number;           // 负场积分
    goalsForBonus: number;        // 进球奖励（完成会诊）
    goalsAgainstPenalty: number; // 失球惩罚（超时/拒绝）
}

/** 默认配置 */
export const DEFAULT_GAME_CONFIG: GameTheoryConfig = {
    waitingCostPerMinute: 1.0,
    urgencyMultipliers: {
        emergent: 3.0,
        urgent: 2.0,
        normal: 1.0
    },
    responseReward: 10.0,
    timeoutPenalty: -5.0,
    completionBonus: 15.0
};

export const DEFAULT_SEASON_RULES: SeasonRulesConfig = {
    winPoints: 3,
    drawPoints: 1,
    lossPoints: 0,
    goalsForBonus: 1,
    goalsAgainstPenalty: -1
};
