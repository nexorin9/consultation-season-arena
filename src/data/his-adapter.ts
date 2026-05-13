/**
 * HIS 数据适配器 - 将外部 HIS 系统数据转换为内部数据模型
 */

import type {
  Department,
  ConsultationRequest,
  ConsultationResponse,
  HisDataAdapter,
  ValidationResult,
  ValidationError,
  ValidationWarning
} from '../types/index.js';

export class HisAdapter implements HisDataAdapter {
  private errors: ValidationError[] = [];
  private warnings: ValidationWarning[] = [];

  /**
   * 验证并转换科室数据
   */
  adaptDepartments(data: unknown): Department[] {
    this.errors = [];
    this.warnings = [];

    if (!data || typeof data !== 'object') {
      this.errors.push({
        field: 'data',
        message: '科室数据必须是对象类型'
      });
      return [];
    }

    const rawData = data as Record<string, unknown>;

    // 支持数组格式
    if (Array.isArray(rawData.departments)) {
      return this.parseDepartmentArray(rawData.departments);
    }

    // 支持单个科室对象
    if (rawData.id || rawData.departmentId) {
      const parsed = this.parseDepartment(rawData);
      return parsed ? [parsed] : [];
    }

    this.errors.push({
      field: 'departments',
      message: '未找到科室数据数组'
    });

    return [];
  }

  /**
   * 验证并转换会诊请求数据
   */
  adaptConsultationRequests(data: unknown): ConsultationRequest[] {
    this.errors = [];
    this.warnings = [];

    if (!data || typeof data !== 'object') {
      this.errors.push({
        field: 'data',
        message: '会诊请求数据必须是对象类型'
      });
      return [];
    }

    const rawData = data as Record<string, unknown>;

    if (Array.isArray(rawData.requests)) {
      return this.parseRequestArray(rawData.requests);
    }

    if (Array.isArray(rawData.consultations)) {
      return this.parseRequestArray(rawData.consultations);
    }

    if (Array.isArray(rawData)) {
      return this.parseRequestArray(rawData);
    }

    this.errors.push({
      field: 'requests',
      message: '未找到会诊请求数据数组'
    });

    return [];
  }

  /**
   * 验证并转换会诊响应数据
   */
  adaptConsultationResponses(data: unknown): ConsultationResponse[] {
    this.errors = [];
    this.warnings = [];

    if (!data || typeof data !== 'object') {
      this.errors.push({
        field: 'data',
        message: '会诊响应数据必须是对象类型'
      });
      return [];
    }

    const rawData = data as Record<string, unknown>;

    if (Array.isArray(rawData.responses)) {
      return this.parseResponseArray(rawData.responses);
    }

    if (Array.isArray(rawData)) {
      return this.parseResponseArray(rawData);
    }

    this.errors.push({
      field: 'responses',
      message: '未找到会诊响应数据数组'
    });

    return [];
  }

  /**
   * 获取验证结果
   */
  getValidationResult(): ValidationResult {
    return {
      valid: this.errors.length === 0,
      errors: this.errors,
      warnings: this.warnings
    };
  }

  private parseDepartmentArray(departments: unknown[]): Department[] {
    const result: Department[] = [];

    for (let i = 0; i < departments.length; i++) {
      const dept = departments[i];
      if (typeof dept === 'object' && dept !== null) {
        const parsed = this.parseDepartment(dept as Record<string, unknown>, i);
        if (parsed) {
          result.push(parsed);
        }
      }
    }

    return result;
  }

  private parseDepartment(data: Record<string, unknown>, index?: number): Department | null {
    const row = index !== undefined ? index + 1 : undefined;

    // 尝试多种ID字段名
    const id = (data.id || data.departmentId || data.deptId || data.code) as string;
    if (!id) {
      this.errors.push({
        field: 'id',
        message: '科室缺少ID字段',
        row
      });
      return null;
    }

    // 尝试多种名称字段
    const name = (data.name || data.departmentName || data.deptName || data.department || id) as string;

    // 尝试多种编码字段
    const code = (data.code || data.deptCode || data.departmentCode || id) as string;

    // 解析响应速度
    const responseSpeedRaw = this.parseNumber(data.responseSpeed || data.speed || data.response_speed || 1.0);
    const responseSpeed = responseSpeedRaw ?? 1.0;
    if (responseSpeed < 0.5 || responseSpeed > 2.0) {
      this.warnings.push({
        field: 'responseSpeed',
        message: `科室 ${id} 的响应速度因子 ${responseSpeed} 超出正常范围 (0.5-2.0)，已调整为合法值`,
        row
      });
    }

    // 解析超时阈值
    const timeoutThresholdRaw = this.parseNumber(data.timeoutThreshold || data.timeout || data.timeout_threshold || 60);
    const timeoutThreshold = timeoutThresholdRaw ?? 60;

    // 解析策略类型
    let strategyType = 'balanced';
    if (data.strategyType || data.strategy || data.strategy_type) {
      const strategy = String(data.strategyType || data.strategy || data.strategy_type).toLowerCase();
      if (strategy === 'aggressive' || strategy === '激进') {
        strategyType = 'aggressive';
      } else if (strategy === 'conservative' || strategy === '保守') {
        strategyType = 'conservative';
      }
    }

    const now = new Date().toISOString();

    return {
      id: String(id),
      name: String(name),
      code: String(code),
      responseSpeed: Math.max(0.5, Math.min(2.0, responseSpeed)),
      timeoutThreshold: Math.max(10, timeoutThreshold),
      strategyType: strategyType as Department['strategyType'],
      createdAt: (data.createdAt as string) || now,
      updatedAt: (data.updatedAt as string) || now
    };
  }

  private parseRequestArray(requests: unknown[]): ConsultationRequest[] {
    const result: ConsultationRequest[] = [];

    for (let i = 0; i < requests.length; i++) {
      const req = requests[i];
      if (typeof req === 'object' && req !== null) {
        const parsed = this.parseRequest(req as Record<string, unknown>, i);
        if (parsed) {
          result.push(parsed);
        }
      }
    }

    return result;
  }

  private parseRequest(data: Record<string, unknown>, index?: number): ConsultationRequest | null {
    const row = index !== undefined ? index + 1 : undefined;

    const id = (data.id || data.requestId || data.consultationId) as string;
    if (!id) {
      this.errors.push({
        field: 'id',
        message: '会诊请求缺少ID字段',
        row
      });
      return null;
    }

    const patientId = (data.patientId || data.patient_id || 'UNKNOWN') as string;
    const requestingDeptId = (data.requestingDeptId || data.requesting_dept_id || data.fromDeptId || data.from_dept_id) as string;
    const targetDeptId = (data.targetDeptId || data.target_dept_id || data.toDeptId || data.to_dept_id) as string;

    if (!requestingDeptId || !targetDeptId) {
      this.errors.push({
        field: 'departmentId',
        message: `会诊请求 ${id} 缺少目标科室信息`,
        row
      });
      return null;
    }

    // 解析紧急程度
    let urgency: ConsultationRequest['urgency'] = 'normal';
    const urgencyValue = (data.urgency || data.priority || data.level || 'normal') as string;
    const urgencyLower = String(urgencyValue).toLowerCase();
    if (urgencyLower === 'urgent' || urgencyLower === '高' || urgencyLower === '紧急') {
      urgency = 'urgent';
    } else if (urgencyLower === 'emergent' || urgencyLower === 'emergence' || urgencyLower === '急诊') {
      urgency = 'emergent';
    }

    // 解析预估时长
    const estimatedDurationRaw = this.parseNumber(data.estimatedDuration || data.duration || data.estimated_duration || 30);
    const estimatedDuration = estimatedDurationRaw ?? 30;

    // 解析时间
    let requestTime = (data.requestTime || data.request_time || data.createdAt || data.created_at) as string;
    if (!requestTime) {
      requestTime = new Date().toISOString();
      this.warnings.push({
        field: 'requestTime',
        message: `会诊请求 ${id} 缺少请求时间，使用当前时间`,
        row
      });
    }

    const now = new Date().toISOString();

    return {
      id: String(id),
      patientId: String(patientId),
      requestingDeptId: String(requestingDeptId),
      targetDeptId: String(targetDeptId),
      urgency,
      estimatedDuration: Math.max(5, estimatedDuration),
      requestTime,
      status: (data.status as ConsultationRequest['status']) || 'pending',
      createdAt: (data.createdAt as string) || now,
      updatedAt: (data.updatedAt as string) || now
    };
  }

  private parseResponseArray(responses: unknown[]): ConsultationResponse[] {
    const result: ConsultationResponse[] = [];

    for (let i = 0; i < responses.length; i++) {
      const resp = responses[i];
      if (typeof resp === 'object' && resp !== null) {
        const parsed = this.parseResponse(resp as Record<string, unknown>, i);
        if (parsed) {
          result.push(parsed);
        }
      }
    }

    return result;
  }

  private parseResponse(data: Record<string, unknown>, index?: number): ConsultationResponse | null {
    const row = index !== undefined ? index + 1 : undefined;

    const id = (data.id || data.responseId || data.response_id) as string;
    const requestId = (data.requestId || data.request_id || data.consultationId) as string;

    if (!id) {
      this.errors.push({
        field: 'id',
        message: '会诊响应缺少ID字段',
        row
      });
      return null;
    }

    if (!requestId) {
      this.errors.push({
        field: 'requestId',
        message: `会诊响应 ${id} 缺少关联的请求ID`,
        row
      });
      return null;
    }

    const deptId = (data.deptId || data.departmentId || data.target_dept_id) as string;
    if (!deptId) {
      this.errors.push({
        field: 'deptId',
        message: `会诊响应 ${id} 缺少科室ID`,
        row
      });
      return null;
    }

    const now = new Date().toISOString();

    return {
      id: String(id),
      requestId: String(requestId),
      deptId: String(deptId),
      responseTime: (data.responseTime || data.response_time) as string || null,
      startTime: (data.startTime || data.start_time) as string || null,
      endTime: (data.endTime || data.end_time) as string || null,
      actualDuration: this.parseNumber(data.actualDuration || data.actual_duration || data.duration) || null,
      waitingTime: this.parseNumber(data.waitingTime || data.waiting_time || data.waitTime) || null,
      status: (data.status as ConsultationResponse['status']) || 'pending',
      score: this.parseNumber(data.score) ?? null,
      notes: (data.notes || data.comment || data.memo) as string || null,
      createdAt: (data.createdAt as string) || now
    };
  }

  private parseNumber(value: unknown): number | null {
    if (value === null || value === undefined) {
      return null;
    }
    const num = Number(value);
    return isNaN(num) ? null : num;
  }
}

export default HisAdapter;