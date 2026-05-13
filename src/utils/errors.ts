/**
 * 自定义错误类和验证工具
 */

import type {
    Department,
    ConsultationRequest,
    ConsultationResponse,
    ValidationResult,
    ValidationError as ValidationErrorType,
    ValidationWarning
} from '../types/index.js';

/**
 * 基础错误类
 */
export class ConsultationError extends Error {
    public readonly code: string;
    public readonly statusCode: number;

    constructor(message: string, code = 'CONSULTATION_ERROR', statusCode = 500) {
        super(message);
        this.name = 'ConsultationError';
        this.code = code;
        this.statusCode = statusCode;
        Error.captureStackTrace(this, this.constructor);
    }
}

/**
 * 验证错误
 */
export class ValidationError extends ConsultationError {
    public readonly errors: Array<{ field: string; message: string }>;

    constructor(message: string, errors: Array<{ field: string; message: string }> = []) {
        super(message, 'VALIDATION_ERROR', 400);
        this.name = 'ValidationError';
        this.errors = errors;
    }
}

/**
 * 数据错误
 */
export class DataError extends ConsultationError {
    constructor(message: string) {
        super(message, 'DATA_ERROR', 400);
        this.name = 'DataError';
    }
}

/**
 * 仿真错误
 */
export class SimulationError extends ConsultationError {
    constructor(message: string) {
        super(message, 'SIMULATION_ERROR', 500);
        this.name = 'SimulationError';
    }
}

/**
 * 赛季错误
 */
export class SeasonError extends ConsultationError {
    constructor(message: string) {
        super(message, 'SEASON_ERROR', 500);
        this.name = 'SeasonError';
    }
}

/**
 * 超时错误
 */
export class TimeoutError extends ConsultationError {
    public readonly timeoutValue: number;
    public readonly operation: string;

    constructor(message: string, timeoutValue: number, operation = 'operation') {
        super(message, 'TIMEOUT_ERROR', 408);
        this.name = 'TimeoutError';
        this.timeoutValue = timeoutValue;
        this.operation = operation;
    }
}

/**
 * 空数据错误
 */
export class EmptyDataError extends DataError {
    public readonly fieldName: string;

    constructor(fieldName: string, message?: string) {
        super(message || `数据字段不能为空: ${fieldName}`);
        this.name = 'EmptyDataError';
        this.fieldName = fieldName;
    }
}

/**
 * 数据不完整错误
 */
export class IncompleteDataError extends DataError {
    public readonly missingFields: string[];

    constructor(missingFields: string[], message?: string) {
        super(message || `数据不完整，缺少必要字段: ${missingFields.join(', ')}`);
        this.name = 'IncompleteDataError';
        this.missingFields = missingFields;
    }
}

/**
 * 错误工厂函数
 */
export function createError(type: 'validation' | 'data' | 'simulation' | 'season' | 'timeout' | 'empty' | 'incomplete', message: string, details?: unknown): ConsultationError {
    switch (type) {
        case 'validation':
            return new ValidationError(message, details as Array<{ field: string; message: string }>);
        case 'data':
            return new DataError(message);
        case 'simulation':
            return new SimulationError(message);
        case 'season':
            return new SeasonError(message);
        case 'timeout':
            return new TimeoutError(message, details as number);
        case 'empty':
            return new EmptyDataError(message, details as string);
        case 'incomplete':
            return new IncompleteDataError(details as string[]);
        default:
            return new ConsultationError(message);
    }
}

// ============== 空数据检查 ==============

/**
 * 检查值是否为空（null, undefined, 空字符串, 空数组, 空对象）
 */
export function isEmpty(value: unknown): boolean {
    if (value === null || value === undefined) return true;
    if (typeof value === 'string') return value.trim() === '';
    if (Array.isArray(value)) return value.length === 0;
    if (typeof value === 'object') return Object.keys(value).length === 0;
    return false;
}

/**
 * 检查数组是否为空
 */
export function assertNonEmpty(value: unknown[], fieldName: string): void {
    if (isEmpty(value)) {
        throw new EmptyDataError(fieldName);
    }
}

/**
 * 检查字符串是否为空
 */
export function assertNonEmptyString(value: string | null | undefined, fieldName: string): void {
    if (isEmpty(value)) {
        throw new EmptyDataError(fieldName);
    }
}

/**
 * 检查对象是否为空
 */
export function assertNonEmptyObject(value: Record<string, unknown> | null | undefined, fieldName: string): void {
    if (isEmpty(value)) {
        throw new EmptyDataError(fieldName);
    }
}

/**
 * 检查必需字段
 */
export function assertRequired(value: unknown, fieldName: string): void {
    if (value === null || value === undefined) {
        throw new EmptyDataError(fieldName, `必填字段不能为空: ${fieldName}`);
    }
}

/**
 * 批量检查多个字段是否为空
 */
export function assertAllRequired(data: Record<string, unknown>, requiredFields: string[]): void {
    const missingFields: string[] = [];
    for (const field of requiredFields) {
        if (isEmpty(data[field])) {
            missingFields.push(field);
        }
    }
    if (missingFields.length > 0) {
        throw new IncompleteDataError(missingFields);
    }
}

// ============== 数据完整性校验 ==============

/**
 * 校验科室数据完整性
 */
export function validateDepartment(data: unknown): ValidationResult {
    const errors: ValidationErrorType[] = [];
    const warnings: ValidationWarning[] = [];

    if (!data || typeof data !== 'object') {
        return {
            valid: false,
            errors: [{ field: 'department', message: '科室数据格式错误' }],
            warnings: []
        };
    }

    const dept = data as Record<string, unknown>;
    const requiredFields = ['id', 'name', 'code'];

    for (const field of requiredFields) {
        if (isEmpty(dept[field])) {
            errors.push({ field: `department.${field}`, message: `缺少必需字段: ${field}` });
        }
    }

    // 检查数值字段范围
    if (dept.responseSpeed !== undefined) {
        const speed = Number(dept.responseSpeed);
        if (isNaN(speed) || speed < 0.5 || speed > 2.0) {
            errors.push({ field: 'department.responseSpeed', message: '响应速度因子必须在 0.5-2.0 之间' });
        }
    }

    if (dept.timeoutThreshold !== undefined) {
        const threshold = Number(dept.timeoutThreshold);
        if (isNaN(threshold) || threshold < 0) {
            errors.push({ field: 'department.timeoutThreshold', message: '超时阈值必须为非负数' });
        }
    }

    // 检查策略类型
    const validStrategies = ['aggressive', 'conservative', 'balanced'];
    if (dept.strategyType && !validStrategies.includes(dept.strategyType as string)) {
        errors.push({ field: 'department.strategyType', message: `无效的策略类型: ${dept.strategyType}` });
    }

    return {
        valid: errors.length === 0,
        errors,
        warnings
    };
}

/**
 * 校验会诊请求数据完整性
 */
export function validateConsultationRequest(data: unknown): ValidationResult {
    const errors: ValidationErrorType[] = [];
    const warnings: ValidationWarning[] = [];

    if (!data || typeof data !== 'object') {
        return {
            valid: false,
            errors: [{ field: 'request', message: '会诊请求数据格式错误' }],
            warnings: []
        };
    }

    const req = data as Record<string, unknown>;
    const requiredFields = ['id', 'patientId', 'requestingDeptId', 'targetDeptId'];

    for (const field of requiredFields) {
        if (isEmpty(req[field])) {
            errors.push({ field: `request.${field}`, message: `缺少必需字段: ${field}` });
        }
    }

    // 检查申请科室和目标科室不能相同
    if (req.requestingDeptId && req.targetDeptId && req.requestingDeptId === req.targetDeptId) {
        errors.push({ field: 'request.requestingDeptId', message: '申请科室和目标科室不能相同' });
    }

    // 检查紧急程度
    const validUrgencies = ['normal', 'urgent', 'emergent'];
    if (req.urgency && !validUrgencies.includes(req.urgency as string)) {
        errors.push({ field: 'request.urgency', message: `无效的紧急程度: ${req.urgency}` });
    }

    // 检查预估时长
    if (req.estimatedDuration !== undefined) {
        const duration = Number(req.estimatedDuration);
        if (isNaN(duration) || duration <= 0) {
            errors.push({ field: 'request.estimatedDuration', message: '预估时长必须为正数' });
        }
    }

    // 检查时间格式
    if (req.requestTime && !isValidISODateString(req.requestTime as string)) {
        warnings.push({ field: 'request.requestTime', message: '时间格式可能不符合 ISO 8601 标准' });
    }

    return {
        valid: errors.length === 0,
        errors,
        warnings
    };
}

/**
 * 校验会诊响应数据完整性
 */
export function validateConsultationResponse(data: unknown): ValidationResult {
    const errors: ValidationErrorType[] = [];
    const warnings: ValidationWarning[] = [];

    if (!data || typeof data !== 'object') {
        return {
            valid: false,
            errors: [{ field: 'response', message: '会诊响应数据格式错误' }],
            warnings: []
        };
    }

    const resp = data as Record<string, unknown>;
    const requiredFields = ['id', 'requestId', 'deptId'];

    for (const field of requiredFields) {
        if (isEmpty(resp[field])) {
            errors.push({ field: `response.${field}`, message: `缺少必需字段: ${field}` });
        }
    }

    // 检查状态
    const validStatuses = ['pending', 'accepted', 'rejected', 'completed', 'cancelled'];
    if (resp.status && !validStatuses.includes(resp.status as string)) {
        errors.push({ field: 'response.status', message: `无效的响应状态: ${resp.status}` });
    }

    // 如果有实际时长，检查范围
    if (resp.actualDuration !== undefined && resp.actualDuration !== null) {
        const duration = Number(resp.actualDuration);
        if (isNaN(duration) || duration < 0) {
            errors.push({ field: 'response.actualDuration', message: '实际时长必须为非负数' });
        }
    }

    // 如果有等待时间，检查范围
    if (resp.waitingTime !== undefined && resp.waitingTime !== null) {
        const waitingTime = Number(resp.waitingTime);
        if (isNaN(waitingTime) || waitingTime < 0) {
            errors.push({ field: 'response.waitingTime', message: '等待时间必须为非负数' });
        }
    }

    // 检查评分范围
    if (resp.score !== undefined && resp.score !== null) {
        const score = Number(resp.score);
        if (isNaN(score) || score < 0 || score > 10) {
            errors.push({ field: 'response.score', message: '评分必须在 0-10 之间' });
        }
    }

    return {
        valid: errors.length === 0,
        errors,
        warnings
    };
}

/**
 * 批量校验科室数据
 */
export function validateDepartments(data: unknown): ValidationResult {
    const errors: ValidationErrorType[] = [];
    const warnings: ValidationWarning[] = [];

    if (!Array.isArray(data)) {
        return {
            valid: false,
            errors: [{ field: 'departments', message: '科室数据必须是数组' }],
            warnings: []
        };
    }

    const seenIds = new Set<string>();
    const seenCodes = new Set<string>();

    data.forEach((dept, index) => {
        const result = validateDepartment(dept);
        errors.push(...result.errors.map(e => ({ ...e, row: index })));
        warnings.push(...result.warnings.map(w => ({ ...w, row: index })));

        const deptRecord = dept as Record<string, unknown>;
        if (deptRecord.id && seenIds.has(deptRecord.id as string)) {
            errors.push({ field: `departments[${index}].id`, message: `重复的科室ID: ${deptRecord.id}`, row: index });
        }
        seenIds.add(deptRecord.id as string);

        if (deptRecord.code && seenCodes.has(deptRecord.code as string)) {
            errors.push({ field: `departments[${index}].code`, message: `重复的科室编码: ${deptRecord.code}`, row: index });
        }
        seenCodes.add(deptRecord.code as string);
    });

    return {
        valid: errors.length === 0,
        errors,
        warnings
    };
}

/**
 * 批量校验会诊请求数据
 */
export function validateConsultationRequests(data: unknown): ValidationResult {
    const errors: ValidationErrorType[] = [];
    const warnings: ValidationWarning[] = [];

    if (!Array.isArray(data)) {
        return {
            valid: false,
            errors: [{ field: 'requests', message: '会诊请求数据必须是数组' }],
            warnings: []
        };
    }

    const seenIds = new Set<string>();

    data.forEach((req, index) => {
        const result = validateConsultationRequest(req);
        errors.push(...result.errors.map(e => ({ ...e, row: index })));
        warnings.push(...result.warnings.map(w => ({ ...w, row: index })));

        const reqRecord = req as Record<string, unknown>;
        if (reqRecord.id && seenIds.has(reqRecord.id as string)) {
            errors.push({ field: `requests[${index}].id`, message: `重复的请求ID: ${reqRecord.id}`, row: index });
        }
        seenIds.add(reqRecord.id as string);
    });

    return {
        valid: errors.length === 0,
        errors,
        warnings
    };
}

/**
 * 批量校验会诊响应数据
 */
export function validateConsultationResponses(data: unknown): ValidationResult {
    const errors: ValidationErrorType[] = [];
    const warnings: ValidationWarning[] = [];

    if (!Array.isArray(data)) {
        return {
            valid: false,
            errors: [{ field: 'responses', message: '会诊响应数据必须是数组' }],
            warnings: []
        };
    }

    data.forEach((resp, index) => {
        const result = validateConsultationResponse(resp);
        errors.push(...result.errors.map(e => ({ ...e, row: index })));
        warnings.push(...result.warnings.map(w => ({ ...w, row: index })));
    });

    return {
        valid: errors.length === 0,
        errors,
        warnings
    };
}

/**
 * 校验日期时间字符串格式 (ISO 8601)
 */
function isValidISODateString(value: string): boolean {
    if (!value || typeof value !== 'string') return false;
    const date = new Date(value);
    return !isNaN(date.getTime());
}

/**
 * 校验数据一致性（请求与响应的关联）
 */
export function validateRequestResponseConsistency(
    requests: ConsultationRequest[],
    responses: ConsultationResponse[]
): ValidationResult {
    const errors: ValidationErrorType[] = [];
    const warnings: ValidationWarning[] = [];

    const requestIds = new Set(requests.map(r => r.id));
    const responseRequestIds = new Set(responses.map(r => r.requestId));

    // 检查是否有响应对应不存在的请求
    for (const resp of responses) {
        if (!requestIds.has(resp.requestId)) {
            errors.push({
                field: `response.requestId`,
                message: `响应引用了不存在的请求: ${resp.requestId}`
            });
        }
    }

    // 检查请求和响应的科室一致性
    const responseByRequestId = new Map(responses.map(r => [r.requestId, r]));
    for (const req of requests) {
        const resp = responseByRequestId.get(req.id);
        if (resp && resp.deptId !== req.targetDeptId) {
            warnings.push({
                field: `response.deptId`,
                message: `响应科室与请求目标科室不一致 (请求: ${req.targetDeptId}, 响应: ${resp.deptId})`
            });
        }
    }

    return {
        valid: errors.length === 0,
        errors,
        warnings
    };
}

// ============== 超时处理 ==============

/**
 * 超时处理配置
 */
export interface TimeoutConfig {
    timeoutMs: number;
    onTimeout?: () => void;
    timeoutErrorMessage?: string;
}

/**
 * 超时处理默认配置
 */
export const DEFAULT_TIMEOUT_CONFIG: TimeoutConfig = {
    timeoutMs: 30000,
    timeoutErrorMessage: '操作超时'
};

/**
 * 带超时的执行结果
 */
export interface TimeoutResult<T> {
    success: boolean;
    result?: T;
    error?: Error;
    timedOut: boolean;
    elapsedMs: number;
}

/**
 * 带超时的执行包装器
 */
export class TimeoutHandler {
    private config: TimeoutConfig;

    constructor(config: Partial<TimeoutConfig> = {}) {
        this.config = { ...DEFAULT_TIMEOUT_CONFIG, ...config };
    }

    /**
     * 执行带超时的异步操作
     */
    async execute<T>(operation: () => Promise<T>): Promise<TimeoutResult<T>> {
        const startTime = Date.now();

        const timeoutPromise = new Promise<never>((_, reject) => {
            setTimeout(() => {
                const elapsedMs = Date.now() - startTime;
                reject(new TimeoutError(
                    this.config.timeoutErrorMessage || `操作超时 (${this.config.timeoutMs}ms)`,
                    this.config.timeoutMs
                ));
            }, this.config.timeoutMs);
        });

        try {
            const result = await Promise.race([operation(), timeoutPromise]);
            const elapsedMs = Date.now() - startTime;
            return {
                success: true,
                result,
                timedOut: false,
                elapsedMs
            };
        } catch (error) {
            const elapsedMs = Date.now() - startTime;
            if (error instanceof TimeoutError) {
                if (this.config.onTimeout) {
                    this.config.onTimeout();
                }
                return {
                    success: false,
                    error,
                    timedOut: true,
                    elapsedMs
                };
            }
            return {
                success: false,
                error: error as Error,
                timedOut: false,
                elapsedMs
            };
        }
    }

    /**
     * 执行带超时的同步操作
     */
    executeSync<T>(operation: () => T): TimeoutResult<T> {
        const startTime = Date.now();

        try {
            const result = operation();
            const elapsedMs = Date.now() - startTime;
            return {
                success: true,
                result,
                timedOut: false,
                elapsedMs
            };
        } catch (error) {
            const elapsedMs = Date.now() - startTime;
            return {
                success: false,
                error: error as Error,
                timedOut: false,
                elapsedMs
            };
        }
    }

    /**
     * 创建带指定超时的处理器
     */
    static withTimeout<T>(
        operation: () => Promise<T>,
        timeoutMs: number
    ): Promise<TimeoutResult<T>> {
        const handler = new TimeoutHandler({ timeoutMs });
        return handler.execute(operation);
    }
}

/**
 * 带超时的 Promise race
 */
export function promiseWithTimeout<T>(
    promise: Promise<T>,
    timeoutMs: number,
    timeoutMessage?: string
): Promise<T> {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            reject(new TimeoutError(
                timeoutMessage || `Promise 超时 (${timeoutMs}ms)`,
                timeoutMs
            ));
        }, timeoutMs);

        promise
            .then(result => {
                clearTimeout(timer);
                resolve(result);
            })
            .catch(error => {
                clearTimeout(timer);
                reject(error);
            });
    });
}

/**
 * 等待指定时间（可中断）
 */
export class CancellableDelay {
    private timer: ReturnType<typeof setTimeout> | null = null;
    private cancelled = false;

    async wait(ms: number): Promise<void> {
        return new Promise((resolve, reject) => {
            this.timer = setTimeout(() => {
                if (!this.cancelled) {
                    resolve();
                } else {
                    reject(new Error('等待已取消'));
                }
            }, ms);
        });
    }

    cancel(): void {
        this.cancelled = true;
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
    }

    isCancelled(): boolean {
        return this.cancelled;
    }
}

// ============== 导出 ==============

export default {
    // 错误类
    ConsultationError,
    ValidationError,
    DataError,
    SimulationError,
    SeasonError,
    TimeoutError,
    EmptyDataError,
    IncompleteDataError,
    createError,
    // 空数据检查
    isEmpty,
    assertNonEmpty,
    assertNonEmptyString,
    assertNonEmptyObject,
    assertRequired,
    assertAllRequired,
    // 数据完整性校验
    validateDepartment,
    validateConsultationRequest,
    validateConsultationResponse,
    validateDepartments,
    validateConsultationRequests,
    validateConsultationResponses,
    validateRequestResponseConsistency,
    // 超时处理
    TimeoutHandler,
    promiseWithTimeout,
    CancellableDelay
};