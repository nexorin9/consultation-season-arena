/**
 * 日志系统 - 分级日志工具
 */

import fs from 'fs';
import path from 'path';

// 日志级别枚举
export enum LogLevel {
    DEBUG = 0,
    INFO = 1,
    WARN = 2,
    ERROR = 3,
    NONE = 4
}

// 日志级别配置
const LOG_LEVEL_NAMES: Record<LogLevel, string> = {
    [LogLevel.DEBUG]: 'DEBUG',
    [LogLevel.INFO]: 'INFO',
    [LogLevel.WARN]: 'WARN',
    [LogLevel.ERROR]: 'ERROR',
    [LogLevel.NONE]: 'NONE'
};

// 日志颜色（用于控制台输出）
const LOG_COLORS: Record<LogLevel, string> = {
    [LogLevel.DEBUG]: '\x1b[36m',   // 青色
    [LogLevel.INFO]: '\x1b[32m',    // 绿色
    [LogLevel.WARN]: '\x1b[33m',    // 黄色
    [LogLevel.ERROR]: '\x1b[31m',   // 红色
    [LogLevel.NONE]: '\x1b[0m'
};

const RESET_COLOR = '\x1b[0m';

/**
 * 日志条目接口
 */
export interface LogEntry {
    timestamp: string;
    level: LogLevel;
    levelName: string;
    message: string;
    context?: Record<string, unknown>;
}

/**
 * 日志系统配置
 */
export interface LoggerConfig {
    level: LogLevel;
    enableConsole: boolean;
    enableFile: boolean;
    filePath?: string;
    maxFileSize?: number;  // 最大文件大小（字节）
    maxFiles?: number;     // 保留的最大文件数
}

/**
 * 日志系统类
 */
export class Logger {
    private config: LoggerConfig;
    private logQueue: LogEntry[] = [];
    private fileWriteStream: fs.WriteStream | null = null;
    private currentFileSize: number = 0;

    constructor(config: Partial<LoggerConfig> = {}) {
        this.config = {
            level: LogLevel.INFO,
            enableConsole: true,
            enableFile: false,
            filePath: './logs/app.log',
            maxFileSize: 10 * 1024 * 1024,  // 10MB
            maxFiles: 5,
            ...config
        };

        if (this.config.enableFile && this.config.filePath) {
            this.initFileWriter();
        }
    }

    /**
     * 初始化文件写入器
     */
    private initFileWriter(): void {
        const logsDir = path.dirname(this.config.filePath!);
        if (!fs.existsSync(logsDir)) {
            fs.mkdirSync(logsDir, { recursive: true });
        }

        this.fileWriteStream = fs.createWriteStream(this.config.filePath!, {
            flags: 'a',
            encoding: 'utf8'
        });

        // 获取现有文件大小
        try {
            const stats = fs.statSync(this.config.filePath!);
            this.currentFileSize = stats.size;
        } catch {
            this.currentFileSize = 0;
        }
    }

    /**
     * 格式化日志条目
     */
    private formatEntry(entry: LogEntry): string {
        const base = `[${entry.timestamp}] [${entry.levelName}] ${entry.message}`;
        if (entry.context && Object.keys(entry.context).length > 0) {
            return `${base} | ${JSON.stringify(entry.context)}`;
        }
        return base;
    }

    /**
     * 滚动日志文件
     */
    private rotateLogFile(): void {
        if (!this.config.filePath || !this.fileWriteStream) return;

        this.fileWriteStream.end();

        // 滚动现有文件
        const ext = path.extname(this.config.filePath);
        const baseName = path.basename(this.config.filePath, ext);
        const dirName = path.dirname(this.config.filePath);

        for (let i = this.config.maxFiles! - 1; i > 0; i--) {
            const oldFile = path.join(dirName, `${baseName}.${i}${ext}`);
            const newFile = path.join(dirName, `${baseName}.${i + 1}${ext}`);

            if (fs.existsSync(oldFile)) {
                if (i === this.config.maxFiles! - 1) {
                    fs.unlinkSync(oldFile);  // 删除最旧的
                } else {
                    fs.renameSync(oldFile, newFile);
                }
            }
        }

        // 重命名当前文件为 .1
        const newFilePath = path.join(dirName, `${baseName}.1${ext}`);
        try {
            fs.renameSync(this.config.filePath!, newFilePath);
        } catch (e) {
            // 忽略重命名错误
        }

        // 重新打开写入流
        this.fileWriteStream = fs.createWriteStream(this.config.filePath!, {
            flags: 'w',
            encoding: 'utf8'
        });
        this.currentFileSize = 0;
    }

    /**
     * 检查是否需要滚动
     */
    private checkRotation(): void {
        if (this.currentFileSize >= this.config.maxFileSize!) {
            this.rotateLogFile();
        }
    }

    /**
     * 添加日志条目
     */
    private log(level: LogLevel, message: string, context?: Record<string, unknown>): void {
        if (level < this.config.level) return;

        const entry: LogEntry = {
            timestamp: new Date().toISOString(),
            level,
            levelName: LOG_LEVEL_NAMES[level],
            message,
            context
        };

        const formattedMessage = this.formatEntry(entry);

        // 输出到控制台
        if (this.config.enableConsole) {
            const color = LOG_COLORS[level];
            console.log(`${color}${formattedMessage}${RESET_COLOR}`);
        }

        // 输出到文件
        if (this.config.enableFile && this.fileWriteStream) {
            this.checkRotation();
            this.fileWriteStream.write(formattedMessage + '\n');
            this.currentFileSize += formattedMessage.length + 1;
        }
    }

    /**
     * DEBUG 级别日志
     */
    debug(message: string, context?: Record<string, unknown>): void {
        this.log(LogLevel.DEBUG, message, context);
    }

    /**
     * INFO 级别日志
     */
    info(message: string, context?: Record<string, unknown>): void {
        this.log(LogLevel.INFO, message, context);
    }

    /**
     * WARN 级别日志
     */
    warn(message: string, context?: Record<string, unknown>): void {
        this.log(LogLevel.WARN, message, context);
    }

    /**
     * ERROR 级别日志
     */
    error(message: string, context?: Record<string, unknown>): void {
        this.log(LogLevel.ERROR, message, context);
    }

    /**
     * 创建带上下文的日志记录器
     */
    child(context: Record<string, unknown>): ChildLogger {
        return new ChildLogger(this, context);
    }

    /**
     * 设置日志级别
     */
    setLevel(level: LogLevel): void {
        this.config.level = level;
    }

    /**
     * 获取当前日志级别
     */
    getLevel(): LogLevel {
        return this.config.level;
    }

    /**
     * 关闭日志系统
     */
    close(): void {
        if (this.fileWriteStream) {
            this.fileWriteStream.end();
            this.fileWriteStream = null;
        }
    }
}

/**
 * 子日志记录器 - 带有固定上下文
 */
export class ChildLogger {
    private parent: Logger;
    private context: Record<string, unknown>;

    constructor(parent: Logger, context: Record<string, unknown>) {
        this.parent = parent;
        this.context = context;
    }

    debug(message: string, context?: Record<string, unknown>): void {
        this.parent.debug(message, { ...this.context, ...context });
    }

    info(message: string, context?: Record<string, unknown>): void {
        this.parent.info(message, { ...this.context, ...context });
    }

    warn(message: string, context?: Record<string, unknown>): void {
        this.parent.warn(message, { ...this.context, ...context });
    }

    error(message: string, context?: Record<string, unknown>): void {
        this.parent.error(message, { ...this.context, ...context });
    }
}

/**
 * 默认日志实例（单例）
 */
let defaultLogger: Logger | null = null;

/**
 * 获取默认日志实例
 */
export function getLogger(): Logger {
    if (!defaultLogger) {
        const envLevel = process.env.LOG_LEVEL;
        let level = LogLevel.INFO;
        if (envLevel !== undefined) {
            const parsed = parseInt(envLevel, 10);
            if (!isNaN(parsed) && parsed >= 0 && parsed <= 4) {
                level = parsed;
            }
        }
        defaultLogger = new Logger({
            level,
            enableConsole: true,
            enableFile: process.env.LOG_DIR !== undefined,
            filePath: process.env.LOG_DIR
                ? `${process.env.LOG_DIR}/app.log`
                : undefined
        });
    }
    return defaultLogger;
}

/**
 * 设置默认日志配置
 */
export function configureLogger(config: Partial<LoggerConfig>): Logger {
    defaultLogger = new Logger(config);
    return defaultLogger;
}

/**
 * 便捷的日志函数
 */
export const log = {
    debug: (message: string, context?: Record<string, unknown>) => getLogger().debug(message, context),
    info: (message: string, context?: Record<string, unknown>) => getLogger().info(message, context),
    warn: (message: string, context?: Record<string, unknown>) => getLogger().warn(message, context),
    error: (message: string, context?: Record<string, unknown>) => getLogger().error(message, context)
};

export default Logger;