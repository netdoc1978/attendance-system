import { useState, useCallback } from 'react'
import { db } from '../db'
import type { Employee, LeaveType } from '../types'
import {
  calculateLeaveDays,
  getAnnualLeaveDays,
  calculateWorkYears,
  HOLIDAYS_2026,
} from '../constants/policies'
import dayjs from 'dayjs'

/**
 * 请假天数计算、年休假额度、余额扣减逻辑封装 Hook
 */
export function useLeaveCalc() {
  const [calculating, setCalculating] = useState(false)

  /**
   * 计算请假天数（自动扣除法定节假日，按假别区分工作日/自然日）
   */
  const calcDays = useCallback(
    (startDate: string, endDate: string, leaveType: string): number => {
      if (!startDate || !endDate || !leaveType) return 0
      if (dayjs(startDate).isAfter(dayjs(endDate))) return 0
      return calculateLeaveDays(startDate, endDate, leaveType, HOLIDAYS_2026)
    },
    []
  )

  /**
   * 获取年休假额度（根据工龄）
   */
  const getAnnualQuota = useCallback((workYears: number): number => {
    return getAnnualLeaveDays(workYears)
  }, [])

  /**
   * 计算工龄
   */
  const getWorkYears = useCallback((entryDate: string): number => {
    if (!entryDate) return 0
    return calculateWorkYears(entryDate)
  }, [])

  /**
   * 查询职工某假别某年已用天数
   */
  const getUsedDays = useCallback(
    async (
      employeeId: number,
      leaveType: LeaveType,
      year: number = new Date().getFullYear()
    ): Promise<number> => {
      const records = await db.leaveRecords
        .where({ employeeId, leaveType })
        .toArray()
      return records
        .filter((r) => dayjs(r.startDate).year() === year)
        .reduce((sum, r) => sum + r.days, 0)
    },
    []
  )

  /**
   * 查询职工某假别余额
   * 返回 { quota, used, balance }
   */
  const getBalance = useCallback(
    async (
      employee: Employee,
      leaveType: LeaveType,
      year: number = new Date().getFullYear()
    ): Promise<{ quota: number; used: number; balance: number }> => {
      setCalculating(true)
      try {
        const workYears = employee.workYears || getWorkYears(employee.entryDate)
        const used = await getUsedDays(employee.id!, leaveType, year)

        let quota = 0
        switch (leaveType) {
          case '年休假':
            quota = getAnnualQuota(workYears)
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
      } finally {
        setCalculating(false)
      }
    },
    [getAnnualQuota, getUsedDays, getWorkYears]
  )

  /**
   * 检查请假是否超期
   * 返回 { isExceeded, message, severity }
   */
  const checkExceeded = useCallback(
    async (
      employee: Employee,
      leaveType: LeaveType,
      days: number,
      year: number = new Date().getFullYear()
    ): Promise<{ isExceeded: boolean; message: string; severity: 'low' | 'medium' | 'high' }> => {
      const { quota, used } = await getBalance(employee, leaveType, year)
      const totalAfter = used + days

      // 余额检查
      if (totalAfter > quota) {
        const severity: 'low' | 'medium' | 'high' =
          leaveType === '病假' || leaveType === '工伤假' ? 'high' : 'medium'
        return {
          isExceeded: true,
          message: `${employee.name}的${leaveType}将超出额度（已用${used}天 + 本次${days}天 > 额度${quota}天）`,
          severity,
        }
      }

      // 事假特殊阈值检查
      if (leaveType === '事假') {
        const policy = await db.policyConfigs.where('leaveType').equals('事假').first()
        const threshold = policy?.params?.alertThreshold || 20
        if (totalAfter > threshold) {
          return {
            isExceeded: true,
            message: `${employee.name}事假累计${totalAfter}天，超过预警阈值${threshold}天`,
            severity: 'medium',
          }
        }
      }

      return { isExceeded: false, message: '', severity: 'low' }
    },
    [getBalance]
  )

  return {
    calculating,
    calcDays,
    getAnnualQuota,
    getWorkYears,
    getUsedDays,
    getBalance,
    checkExceeded,
  }
}
