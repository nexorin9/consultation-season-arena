/**
 * 数据加载器 - 支持 CSV/JSON 导入和 HIS 适配
 */

import { readFileSync } from 'fs';
import { resolve, extname } from 'path';
import type {
  Department,
  ConsultationRequest,
  ConsultationResponse,
  ValidationResult
} from '../types/index.js';
import { HisAdapter } from './his-adapter.js';

/**
 * 简单的 CSV 解析器
 */
function parseCSV(content: string): Record<string, string>[] {
  const lines = content.trim().split('\n');
  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
  const records: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
    const record: Record<string, string> = {};
    headers.forEach((header, idx) => {
      record[header] = values[idx] || '';
    });
    records.push(record);
  }

  return records;
}

export class DataLoader {
  private adapter: HisAdapter;
  private importedDepartments: Department[] = [];
  private importedRequests: ConsultationRequest[] = [];
  private importedResponses: ConsultationResponse[] = [];

  constructor() {
    this.adapter = new HisAdapter();
  }

  /**
   * 加载数据文件 (CSV 或 JSON)
   */
  async loadFile(filePath: string): Promise<void> {
    const resolvedPath = resolve(filePath);
    const ext = extname(resolvedPath).toLowerCase();

    if (ext === '.json') {
      await this.loadJson(resolvedPath);
    } else if (ext === '.csv') {
      await this.loadCsv(resolvedPath);
    } else {
      throw new Error(`不支持的文件类型: ${ext}，仅支持 .csv 和 .json`);
    }
  }

  /**
   * 从 JSON 文件加载数据
   */
  async loadJson(filePath: string): Promise<void> {
    const content = readFileSync(filePath, 'utf-8');
    const data = JSON.parse(content);

    // 尝试解析为 HIS 适配器格式
    this.importedDepartments = this.adapter.adaptDepartments(data);
    this.importedRequests = this.adapter.adaptConsultationRequests(data);
    this.importedResponses = this.adapter.adaptConsultationResponses(data);

    // 如果适配器没有解析出数据，尝试直接解析
    if (this.importedDepartments.length === 0 && Array.isArray(data.departments)) {
      this.importedDepartments = data.departments.map((d: Record<string, unknown>) => this.normalizeDepartment(d));
    }
    if (this.importedRequests.length === 0 && Array.isArray(data.requests)) {
      this.importedRequests = data.requests.map((r: Record<string, unknown>) => this.normalizeRequest(r));
    }
    if (this.importedResponses.length === 0 && Array.isArray(data.responses)) {
      this.importedResponses = data.responses.map((r: Record<string, unknown>) => this.normalizeResponse(r));
    }
  }

  /**
   * 从 CSV 文件加载数据
   */
  async loadCsv(filePath: string): Promise<void> {
    const content = readFileSync(filePath, 'utf-8');
    const records = parseCSV(content);

    if (records.length === 0) return;

    // 尝试确定CSV类型
    const firstRecord = records[0];
    if (firstRecord.requesting_dept_id !== undefined || firstRecord.requestingDeptId !== undefined) {
      this.importedRequests = records.map((r) => this.normalizeRequestFromCSV(r));
    } else if (firstRecord.response_time !== undefined || firstRecord.responseTime !== undefined) {
      this.importedResponses = records.map((r) => this.normalizeResponseFromCSV(r));
    } else if (firstRecord.response_speed !== undefined || firstRecord.strategy !== undefined) {
      this.importedDepartments = records.map((r) => this.normalizeDepartmentFromCSV(r));
    } else {
      // 尝试根据字段推断类型
      const headers = Object.keys(firstRecord);
      if (headers.includes('target_dept_id') || headers.includes('targetDeptId')) {
        this.importedRequests = records.map((r) => this.normalizeRequestFromCSV(r));
      } else if (headers.includes('dept_id') || headers.includes('departmentId')) {
        this.importedDepartments = records.map((r) => this.normalizeDepartmentFromCSV(r));
      }
    }
  }

  /**
   * 使用 HIS 适配器加载数据
   */
  loadWithAdapter(data: unknown, type: 'departments' | 'requests' | 'responses'): ValidationResult {
    switch (type) {
      case 'departments':
        this.importedDepartments = this.adapter.adaptDepartments(data);
        break;
      case 'requests':
        this.importedRequests = this.adapter.adaptConsultationRequests(data);
        break;
      case 'responses':
        this.importedResponses = this.adapter.adaptConsultationResponses(data);
        break;
    }
    return this.adapter.getValidationResult();
  }

  /**
   * 生成示例数据
   */
  generateSampleData(numDepartments: number = 5, numRequests: number = 50): void {
    // 生成科室数据
    this.importedDepartments = [];
    const deptNames = [
      '心内科', '呼吸内科', '消化内科', '神经内科', '内分泌科',
      '骨科', '普外科', '泌尿外科', '神经外科', '胸外科',
      '妇科', '产科', '儿科', '眼科', '耳鼻喉科'
    ];

    const strategies: Array<'aggressive' | 'conservative' | 'balanced'> = ['aggressive', 'conservative', 'balanced'];

    for (let i = 0; i < Math.min(numDepartments, deptNames.length); i++) {
      this.importedDepartments.push({
        id: `dept-${i + 1}`,
        name: deptNames[i],
        code: `D${String(i + 1).padStart(3, '0')}`,
        responseSpeed: 0.5 + Math.random() * 1.5,
        timeoutThreshold: 30 + Math.floor(Math.random() * 60),
        strategyType: strategies[Math.floor(Math.random() * 3)],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    }

    // 生成会诊请求
    this.importedRequests = [];
    const urgencies: Array<'normal' | 'urgent' | 'emergent'> = ['normal', 'urgent', 'emergent'];

    for (let i = 0; i < numRequests; i++) {
      const requestingDeptIdx = Math.floor(Math.random() * this.importedDepartments.length);
      let targetDeptIdx = Math.floor(Math.random() * this.importedDepartments.length);
      while (targetDeptIdx === requestingDeptIdx) {
        targetDeptIdx = Math.floor(Math.random() * this.importedDepartments.length);
      }

      const requestingDept = this.importedDepartments[requestingDeptIdx];
      const targetDept = this.importedDepartments[targetDeptIdx];

      this.importedRequests.push({
        id: `req-${i + 1}`,
        patientId: `patient-${1000 + Math.floor(Math.random() * 9000)}`,
        requestingDeptId: requestingDept.id,
        targetDeptId: targetDept.id,
        urgency: urgencies[Math.floor(Math.random() * 3)],
        estimatedDuration: 15 + Math.floor(Math.random() * 60),
        requestTime: new Date(Date.now() - Math.floor(Math.random() * 7 * 24 * 60 * 60 * 1000)).toISOString(),
        status: 'pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    }

    // 生成示例响应（部分请求有响应）
    this.importedResponses = [];
    const responseCount = Math.floor(numRequests * 0.7);
    for (let i = 0; i < responseCount; i++) {
      const request = this.importedRequests[i];
      const waitingTime = Math.floor(Math.random() * 120);
      const actualDuration = request.estimatedDuration + Math.floor(Math.random() * 30) - 15;

      this.importedResponses.push({
        id: `resp-${i + 1}`,
        requestId: request.id,
        deptId: request.targetDeptId,
        responseTime: new Date(new Date(request.requestTime).getTime() + waitingTime * 60000).toISOString(),
        startTime: new Date(new Date(request.requestTime).getTime() + (waitingTime + 5) * 60000).toISOString(),
        endTime: new Date(new Date(request.requestTime).getTime() + (waitingTime + 5 + actualDuration) * 60000).toISOString(),
        actualDuration: Math.max(10, actualDuration),
        waitingTime,
        status: 'completed',
        score: 7 + Math.floor(Math.random() * 4),
        notes: null,
        createdAt: new Date().toISOString()
      });
    }
  }

  // 获取已导入的数据
  getDepartments(): Department[] {
    return [...this.importedDepartments];
  }

  getRequests(): ConsultationRequest[] {
    return [...this.importedRequests];
  }

  getResponses(): ConsultationResponse[] {
    return [...this.importedResponses];
  }

  // 清除已加载的数据
  clear(): void {
    this.importedDepartments = [];
    this.importedRequests = [];
    this.importedResponses = [];
  }

  // 规范化科室数据
  private normalizeDepartment(data: Record<string, unknown>): Department {
    const now = new Date().toISOString();
    return {
      id: String(data.id || data.departmentId || data.deptId || ''),
      name: String(data.name || data.departmentName || data.deptName || ''),
      code: String(data.code || data.deptCode || ''),
      responseSpeed: Number(data.responseSpeed || data.speed || 1.0),
      timeoutThreshold: Number(data.timeoutThreshold || data.timeout || 60),
      strategyType: (data.strategyType || data.strategy || 'balanced') as Department['strategyType'],
      createdAt: (data.createdAt as string) || now,
      updatedAt: (data.updatedAt as string) || now
    };
  }

  // 从 CSV 规范化科室数据
  private normalizeDepartmentFromCSV(data: Record<string, string>): Department {
    const now = new Date().toISOString();
    return {
      id: data.id || data.departmentId || data.deptId || '',
      name: data.name || data.departmentName || data.deptName || '',
      code: data.code || data.deptCode || '',
      responseSpeed: parseFloat(data.responseSpeed || data.speed || '1.0'),
      timeoutThreshold: parseFloat(data.timeoutThreshold || data.timeout || '60'),
      strategyType: (data.strategyType || data.strategy || 'balanced') as Department['strategyType'],
      createdAt: data.createdAt || now,
      updatedAt: data.updatedAt || now
    };
  }

  // 规范化会诊请求数据
  private normalizeRequest(data: Record<string, unknown>): ConsultationRequest {
    const now = new Date().toISOString();
    return {
      id: String(data.id || data.requestId || ''),
      patientId: String(data.patientId || data.patient_id || 'UNKNOWN'),
      requestingDeptId: String(data.requestingDeptId || data.requesting_dept_id || data.fromDeptId || ''),
      targetDeptId: String(data.targetDeptId || data.target_dept_id || data.toDeptId || ''),
      urgency: (data.urgency || data.priority || 'normal') as ConsultationRequest['urgency'],
      estimatedDuration: Number(data.estimatedDuration || data.duration || 30),
      requestTime: (data.requestTime || data.request_time || data.createdAt || now) as string,
      status: (data.status || 'pending') as ConsultationRequest['status'],
      createdAt: (data.createdAt as string) || now,
      updatedAt: (data.updatedAt as string) || now
    };
  }

  // 从 CSV 规范化会诊请求数据
  private normalizeRequestFromCSV(data: Record<string, string>): ConsultationRequest {
    const now = new Date().toISOString();
    return {
      id: data.id || data.requestId || '',
      patientId: data.patientId || data.patient_id || 'UNKNOWN',
      requestingDeptId: data.requestingDeptId || data.requesting_dept_id || data.fromDeptId || '',
      targetDeptId: data.targetDeptId || data.target_dept_id || data.toDeptId || '',
      urgency: (data.urgency || data.priority || 'normal') as ConsultationRequest['urgency'],
      estimatedDuration: parseFloat(data.estimatedDuration || data.duration || '30'),
      requestTime: data.requestTime || data.request_time || data.createdAt || now,
      status: (data.status || 'pending') as ConsultationRequest['status'],
      createdAt: data.createdAt || now,
      updatedAt: data.updatedAt || now
    };
  }

  // 规范化会诊响应数据
  private normalizeResponse(data: Record<string, unknown>): ConsultationResponse {
    const now = new Date().toISOString();
    return {
      id: String(data.id || data.responseId || ''),
      requestId: String(data.requestId || data.request_id || ''),
      deptId: String(data.deptId || data.departmentId || ''),
      responseTime: (data.responseTime || data.response_time) as string || null,
      startTime: (data.startTime || data.start_time) as string || null,
      endTime: (data.endTime || data.end_time) as string || null,
      actualDuration: data.actualDuration !== undefined ? Number(data.actualDuration) : null,
      waitingTime: data.waitingTime !== undefined ? Number(data.waitingTime) : null,
      status: (data.status || 'pending') as ConsultationResponse['status'],
      score: data.score !== undefined ? Number(data.score) : null,
      notes: (data.notes || data.comment || data.memo) as string || null,
      createdAt: (data.createdAt as string) || now
    };
  }

  // 从 CSV 规范化会诊响应数据
  private normalizeResponseFromCSV(data: Record<string, string>): ConsultationResponse {
    const now = new Date().toISOString();
    return {
      id: data.id || data.responseId || '',
      requestId: data.requestId || data.request_id || '',
      deptId: data.deptId || data.departmentId || '',
      responseTime: data.responseTime || data.response_time || null,
      startTime: data.startTime || data.start_time || null,
      endTime: data.endTime || data.end_time || null,
      actualDuration: data.actualDuration !== undefined ? parseFloat(data.actualDuration) : null,
      waitingTime: data.waitingTime !== undefined ? parseFloat(data.waitingTime) : null,
      status: (data.status || 'pending') as ConsultationResponse['status'],
      score: data.score !== undefined ? parseFloat(data.score) : null,
      notes: data.notes || data.comment || data.memo || null,
      createdAt: data.createdAt || now
    };
  }
}

export default DataLoader;