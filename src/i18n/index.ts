/**
 * 国际化模块 - i18n
 * 支持中文/英文输出切换
 */

import { zh } from './zh.js';
import { en } from './en.js';

/** 支持的语言类型 */
export type Language = 'zh' | 'en';

/** 翻译对象类型 */
export type Translations = typeof zh;

/** 语言映射 */
const translations: Record<Language, Translations> = {
  zh,
  en,
};

/** 当前语言 */
let currentLanguage: Language = 'zh';

/**
 * 获取当前语言
 */
export function getCurrentLanguage(): Language {
  return currentLanguage;
}

/**
 * 设置当前语言
 * @param lang 语言代码 ('zh' | 'en')
 */
export function setCurrentLanguage(lang: Language): void {
  if (lang !== 'zh' && lang !== 'en') {
    console.warn(`Unsupported language: ${lang}, falling back to 'zh'`);
    lang = 'zh';
  }
  currentLanguage = lang;
}

/**
 * 获取翻译对象
 * @returns 当前语言的翻译对象
 */
export function t(): Translations {
  return translations[currentLanguage];
}

/**
 * 翻译函数
 * @param key 点分隔的键路径，如 'cli.simulate.description'
 * @param params 替换参数，如 { name: 'test' }
 * @returns 翻译后的字符串
 */
export function translate(key: string, params?: Record<string, string | number>): string {
  const keys = key.split('.');
  let value: unknown = translations[currentLanguage];

  for (const k of keys) {
    if (value && typeof value === 'object' && k in value) {
      value = (value as Record<string, unknown>)[k];
    } else {
      console.warn(`Translation key not found: ${key}`);
      return key;
    }
  }

  if (typeof value !== 'string') {
    console.warn(`Translation key is not a string: ${key}`);
    return key;
  }

  // 替换参数
  if (params) {
    return Object.entries(params).reduce(
      (str, [paramKey, paramValue]) => str.replace(new RegExp(`\\{\\{${paramKey}\\}\}`, 'g'), String(paramValue)),
      value
    );
  }

  return value;
}

/**
 * 判断是否为中文环境
 */
export function isChinese(): boolean {
  return currentLanguage === 'zh';
}

/**
 * 判断是否为英文环境
 */
export function isEnglish(): boolean {
  return currentLanguage === 'en';
}

/**
 * 从命令行参数检测语言
 * @param args 命令行参数数组
 * @returns 检测到的语言
 */
export function detectLanguageFromArgs(args: string[]): Language {
  if (args.includes('--lang') || args.includes('-l')) {
    const langIndex = args.indexOf('--lang') !== -1 ? args.indexOf('--lang') : args.indexOf('-l');
    const langValue = args[langIndex + 1];
    if (langValue === 'en' || langValue === 'english') {
      return 'en';
    }
  }
  if (args.includes('--zh') || args.includes('--chinese')) {
    return 'zh';
  }
  if (args.includes('--en') || args.includes('--english')) {
    return 'en';
  }
  // 默认根据系统 locale 检测
  const systemLang = Intl.DateTimeFormat().resolvedOptions().locale;
  if (systemLang.startsWith('zh')) {
    return 'zh';
  }
  return 'en';
}

/**
 * 常用翻译快捷函数
 */
export const i18n = {
  // 应用信息
  app: {
    name: () => t().app.name,
    description: () => t().app.description,
  },

  // CLI 命令相关
  cli: {
    simulate: () => t().cli.simulate,
    season: () => t().cli.season,
    load: () => t().cli.load,
    export: () => t().cli.export,
    standings: () => t().cli.standings,
    clean: () => t().cli.clean,
    api: () => t().cli.api,
  },

  // 仿真相关
  simulation: () => t().simulation,

  // 赛季相关
  season: () => t().season,

  // 积分榜相关
  standings: () => t().standings,

  // 数据导入相关
  data: () => t().data,

  // 数据导出相关
  export: () => t().export,

  // 数据清理相关
  clean: () => t().clean,

  // API 服务器相关
  api: () => t().api,

  // 错误信息
  errors: () => t().errors,

  // 颜色标签
  labels: () => t().labels,

  // 策略类型
  strategies: () => t().strategies,

  // 请求状态
  requestStatus: () => t().requestStatus,

  // 配置参数
  config: () => t().config,

  // 默认配置
  defaults: () => t().defaults,

  // 帮助信息
  help: () => t().help,

  // 通用
  common: () => t().common,
};

// 导出翻译对象
export { zh, en };
export default i18n;