/**
 * 数据加载器单元测试
 */

import { DataLoader } from '../src/data/loader.js';
import { writeFileSync, mkdirSync, rmSync } from 'fs';
import { join } from 'path';

describe('DataLoader', () => {
  let loader: DataLoader;
  const fixturesDir = join(process.cwd(), 'tests', 'fixtures');

  beforeAll(() => {
    mkdirSync(fixturesDir, { recursive: true });
  });

  beforeEach(() => {
    loader = new DataLoader();
  });

  afterAll(() => {
    try {
      rmSync(fixturesDir, { recursive: true });
    } catch {}
  });

  describe('generateSampleData', () => {
    it('should generate department data', () => {
      loader.generateSampleData(5, 50);
      const departments = loader.getDepartments();

      expect(departments).toHaveLength(5);
      expect(departments[0]).toHaveProperty('id');
      expect(departments[0]).toHaveProperty('name');
      expect(departments[0]).toHaveProperty('code');
      expect(departments[0]).toHaveProperty('responseSpeed');
      expect(departments[0]).toHaveProperty('timeoutThreshold');
      expect(departments[0]).toHaveProperty('strategyType');
    });

    it('should generate consultation requests', () => {
      loader.generateSampleData(5, 50);
      const requests = loader.getRequests();

      expect(requests.length).toBeGreaterThan(0);
      expect(requests[0]).toHaveProperty('id');
      expect(requests[0]).toHaveProperty('patientId');
      expect(requests[0]).toHaveProperty('requestingDeptId');
      expect(requests[0]).toHaveProperty('targetDeptId');
      expect(requests[0]).toHaveProperty('urgency');
      expect(requests[0]).toHaveProperty('estimatedDuration');
      expect(requests[0]).toHaveProperty('status');
    });

    it('should generate responses for requests', () => {
      loader.generateSampleData(5, 50);
      const responses = loader.getResponses();

      expect(responses.length).toBeGreaterThan(0);
      expect(responses[0]).toHaveProperty('id');
      expect(responses[0]).toHaveProperty('requestId');
      expect(responses[0]).toHaveProperty('deptId');
      expect(responses[0]).toHaveProperty('waitingTime');
      expect(responses[0]).toHaveProperty('status');
    });

    it('should not have same requesting and target department', () => {
      loader.generateSampleData(5, 100);
      const requests = loader.getRequests();

      for (const request of requests) {
        expect(request.requestingDeptId).not.toBe(request.targetDeptId);
      }
    });

    it('should respect requested department count', () => {
      loader.generateSampleData(3, 20);
      const departments = loader.getDepartments();

      expect(departments).toHaveLength(3);
    });

    it('should respect requested request count', () => {
      loader.generateSampleData(5, 30);
      const requests = loader.getRequests();

      expect(requests).toHaveLength(30);
    });
  });

  describe('clear', () => {
    it('should clear all imported data', () => {
      loader.generateSampleData(5, 50);
      expect(loader.getDepartments()).toHaveLength(5);

      loader.clear();
      expect(loader.getDepartments()).toHaveLength(0);
      expect(loader.getRequests()).toHaveLength(0);
      expect(loader.getResponses()).toHaveLength(0);
    });
  });

  describe('loadFile', () => {
    it('should throw error for unsupported file types', async () => {
      await expect(loader.loadFile('test.txt')).rejects.toThrow('不支持的文件类型');
    });

    it('should load JSON departments file', async () => {
      const jsonData = {
        departments: [
          { id: 'dept-1', name: '心内科', code: 'D001', responseSpeed: 1.5, timeoutThreshold: 30, strategyType: 'aggressive' },
          { id: 'dept-2', name: '呼吸内科', code: 'D002', responseSpeed: 1.0, timeoutThreshold: 45, strategyType: 'balanced' }
        ]
      };
      const jsonPath = join(fixturesDir, 'departments.json');
      writeFileSync(jsonPath, JSON.stringify(jsonData));

      await loader.loadFile(jsonPath);
      const departments = loader.getDepartments();

      expect(departments).toHaveLength(2);
      expect(departments[0].name).toBe('心内科');
      expect(departments[0].responseSpeed).toBe(1.5);
    });

    it('should load CSV requests file', async () => {
      const csvContent = `id,patientId,requestingDeptId,targetDeptId,urgency,estimatedDuration,status
req-1,patient-001,dept-1,dept-2,urgent,30,pending
req-2,patient-002,dept-2,dept-1,normal,45,pending`;
      const csvPath = join(fixturesDir, 'requests.csv');
      writeFileSync(csvPath, csvContent);

      await loader.loadFile(csvPath);
      const requests = loader.getRequests();

      expect(requests.length).toBe(2);
      expect(requests[0].urgency).toBe('urgent');
      expect(requests[1].estimatedDuration).toBe(45);
    });
  });

  describe('loadWithAdapter', () => {
    it('should load departments via adapter', () => {
      const data = {
        departments: [
          { deptId: 'd1', deptName: '心内科', speed: 1.2, threshold: 30, strategy: 'aggressive' }
        ]
      };
      const result = loader.loadWithAdapter(data, 'departments');

      expect(result.valid).toBe(true);
      expect(loader.getDepartments().length).toBeGreaterThan(0);
    });

    it('should load requests via adapter', () => {
      const data = {
        requests: [
          { requestId: 'r1', patientId: 'p1', fromDeptId: 'd1', toDeptId: 'd2', priority: 'urgent' }
        ]
      };
      const result = loader.loadWithAdapter(data, 'requests');

      expect(result.valid).toBe(true);
      expect(loader.getRequests().length).toBeGreaterThan(0);
    });
  });
});