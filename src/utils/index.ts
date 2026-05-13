/**
 * Utils 模块导出
 */

export { Logger, ChildLogger, LogLevel, LoggerConfig, LogEntry, getLogger, configureLogger, log } from './logger.js';
export {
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
} from './errors.js';
export {
    createProgressBar,
    createMultiProgressTracker,
    Spinner,
    LiveLogBuffer,
    progressPresets,
    type ProgressBarOptions,
    type ProgressBar,
    type MultiProgressTracker
} from './progress.js';