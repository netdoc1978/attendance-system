import { useState, useCallback } from 'react'
import { db } from '../db'
import type { Employee, LeaveRecord, AlertRecord, LeaveType } from '../types'
import { getAnnualLeaveDays, calculateWorkYears } from '../constants/policies'
import dayjs from 'dayjs'

/**
 * 预警规则引擎 Hook
 * 参考技术设计方案 2.5 节 AlertRule
 */

/** 预警检查结果 */
export interface AlertCheckResult {
  employeeId: number
  leaveRecordId: number
  alertType: string
  message: string
  severity: 'low' | 'medium' | 'high'
}

/** 预警规则接口 */
interface AlertRule {
  type: string
  check: (employee: Employee, records: LeaveRecord[], year: number) => AlertCheckResult | null
}

/** 病假医疗期计算 */
function getMedicalPeriod(workYears: number): number {
  // 简化版：根据工龄返回最大医疗期（月）
  if (workYears < 10) return 6 // <10年最大6个月
  if (workYears < 20) return 18
  return 24
}

/** 事假预警阈值 */
const PERSONAL_LEAVE_THRESHOLD = 20

/** 丧假单次上限 */
const FUNERAL_LEAVE_MAX = 3

/** 预警规则集合 */
const alertRules: AlertRule[] = [
  {
    type: 'annual_exceeded',
    check: (emp, records, year) => {
      const workYears = emp.workYears || calculateWorkYears(emp.entryDate)
      const quota = getAnnualLeaveDays(workYears)
      const used = records
        .filter((r) => r.leaveType === '年休假' && dayjs(r.startDate).year() === year)
        .reduce((sum, r) => sum + r.days, 0)
      if (used > quota) {
        return {
          employeeId: emp.id!,
          leaveRecordId: 0,
          alertType: 'annual_exceeded',
          message: `${emp.name}年休假已超出法定额度（已用${used}天 > 额度${quota}天）`,
          severity: 'medium',
        }
      }
      return null
    },
  },
  {
    type: 'sick_leave_exceeded',
    check: (emp, records, year) => {
      const workYears = emp.workYears || calculateWorkYears(emp.entryDate)
      const medicalPeriod = getMedicalPeriod(workYears)
      const used = records
        .filter((r) => r.leaveType === '病假' && dayjs(r.startDate).year() === year)
        .reduce((sum, r) => sum + r.days, 0)
      const maxDays = medicalPeriod * 30
      if (used > maxDays) {
        return {
          employeeId: emp.id!,
          leaveRecordId: 0,
          alertType: 'sick_leave_exceeded',
          message: `${emp.name}病假已超出医疗期（已用${used}天 > 医疗期${medicalPeriod}个月/${maxDays}天）`,
          severity: 'high',
        }
      }
      return null
    },
  },
  {
    type: 'personal_leave_exceeded',
    check: (emp, records, year) => {
      const used = records
        .filter((r) => r.leaveType === '事假' && dayjs(r.startDate).year() === year)
        .reduce((sum, r) => sum + r.days, 0)
      if (used > PERSONAL_LEAVE_THRESHOLD) {
        return {
          employeeId: emp.id!,
          leaveRecordId: 0,
          alertType: 'personal_leave_exceeded',
          message: `${emp.name}事假累计${used}天，超过预警阈值${PERSONAL_LEAVE_THRESHOLD}天`,
          severity: 'medium',
        }
      }
      return null
    },
  },
  {
    type: 'funeral_leave_exceeded',
    check: (emp, records) => {
      const recentFuneral = records
        .filter((r) => r.leaveType === '丧假')
        .sort((a, b) => dayjs(b.startDate).valueOf() - dayjs(a.startDate).valueOf())[0]
      if (recentFuneral && recentFuneral.days > FUNERAL_LEAVE_MAX) {
        return {
          employeeId: emp.id!,
          leaveRecordId: recentFuneral.id || 0,
          alertType: 'funeral_leave_exceeded',
          message: `${emp.name}单次丧假${recentFuneral.days}天，超过法定上限${FUNERAL_LEAVE_MAX}天`,
          severity: 'low',
        }
      }
      return null
    },
  },
  {
    type: 'work_injury_exceeded',
    check: (emp, records) => {
      const used = records
        .filter((r) => r.leaveType === '工伤假')
        .reduce((sum, r) => sum + r.days, 0)
      const maxDays = 12 * 30 // 12个月
      if (used > maxDays) {
        return {
          employeeId: emp.id!,
          leaveRecordId: 0,
          alertType: 'work_injury_exceeded',
          message: `${emp.name}工伤假已超期（已用${used}天 > 最长12个月/${maxDays}天）`,
          severity: 'high',
        }
      }
      return null
    },
  },
]

/**
 * 预警规则引擎 Hook
 */
export function useAlertEngine() {
  const [checking, setChecking] = useState(false)

  /**
   * 运行所有预警规则，返回需要创建的预警记录列表
   */
  const runAlertChecks = useCallback(async (): Promise<AlertCheckResult[]> => {
    setChecking(true)
    try {
      const year = new Date().getFullYear()
      const [employees, leaveRecords, existingAlerts] = await Promise.all([
        db.employees.where('status').equals('在职').toArray(),
        db.leaveRecords.toArray(),
        db.alertRecords.toArray(),
      ])

      const results: AlertCheckResult[] = []

      for (const emp of employees) {
        if (!emp.id) continue
        const empRecords = leaveRecords.filter((r) => r.employeeId === emp.id)

        for (const rule of alertRules) {
          const result = rule.check(emp, empRecords, year)
          if (result) {
            // 检查是否已存在相同类型的未处理预警
            const exists = existingAlerts.some(
              (a) =>
                a.employeeId === result.employeeId &&
                a.alertType === result.alertType &&
                !a.isHandled
            )
            if (!exists) {
              results.push(result)
            }
          }
        }
      }

      return results
    } finally {
      setChecking(false)
    }
  }, [])

  /**
   * 执行预警检查并将结果写入数据库
   */
  const executeAlertChecks = useCallback(async (): Promise<number> => {
    const results = await runAlertChecks()
    const now = new Date().toISOString()

    for (const result of results) {
      const alert: Omit<AlertRecord, 'id'> = {
        employeeId: result.employeeId,
        leaveRecordId: result.leaveRecordId,
        alertType: result.alertType,
        message: result.message,
        severity: result.severity,
        isHandled: false,
        createdAt: now,
      }
      await db.alertRecords.add(alert)
    }

    return results.length
  }, [runAlertChecks])

  /**
   * 检查单个请假记录是否触发预警
   */
  const checkSingleRecord = useCallback(
    async (
      employee: Employee,
      leaveType: LeaveType,
      days: number
    ): Promise<{ isExceeded: boolean; message: string; severity: 'low' | 'medium' | 'high' }> => {
      const year = new Date().getFullYear()
      const allRecords = await db.leaveRecords
        .where({ employeeId: employee.id!, leaveType })
        .toArray()
      const yearRecords = allRecords.filter((r) => dayjs(r.startDate).year() === year)
      const used = yearRecords.reduce((sum, r) => sum + r.days, 0)
      const total = used + days

      const workYears = employee.workYears || calculateWorkYears(employee.entryDate)

      switch (leaveType) {
        case '年休假': {
          const quota = getAnnualLeaveDays(workYears)
          if (total > quota) {
            return {
              isExceeded: true,
              message: `${employee.name}年休假将超出法定额度（已用${used} + 本次${days} > 额度${quota}天）`,
              severity: 'medium',
            }
          }
          break
        }
        case '病假': {
          const medicalPeriod = getMedicalPeriod(workYears)
          const maxDays = medicalPeriod * 30
          if (total > maxDays) {
            return {
              isExceeded: true,
              message: `${employee.name}病假将超出医疗期（${total}天 > ${maxDays}天）`,
              severity: 'high',
            }
          }
          break
        }
        case '事假': {
          if (total > PERSONAL_LEAVE_THRESHOLD) {
            return {
              isExceeded: true,
              message: `${employee.name}事假累计${total}天，超过预警阈值${PERSONAL_LEAVE_THRESHOLD}天`,
              severity: 'medium',
            }
          }
          break
        }
        case '丧假': {
          if (days > FUNERAL_LEAVE_MAX) {
            return {
              isExceeded: true,
              message: `${employee.name}单次丧假${days}天，超过法定上限${FUNERAL_LEAVE_MAX}天`,
              severity: 'low',
            }
          }
          break
        }
        case '工伤假': {
          if (total > 12 * 30) {
            return {
              isExceeded: true,
              message: `${employee.name}工伤假超期（${total}天 > 12个月）`,
              severity: 'high',
            }
          }
          break
        }
      }

      return { isExceeded: false, message: '', severity: 'low' }
    },
    []
  )

  /**
   * 获取启动时的超期预警（用于弹窗提醒）
   */
  const getStartupAlerts = useCallback(async (): Promise<AlertRecord[]> => {
    const all = await db.alertRecords.toArray()
    return all
      .filter((a) => !a.isHandled)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }, [])

  return {
    checking,
    runAlertChecks,
    executeAlertChecks,
    checkSingleRecord,
    getStartupAlerts,
  }
}
