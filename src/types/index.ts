// 假别类型
export type LeaveType =
  | '年休假'
  | '病假'
  | '事假'
  | '婚假'
  | '产假'
  | '陪产假'
  | '丧假'
  | '工伤假'
  | '育儿假'
  | '其他'

// 职工信息
export interface Employee {
  id?: number
  code: string
  name: string
  gender: '男' | '女'
  department: string
  /** 导入时若科室不匹配标准库，原始科室名存于此，department 字段值为"其它" */
  originalDepartment?: string
  entryDate: string
  workYears: number
  annualLeaveDays?: number
  idCard: string
  phone: string
  status: '在职' | '离职'
  createdAt: string
  updatedAt: string
}

// 请假记录
export interface LeaveRecord {
  id?: number
  employeeId: number
  leaveType: LeaveType
  startDate: string
  endDate: string
  days: number
  reason: string
  status: '正常' | '预警' | '已处理'
  isExceeded: boolean
  createdAt: string
  updatedAt: string
}

// 政策配置
export interface PolicyConfig {
  id?: number
  leaveType: LeaveType
  params: Record<string, any>
  updatedAt: string
  updatedBy: string
}

// 政策历史
export interface PolicyHistory {
  id?: number
  leaveType: LeaveType
  before: Record<string, any>
  after: Record<string, any>
  updatedAt: string
  updatedBy: string
}

// 预警记录
export interface AlertRecord {
  id?: number
  employeeId: number
  leaveRecordId: number
  alertType: string
  message: string
  severity: 'low' | 'medium' | 'high'
  isHandled: boolean
  createdAt: string
}

// 统计数据类型
export interface StatisticsData {
  employeeId: number
  employeeCode: string
  employeeName: string
  department: string
  shouldAttend: number
  actualAttend: number
  annualLeave: number
  sickLeave: number
  personalLeave: number
  marriageLeave: number
  maternityLeave: number
  paternityLeave: number
  funeralLeave: number
  workInjuryLeave: number
  parentingLeave: number
  otherLeave: number
  attendanceRate: number
}

// 用户类型
export interface User {
  id: number
  username: string
  name: string
  role: 'admin' | 'department_head' | 'employee'
  department?: string
}

// 科室类型
export interface Department {
  id?: number
  name: string
  parentId?: number
  createdAt: string
}

// 职工批量导入行数据
export interface EmployeeImportRow {
  code: string
  name: string
  gender: '男' | '女'
  department: string
  /** 导入时若科室不匹配标准库，原始科室名存于此（department 字段值为"其它"） */
  originalDepartment?: string
  entryDate: string
  idCard?: string
  phone?: string
  workYears?: number
}

// 职工批量导入校验结果
export interface EmployeeImportResult {
  validRows: EmployeeImportRow[]
  invalidRows: { row: number; data: any; errors: string[] }[]
  totalCount: number
  debug?: {
    sheetName: string
    sheetRange: string
    firstDataRow: number
    lastRow: number
    idCardSamples: Record<string, string>
    error?: string
  }
}
