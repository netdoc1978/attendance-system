import dayjs from 'dayjs'
import { db } from '../db'
import type { Employee, LeaveType, StatisticsData } from '../types'
import {
  calculateLeaveDays,
  getAnnualLeaveDays,
  calculateWorkYears,
  NATURAL_DAY_LEAVE_TYPES,
  HOLIDAYS_2026,
} from '../constants/policies'

/**
 * 请假天数计算、余额计算、统计聚合工具
 */

/** 计算请假天数（复用 constants/policies.ts 中的核心算法） */
export function calcLeaveDays(
  startDate: string,
  endDate: string,
  leaveType: string
): number {
  return calculateLeaveDays(startDate, endDate, leaveType, HOLIDAYS_2026)
}

/** 获取职工年休假额度 */
export function getAnnualLeaveQuota(workYears: number): number {
  return getAnnualLeaveDays(workYears)
}

/** 计算工龄 */
export function calcWorkYears(entryDate: string): number {
  return calculateWorkYears(entryDate)
}

/** 查询职工某假别某年已用天数 */
export async function getUsedLeaveDays(
  employeeId: number,
  leaveType: LeaveType,
  year: number = new Date().getFullYear()
): Promise<number> {
  const records = await db.leaveRecords
    .where({ employeeId, leaveType })
    .toArray()

  return records
    .filter((r) => dayjs(r.startDate).year() === year)
    .reduce((sum, r) => sum + r.days, 0)
}

/** 查询职工某假别余额（额度 - 已用） */
export async function getLeaveBalance(
  employee: Employee,
  leaveType: LeaveType,
  year: number = new Date().getFullYear()
): Promise<{ quota: number; used: number; balance: number }> {
  const workYears = employee.workYears || calcWorkYears(employee.entryDate)
  const used = await getUsedLeaveDays(employee.id!, leaveType, year)

  let quota = 0
  switch (leaveType) {
    case '年休假':
      quota = getAnnualLeaveQuota(workYears)
      break
    case '婚假': {
      const policy = await db.policyConfigs.where('leaveType').equals('婚假').first()
      quota = (policy?.params?.baseDays || 3) + (policy?.params?.extensionDays || 0)
      break
    }
    case '产假': {
      const policy = await db.policyConfigs.where('leaveType').equals('产假').first()
      quota = (policy?.params?.baseDays || 98) + (policy?.params?.rewardDays || 60)
      break
    }
    case '陪产假': {
      const policy = await db.policyConfigs.where('leaveType').equals('陪产假').first()
      quota = policy?.params?.baseDays || 15
      break
    }
    case '丧假': {
      const policy = await db.policyConfigs.where('leaveType').equals('丧假').first()
      quota = policy?.params?.baseDays || 3
      break
    }
    case '育儿假': {
      const policy = await db.policyConfigs.where('leaveType').equals('育儿假').first()
      quota = policy?.params?.daysPerYear || 10
      break
    }
    case '事假': {
      const policy = await db.policyConfigs.where('leaveType').equals('事假').first()
      quota = policy?.params?.maxDaysPerYear || 30
      break
    }
    case '工伤假': {
      const policy = await db.policyConfigs.where('leaveType').equals('工伤假').first()
      quota = ((policy?.params?.maxMonths || 12) + (policy?.params?.extensionMonths || 12)) * 30
      break
    }
    case '病假': {
      const policy = await db.policyConfigs.where('leaveType').equals('病假').first()
      // 取最大医疗期
      const periods = policy?.params?.medicalPeriods || []
      const maxMonths = periods.length > 0
        ? Math.max(...periods.map((p: any) => p.months))
        : 24
      quota = maxMonths * 30
      break
    }
    default:
      quota = 0
  }

  return { quota, used, balance: quota - used }
}

/** 批量统计职工考勤数据 */
export async function generateStatistics(
  year: number,
  department?: string,
  month?: number,
  period: 'monthly' | 'quarterly' | 'yearly' = 'yearly'
): Promise<StatisticsData[]> {
  const [employees, leaveRecords] = await Promise.all([
    db.employees.where('status').equals('在职').toArray(),
    db.leaveRecords.toArray(),
  ])

  const filteredEmployees = department
    ? employees.filter((e) => e.department === department)
    : employees

  const leaveTypeMap: Record<string, keyof StatisticsData> = {
    '年休假': 'annualLeave',
    '病假': 'sickLeave',
    '事假': 'personalLeave',
    '婚假': 'marriageLeave',
    '产假': 'maternityLeave',
    '陪产假': 'paternityLeave',
    '丧假': 'funeralLeave',
    '工伤假': 'workInjuryLeave',
    '育儿假': 'parentingLeave',
    '其他': 'otherLeave',
  }

  const results: StatisticsData[] = filteredEmployees.map((emp) => {
    // 按周期过滤记录
    const empRecords = leaveRecords.filter((r) => {
      if (r.employeeId !== emp.id) return false
      const recordYear = dayjs(r.startDate).year()
      if (recordYear !== year) return false
      if (period === 'monthly' && month !== undefined) {
        return dayjs(r.startDate).month() + 1 === month
      }
      if (period === 'quarterly' && month !== undefined) {
        const recordMonth = dayjs(r.startDate).month() + 1
        return recordMonth >= month && recordMonth <= month + 2
      }
      return true
    })

    const stats: StatisticsData = {
      employeeId: emp.id!,
      employeeCode: emp.code,
      employeeName: emp.name,
      department: emp.department,
      shouldAttend: 0,
      actualAttend: 0,
      annualLeave: 0,
      sickLeave: 0,
      personalLeave: 0,
      marriageLeave: 0,
      maternityLeave: 0,
      paternityLeave: 0,
      funeralLeave: 0,
      workInjuryLeave: 0,
      parentingLeave: 0,
      otherLeave: 0,
      attendanceRate: 100,
    }

    let totalLeave = 0
    empRecords.forEach((r) => {
      const field = leaveTypeMap[r.leaveType]
      if (field && typeof stats[field] === 'number') {
        ;(stats[field] as number) += r.days
        totalLeave += r.days
      }
    })

    // 应出勤天数
    if (period === 'monthly' && month !== undefined) {
      stats.shouldAttend = getMonthlyWorkdaysEstimate(year, month)
    } else if (period === 'quarterly' && month !== undefined) {
      stats.shouldAttend = getQuarterlyWorkdaysEstimate(year, month)
    } else {
      stats.shouldAttend = 250
    }

    stats.actualAttend = stats.shouldAttend - totalLeave
    stats.attendanceRate = stats.shouldAttend > 0
      ? Math.round(((stats.actualAttend / stats.shouldAttend) * 100) * 100) / 100
      : 100

    return stats
  })

  return results
}

/** 月度应出勤天数估算 */
function getMonthlyWorkdaysEstimate(year: number, month: number): number {
  const daysInMonth = dayjs(`${year}-${String(month).padStart(2, '0')}`).daysInMonth()
  return Math.round((daysInMonth * 5) / 7)
}

/** 季度应出勤天数估算 */
function getQuarterlyWorkdaysEstimate(year: number, startMonth: number): number {
  let total = 0
  const endMonth = Math.min(startMonth + 2, 12)
  for (let m = startMonth; m <= endMonth; m++) {
    total += getMonthlyWorkdaysEstimate(year, m)
  }
  return total
}

/** 生成请假单编号 */
export function generateLeaveFormId(recordId: number | undefined): string {
  const dateStr = dayjs().format('YYYYMMDD')
  const seq = (recordId || 1).toString().padStart(4, '0')
  return `QJJ-${dateStr}-${seq}`
}

/** 获取假别是否按自然日计算 */
export function isNaturalDayLeave(leaveType: string): boolean {
  return NATURAL_DAY_LEAVE_TYPES.includes(leaveType)
}
