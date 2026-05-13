/**
 * 数据清洗器
 * 实现重复记录检测、缺失字段填充、格式规范化
 */

import type { Department, ConsultationRequest } from '../types/index.js';

export class DataCleaner {
  /**
   * 删除重复科室
   */
  removeDuplicateDepartments(departments: Department[]): Department[] {
    const seen = new Map<string, Department>();

    for (const dept of departments) {
      const key = dept.id || dept.code;
      if (!seen.has(key)) {
        seen.set(key, dept);
      }
    }

    return Array.from(seen.values());
  }

  /**
   * 删除不完整的会诊请求
   */
  removeIncompleteRequests(requests: ConsultationRequest[]): ConsultationRequest[] {
    return requests.filter(req => {
      // 检查必填字段
      if (!req.id || !req.patientId || !req.requestingDeptId || !req.targetDeptId) {
        return false;
      }

      // 检查目标科室是否有效
      if (req.targetDeptId === req.requestingDeptId) {
        return false;
      }

      return true;
    });
  }

  /**
   * 填充缺失字段
   */
  fillMissingFields<T extends Record<string, unknown>>(data: T, defaults: Partial<T>): T {
    return { ...defaults, ...data };
  }

  /**
   * 规范化日期格式
   */
  normalizeDate(dateStr: string | null | undefined): string | null {
    if (!dateStr) return null;

    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return null;
      return date.toISOString();
    } catch {
      return null;
    }
  }

  /**
   * 规范化枚举值
   */
  normalizeEnum<T extends string>(value: unknown, allowedValues: T[], defaultValue: T): T {
    if (typeof value === 'string' && allowedValues.includes(value as T)) {
      return value as T;
    }
    return defaultValue;
  }
}

export default DataCleaner;