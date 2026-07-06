import Dexie, { Table } from 'dexie'
import type {
  Employee,
  LeaveRecord,
  PolicyConfig,
  PolicyHistory,
  AlertRecord,
  Department,
} from '../types'

/**
 * 医院职工考勤管理系统数据库实例
 * 基于 Dexie.js (IndexedDB 封装)
 */
export class AttendanceDatabase extends Dexie {
  employees!: Table<Employee, number>
  leaveRecords!: Table<LeaveRecord, number>
  policyConfigs!: Table<PolicyConfig, number>
  policyHistories!: Table<PolicyHistory, number>
  alertRecords!: Table<AlertRecord, number>
  departments!: Table<Department, number>

  constructor() {
    super('HospitalAttendanceDB')

    // v1: 初始版本
    this.version(1).stores({
      employees: '++id, code, name, department, status',
      leaveRecords: '++id, employeeId, leaveType, startDate, endDate, status',
      policyConfigs: '++id, leaveType',
      policyHistories: '++id, leaveType, updatedAt',
      alertRecords: '++id, employeeId, leaveRecordId, alertType, isHandled',
      departments: '++id, name, parentId',
    })

    // v2: employees 表新增 idCard 索引，支持身份证号查重
    this.version(2).stores({
      employees: '++id, code, name, department, status, idCard',
      leaveRecords: '++id, employeeId, leaveType, startDate, endDate, status',
      policyConfigs: '++id, leaveType',
      policyHistories: '++id, leaveType, updatedAt',
      alertRecords: '++id, employeeId, leaveRecordId, alertType, isHandled',
      departments: '++id, name, parentId',
    })
  }
}

/** 全局数据库实例 */
export const db = new AttendanceDatabase()
