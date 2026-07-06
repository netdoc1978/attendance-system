/**
 * 单元测试：src/utils/leaveCalc.ts
 * 覆盖：calcLeaveDays、getAnnualLeaveQuota、calcWorkYears、isNaturalDayLeave、
 *       generateLeaveFormId、getUsedLeaveDays、getLeaveBalance、generateStatistics
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  calcLeaveDays,
  getAnnualLeaveQuota,
  calcWorkYears,
  isNaturalDayLeave,
  generateLeaveFormId,
  getUsedLeaveDays,
  getLeaveBalance,
  generateStatistics,
} from '../utils/leaveCalc'
import { db } from '../db'
import type { Employee, LeaveRecord } from '../types'

// ===================== 纯函数测试 =====================

describe('calcLeaveDays（包装函数）', () => {
  it('工作日计算：年休假 5 天', () => {
    expect(calcLeaveDays('2026-03-16', '2026-03-20', '年休假')).toBe(5)
  })

  it('自然日计算：产假 7 天', () => {
    expect(calcLeaveDays('2026-03-16', '2026-03-22', '产假')).toBe(7)
  })

  it('调休工作日计入', () => {
    expect(calcLeaveDays('2026-01-25', '2026-01-25', '年休假')).toBe(1)
  })
})

describe('getAnnualLeaveQuota', () => {
  it.each([
    [0.5, 0],
    [1, 5],
    [9.9, 5],
    [10, 10],
    [19.9, 10],
    [20, 15],
  ])('工龄 %s 年 → %s 天', (years, expected) => {
    expect(getAnnualLeaveQuota(years)).toBe(expected)
  })
})

describe('calcWorkYears', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-01T12:00:00'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('入职1年 → 1.0', () => {
    expect(calcWorkYears('2025-06-01')).toBe(1.0)
  })

  it('入职5年6个月 → 5.5', () => {
    expect(calcWorkYears('2020-12-01')).toBe(5.5)
  })
})

describe('isNaturalDayLeave', () => {
  it('产假 → true', () => {
    expect(isNaturalDayLeave('产假')).toBe(true)
  })
  it('陪产假 → true', () => {
    expect(isNaturalDayLeave('陪产假')).toBe(true)
  })
  it('育儿假 → true', () => {
    expect(isNaturalDayLeave('育儿假')).toBe(true)
  })
  it('工伤假 → true', () => {
    expect(isNaturalDayLeave('工伤假')).toBe(true)
  })
  it('年休假 → false', () => {
    expect(isNaturalDayLeave('年休假')).toBe(false)
  })
  it('事假 → false', () => {
    expect(isNaturalDayLeave('事假')).toBe(false)
  })
  it('病假 → false', () => {
    expect(isNaturalDayLeave('病假')).toBe(false)
  })
})

describe('generateLeaveFormId', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-15T12:00:00'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('生成正确格式的编号', () => {
    expect(generateLeaveFormId(5)).toBe('QJJ-20260615-0005')
  })

  it('recordId 为 undefined 时使用 1', () => {
    expect(generateLeaveFormId(undefined)).toBe('QJJ-20260615-0001')
  })

  it('recordId 为 0 时使用 1', () => {
    expect(generateLeaveFormId(0)).toBe('QJJ-20260615-0001')
  })

  it('大编号正确补零', () => {
    expect(generateLeaveFormId(123)).toBe('QJJ-20260615-0123')
  })
})

// ===================== 数据库依赖测试 =====================

describe('数据库依赖测试', () => {
  let empId: number

  beforeEach(async () => {
    // 仅 mock Date 对象（不 mock microtask/timer），避免阻塞 Dexie 异步操作
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-06-01T12:00:00'))

    // 清空所有表
    await Promise.all([
      db.employees.clear(),
      db.leaveRecords.clear(),
      db.policyConfigs.clear(),
      db.alertRecords.clear(),
    ])

    // 创建测试职工
    empId = await db.employees.add({
      code: 'EMP001',
      name: '张三',
      gender: '男',
      department: '内科',
      entryDate: '2021-06-01',
      workYears: 5,
      idCard: '230100199001011234',
      phone: '13800000001',
      status: '在职',
      createdAt: '2026-01-01T00:00:00',
      updatedAt: '2026-01-01T00:00:00',
    } as Employee)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('getUsedLeaveDays', () => {
    it('正确统计职工某假别某年已用天数', async () => {
      await db.leaveRecords.bulkAdd([
        {
          employeeId: empId,
          leaveType: '年休假',
          startDate: '2026-03-16',
          endDate: '2026-03-18',
          days: 3,
          reason: 'test',
          status: '正常',
          isExceeded: false,
          createdAt: '2026-03-01',
          updatedAt: '2026-03-01',
        },
        {
          employeeId: empId,
          leaveType: '年休假',
          startDate: '2026-04-06',
          endDate: '2026-04-07',
          days: 2,
          reason: 'test',
          status: '正常',
          isExceeded: false,
          createdAt: '2026-04-01',
          updatedAt: '2026-04-01',
        },
      ] as LeaveRecord[])

      const used = await getUsedLeaveDays(empId, '年休假', 2026)
      expect(used).toBe(5)
    })

    it('只统计指定年份的记录', async () => {
      await db.leaveRecords.bulkAdd([
        {
          employeeId: empId,
          leaveType: '年休假',
          startDate: '2025-12-01',
          endDate: '2025-12-02',
          days: 2,
          reason: 'test',
          status: '正常',
          isExceeded: false,
          createdAt: '2025-12-01',
          updatedAt: '2025-12-01',
        },
        {
          employeeId: empId,
          leaveType: '年休假',
          startDate: '2026-03-16',
          endDate: '2026-03-17',
          days: 2,
          reason: 'test',
          status: '正常',
          isExceeded: false,
          createdAt: '2026-03-01',
          updatedAt: '2026-03-01',
        },
      ] as LeaveRecord[])

      const used2026 = await getUsedLeaveDays(empId, '年休假', 2026)
      expect(used2026).toBe(2)

      const used2025 = await getUsedLeaveDays(empId, '年休假', 2025)
      expect(used2025).toBe(2)
    })

    it('无记录时返回 0', async () => {
      const used = await getUsedLeaveDays(empId, '年休假', 2026)
      expect(used).toBe(0)
    })

    it('不同假别分别统计', async () => {
      await db.leaveRecords.bulkAdd([
        {
          employeeId: empId,
          leaveType: '年休假',
          startDate: '2026-03-16',
          endDate: '2026-03-17',
          days: 2,
          reason: '',
          status: '正常',
          isExceeded: false,
          createdAt: '2026-03-01',
          updatedAt: '2026-03-01',
        },
        {
          employeeId: empId,
          leaveType: '事假',
          startDate: '2026-04-06',
          endDate: '2026-04-07',
          days: 2,
          reason: '',
          status: '正常',
          isExceeded: false,
          createdAt: '2026-04-01',
          updatedAt: '2026-04-01',
        },
      ] as LeaveRecord[])

      expect(await getUsedLeaveDays(empId, '年休假', 2026)).toBe(2)
      expect(await getUsedLeaveDays(empId, '事假', 2026)).toBe(2)
      expect(await getUsedLeaveDays(empId, '病假', 2026)).toBe(0)
    })
  })

  describe('getLeaveBalance', () => {
    it('年休假余额 = 额度 - 已用', async () => {
      await db.leaveRecords.add({
        employeeId: empId,
        leaveType: '年休假',
        startDate: '2026-03-16',
        endDate: '2026-03-18',
        days: 3,
        reason: '',
        status: '正常',
        isExceeded: false,
        createdAt: '2026-03-01',
        updatedAt: '2026-03-01',
      } as LeaveRecord)

      const employee = (await db.employees.get(empId))!
      const balance = await getLeaveBalance(employee, '年休假', 2026)

      // workYears=5 → quota=5, used=3, balance=2
      expect(balance.quota).toBe(5)
      expect(balance.used).toBe(3)
      expect(balance.balance).toBe(2)
    })

    it('未使用时余额等于额度', async () => {
      const employee = (await db.employees.get(empId))!
      const balance = await getLeaveBalance(employee, '年休假', 2026)
      expect(balance.quota).toBe(5)
      expect(balance.used).toBe(0)
      expect(balance.balance).toBe(5)
    })

    it('婚假余额使用政策配置（3+12=15天）', async () => {
      // 先写入婚假政策
      await db.policyConfigs.add({
        leaveType: '婚假',
        params: { baseDays: 3, extensionDays: 12 },
        updatedAt: '2026-01-01',
        updatedBy: '系统',
      })

      const employee = (await db.employees.get(empId))!
      const balance = await getLeaveBalance(employee, '婚假', 2026)
      expect(balance.quota).toBe(15)
      expect(balance.balance).toBe(15)
    })

    it('产假余额使用政策配置（98+90=188天）', async () => {
      await db.policyConfigs.add({
        leaveType: '产假',
        params: { baseDays: 98, rewardDays: 90 },
        updatedAt: '2026-01-01',
        updatedBy: '系统',
      })

      const employee = (await db.employees.get(empId))!
      const balance = await getLeaveBalance(employee, '产假', 2026)
      expect(balance.quota).toBe(188)
    })

    it('事假余额使用政策配置（上限30天）', async () => {
      await db.policyConfigs.add({
        leaveType: '事假',
        params: { maxDaysPerYear: 30 },
        updatedAt: '2026-01-01',
        updatedBy: '系统',
      })

      const employee = (await db.employees.get(empId))!
      const balance = await getLeaveBalance(employee, '事假', 2026)
      expect(balance.quota).toBe(30)
    })
  })

  describe('generateStatistics', () => {
    beforeEach(async () => {
      // 添加第二个职工
      await db.employees.add({
        code: 'EMP002',
        name: '李四',
        gender: '女',
        department: '外科',
        entryDate: '2016-06-01',
        workYears: 10,
        idCard: '230100199201011235',
        phone: '13800000002',
        status: '在职',
        createdAt: '2026-01-01T00:00:00',
        updatedAt: '2026-01-01T00:00:00',
      } as Employee)

      // 添加请假记录
      await db.leaveRecords.bulkAdd([
        {
          employeeId: empId,
          leaveType: '年休假',
          startDate: '2026-03-16',
          endDate: '2026-03-17',
          days: 2,
          reason: '',
          status: '正常',
          isExceeded: false,
          createdAt: '2026-03-01',
          updatedAt: '2026-03-01',
        },
        {
          employeeId: empId,
          leaveType: '病假',
          startDate: '2026-04-06',
          endDate: '2026-04-07',
          days: 2,
          reason: '',
          status: '正常',
          isExceeded: false,
          createdAt: '2026-04-01',
          updatedAt: '2026-04-01',
        },
      ] as LeaveRecord[])
    })

    it('年度统计返回所有在职职工', async () => {
      const stats = await generateStatistics(2026)
      expect(stats).toHaveLength(2)
    })

    it('统计正确汇总各假别天数', async () => {
      const stats = await generateStatistics(2026)
      const emp1Stats = stats.find((s) => s.employeeCode === 'EMP001')
      expect(emp1Stats).toBeDefined()
      expect(emp1Stats!.annualLeave).toBe(2)
      expect(emp1Stats!.sickLeave).toBe(2)
      expect(emp1Stats!.personalLeave).toBe(0)
    })

    it('按科室过滤', async () => {
      const stats = await generateStatistics(2026, '内科')
      expect(stats).toHaveLength(1)
      expect(stats[0].department).toBe('内科')
    })

    it('月度统计过滤正确月份', async () => {
      const stats = await generateStatistics(2026, undefined, 3, 'monthly')
      const emp1Stats = stats.find((s) => s.employeeCode === 'EMP001')
      expect(emp1Stats!.annualLeave).toBe(2)
      expect(emp1Stats!.sickLeave).toBe(0) // 4月的病假不在3月
    })

    it('出勤率计算正确', async () => {
      const stats = await generateStatistics(2026)
      const emp1Stats = stats.find((s) => s.employeeCode === 'EMP001')
      // shouldAttend=250, totalLeave=4, actualAttend=246
      // attendanceRate = 246/250*100 = 98.4
      expect(emp1Stats!.shouldAttend).toBe(250)
      expect(emp1Stats!.actualAttend).toBe(246)
      expect(emp1Stats!.attendanceRate).toBe(98.4)
    })

    it('排除非2026年记录', async () => {
      await db.leaveRecords.add({
        employeeId: empId,
        leaveType: '年休假',
        startDate: '2025-12-01',
        endDate: '2025-12-02',
        days: 2,
        reason: '',
        status: '正常',
        isExceeded: false,
        createdAt: '2025-12-01',
        updatedAt: '2025-12-01',
      } as LeaveRecord)

      const stats = await generateStatistics(2026)
      const emp1Stats = stats.find((s) => s.employeeCode === 'EMP001')
      // 2025年的记录不应计入2026统计
      expect(emp1Stats!.annualLeave).toBe(2)
    })
  })
})
