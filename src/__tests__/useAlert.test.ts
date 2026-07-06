/**
 * 单元测试：src/hooks/useAlert.ts
 * 覆盖：checkSingleRecord（各假别预警预检）、runAlertChecks（预警规则引擎）、
 *       executeAlertChecks（写入数据库+去重）、getStartupAlerts（启动弹窗）
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useAlertEngine } from '../hooks/useAlert'
import { db } from '../db'
import type { Employee, LeaveRecord, AlertRecord } from '../types'

// ===================== 测试辅助 =====================

async function clearAllTables() {
  await Promise.all([
    db.employees.clear(),
    db.leaveRecords.clear(),
    db.policyConfigs.clear(),
    db.policyHistories.clear(),
    db.alertRecords.clear(),
    db.departments.clear(),
  ])
}

async function createEmployee(overrides: Partial<Employee> = {}): Promise<Employee> {
  const id = await db.employees.add({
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
    ...overrides,
  } as Employee)
  return (await db.employees.get(id))!
}

async function addLeaveRecord(
  employeeId: number,
  leaveType: LeaveRecord['leaveType'],
  startDate: string,
  endDate: string,
  days: number
): Promise<void> {
  await db.leaveRecords.add({
    employeeId,
    leaveType,
    startDate,
    endDate,
    days,
    reason: 'test',
    status: '正常',
    isExceeded: false,
    createdAt: '2026-01-01T00:00:00',
    updatedAt: '2026-01-01T00:00:00',
  } as LeaveRecord)
}

// ===================== checkSingleRecord =====================

describe('useAlertEngine - checkSingleRecord', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-06-01T12:00:00'))
    await clearAllTables()
  })
  afterEach(() => vi.useRealTimers())

  it('年休假将超额 → exceeded=true, severity=medium', async () => {
    const emp = await createEmployee({ workYears: 5 }) // quota = 5
    await addLeaveRecord(emp.id!, '年休假', '2026-03-16', '2026-03-19', 4) // used = 4

    const { result } = renderHook(() => useAlertEngine())
    let res: any
    await act(async () => {
      res = await result.current.checkSingleRecord(emp, '年休假', 2) // total = 6 > 5
    })
    expect(res.isExceeded).toBe(true)
    expect(res.severity).toBe('medium')
    expect(res.message).toContain('年休假')
  })

  it('年休假未超额 → exceeded=false', async () => {
    const emp = await createEmployee({ workYears: 5 }) // quota = 5
    await addLeaveRecord(emp.id!, '年休假', '2026-03-16', '2026-03-19', 4) // used = 4

    const { result } = renderHook(() => useAlertEngine())
    let res: any
    await act(async () => {
      res = await result.current.checkSingleRecord(emp, '年休假', 1) // total = 5, not > 5
    })
    expect(res.isExceeded).toBe(false)
  })

  it('病假将超医疗期 → exceeded=true, severity=high', async () => {
    // workYears=5 → medicalPeriod=6 → maxDays=180
    const emp = await createEmployee({ workYears: 5 })
    await addLeaveRecord(emp.id!, '病假', '2026-01-01', '2026-06-30', 175) // used = 175

    const { result } = renderHook(() => useAlertEngine())
    let res: any
    await act(async () => {
      res = await result.current.checkSingleRecord(emp, '病假', 10) // total = 185 > 180
    })
    expect(res.isExceeded).toBe(true)
    expect(res.severity).toBe('high')
    expect(res.message).toContain('病假')
  })

  it('病假未超医疗期 → exceeded=false', async () => {
    const emp = await createEmployee({ workYears: 5 })
    await addLeaveRecord(emp.id!, '病假', '2026-01-01', '2026-06-30', 170)

    const { result } = renderHook(() => useAlertEngine())
    let res: any
    await act(async () => {
      res = await result.current.checkSingleRecord(emp, '病假', 5) // total = 175, not > 180
    })
    expect(res.isExceeded).toBe(false)
  })

  it('事假将超阈值(>20天) → exceeded=true, severity=medium', async () => {
    const emp = await createEmployee()
    await addLeaveRecord(emp.id!, '事假', '2026-01-01', '2026-01-28', 18) // used = 18

    const { result } = renderHook(() => useAlertEngine())
    let res: any
    await act(async () => {
      res = await result.current.checkSingleRecord(emp, '事假', 3) // total = 21 > 20
    })
    expect(res.isExceeded).toBe(true)
    expect(res.severity).toBe('medium')
    expect(res.message).toContain('事假')
  })

  it('事假等于阈值(=20天) → exceeded=false', async () => {
    const emp = await createEmployee()
    await addLeaveRecord(emp.id!, '事假', '2026-01-01', '2026-01-28', 18)

    const { result } = renderHook(() => useAlertEngine())
    let res: any
    await act(async () => {
      res = await result.current.checkSingleRecord(emp, '事假', 2) // total = 20, not > 20
    })
    expect(res.isExceeded).toBe(false)
  })

  it('丧假单次超限(>3天) → exceeded=true, severity=low', async () => {
    const emp = await createEmployee()

    const { result } = renderHook(() => useAlertEngine())
    let res: any
    await act(async () => {
      res = await result.current.checkSingleRecord(emp, '丧假', 4) // 4 > 3
    })
    expect(res.isExceeded).toBe(true)
    expect(res.severity).toBe('low')
  })

  it('丧假等于上限(=3天) → exceeded=false', async () => {
    const emp = await createEmployee()

    const { result } = renderHook(() => useAlertEngine())
    let res: any
    await act(async () => {
      res = await result.current.checkSingleRecord(emp, '丧假', 3) // 3, not > 3
    })
    expect(res.isExceeded).toBe(false)
  })

  it('工伤假将超期(>360天) → exceeded=true, severity=high', async () => {
    const emp = await createEmployee()
    await addLeaveRecord(emp.id!, '工伤假', '2026-01-01', '2026-12-31', 350) // used = 350

    const { result } = renderHook(() => useAlertEngine())
    let res: any
    await act(async () => {
      res = await result.current.checkSingleRecord(emp, '工伤假', 20) // total = 370 > 360
    })
    expect(res.isExceeded).toBe(true)
    expect(res.severity).toBe('high')
  })

  it('婚假/产假/陪产假/育儿假 → exceeded=false（无预警规则）', async () => {
    const emp = await createEmployee()
    const { result } = renderHook(() => useAlertEngine())

    for (const type of ['婚假', '产假', '陪产假', '育儿假'] as const) {
      let res: any
      await act(async () => {
        res = await result.current.checkSingleRecord(emp, type, 100)
      })
      expect(res.isExceeded).toBe(false)
    }
  })
})

// ===================== runAlertChecks =====================

describe('useAlertEngine - runAlertChecks', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-06-01T12:00:00'))
    await clearAllTables()
  })
  afterEach(() => vi.useRealTimers())

  it('年休假已超额 → 产生 medium 预警', async () => {
    const emp = await createEmployee({ workYears: 5 }) // quota = 5
    await addLeaveRecord(emp.id!, '年休假', '2026-03-02', '2026-03-09', 6) // used = 6 > 5

    const { result } = renderHook(() => useAlertEngine())
    let alerts: any[]
    await act(async () => {
      alerts = await result.current.runAlertChecks()
    })
    const target = alerts!.find((a) => a.alertType === 'annual_exceeded')
    expect(target).toBeDefined()
    expect(target!.severity).toBe('medium')
    expect(target!.employeeId).toBe(emp.id)
  })

  it('病假超医疗期 → 产生 high 预警', async () => {
    const emp = await createEmployee({ workYears: 5 }) // medicalPeriod=6, maxDays=180
    await addLeaveRecord(emp.id!, '病假', '2026-01-01', '2026-06-30', 185) // 185 > 180

    const { result } = renderHook(() => useAlertEngine())
    let alerts: any[]
    await act(async () => {
      alerts = await result.current.runAlertChecks()
    })
    const target = alerts!.find((a) => a.alertType === 'sick_leave_exceeded')
    expect(target).toBeDefined()
    expect(target!.severity).toBe('high')
  })

  it('事假超阈值 → 产生 medium 预警', async () => {
    const emp = await createEmployee()
    await addLeaveRecord(emp.id!, '事假', '2026-01-01', '2026-01-31', 21) // 21 > 20

    const { result } = renderHook(() => useAlertEngine())
    let alerts: any[]
    await act(async () => {
      alerts = await result.current.runAlertChecks()
    })
    const target = alerts!.find((a) => a.alertType === 'personal_leave_exceeded')
    expect(target).toBeDefined()
    expect(target!.severity).toBe('medium')
  })

  it('工伤假超期 → 产生 high 预警', async () => {
    const emp = await createEmployee()
    await addLeaveRecord(emp.id!, '工伤假', '2026-01-01', '2026-12-31', 370) // 370 > 360

    const { result } = renderHook(() => useAlertEngine())
    let alerts: any[]
    await act(async () => {
      alerts = await result.current.runAlertChecks()
    })
    const target = alerts!.find((a) => a.alertType === 'work_injury_exceeded')
    expect(target).toBeDefined()
    expect(target!.severity).toBe('high')
  })

  it('丧假单次超限 → 产生 low 预警', async () => {
    const emp = await createEmployee()
    await addLeaveRecord(emp.id!, '丧假', '2026-03-01', '2026-03-05', 4) // 4 > 3

    const { result } = renderHook(() => useAlertEngine())
    let alerts: any[]
    await act(async () => {
      alerts = await result.current.runAlertChecks()
    })
    const target = alerts!.find((a) => a.alertType === 'funeral_leave_exceeded')
    expect(target).toBeDefined()
    expect(target!.severity).toBe('low')
  })

  it('正常记录不产生预警', async () => {
    const emp = await createEmployee({ workYears: 5 })
    await addLeaveRecord(emp.id!, '年休假', '2026-03-02', '2026-03-04', 3) // 3 < 5
    await addLeaveRecord(emp.id!, '事假', '2026-03-10', '2026-03-11', 2) // 2 < 20

    const { result } = renderHook(() => useAlertEngine())
    let alerts: any[]
    await act(async () => {
      alerts = await result.current.runAlertChecks()
    })
    expect(alerts!).toHaveLength(0)
  })

  it('已有未处理预警不重复产生（去重）', async () => {
    const emp = await createEmployee({ workYears: 5 })
    await addLeaveRecord(emp.id!, '年休假', '2026-03-02', '2026-03-09', 6) // used > quota

    // 手动添加一个未处理的预警
    await db.alertRecords.add({
      employeeId: emp.id!,
      leaveRecordId: 0,
      alertType: 'annual_exceeded',
      message: '已存在预警',
      severity: 'medium',
      isHandled: false,
      createdAt: '2026-03-01T00:00:00',
    } as AlertRecord)

    const { result } = renderHook(() => useAlertEngine())
    let alerts: any[]
    await act(async () => {
      alerts = await result.current.runAlertChecks()
    })
    // 已有未处理预警 → 不重复产生
    const target = alerts!.find(
      (a) => a.alertType === 'annual_exceeded' && a.employeeId === emp.id
    )
    expect(target).toBeUndefined()
  })

  it('已处理的预警可重新触发', async () => {
    const emp = await createEmployee({ workYears: 5 })
    await addLeaveRecord(emp.id!, '年休假', '2026-03-02', '2026-03-09', 6)

    // 添加一个已处理的预警
    await db.alertRecords.add({
      employeeId: emp.id!,
      leaveRecordId: 0,
      alertType: 'annual_exceeded',
      message: '已处理预警',
      severity: 'medium',
      isHandled: true,
      createdAt: '2026-03-01T00:00:00',
    } as AlertRecord)

    const { result } = renderHook(() => useAlertEngine())
    let alerts: any[]
    await act(async () => {
      alerts = await result.current.runAlertChecks()
    })
    // 已处理 → 可以重新触发
    const target = alerts!.find(
      (a) => a.alertType === 'annual_exceeded' && a.employeeId === emp.id
    )
    expect(target).toBeDefined()
  })

  it('排除离职员工', async () => {
    await createEmployee({ workYears: 5, status: '离职', code: 'EMP_OFF' })
    // 离职员工有超额年休假
    const offEmp = await db.employees.where('code').equals('EMP_OFF').first()
    if (offEmp?.id) {
      await addLeaveRecord(offEmp.id, '年休假', '2026-03-02', '2026-03-09', 6)
    }

    const { result } = renderHook(() => useAlertEngine())
    let alerts: any[]
    await act(async () => {
      alerts = await result.current.runAlertChecks()
    })
    expect(alerts!).toHaveLength(0)
  })
})

// ===================== executeAlertChecks =====================

describe('useAlertEngine - executeAlertChecks', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-06-01T12:00:00'))
    await clearAllTables()
  })
  afterEach(() => vi.useRealTimers())

  it('执行预警检查并写入数据库', async () => {
    const emp = await createEmployee({ workYears: 5 })
    await addLeaveRecord(emp.id!, '年休假', '2026-03-02', '2026-03-09', 6)

    const { result } = renderHook(() => useAlertEngine())
    let count: number
    await act(async () => {
      count = await result.current.executeAlertChecks()
    })
    expect(count!).toBe(1)

    const dbAlerts = await db.alertRecords.toArray()
    expect(dbAlerts).toHaveLength(1)
    expect(dbAlerts[0].alertType).toBe('annual_exceeded')
    expect(dbAlerts[0].isHandled).toBe(false)
  })

  it('重复执行不产生重复预警', async () => {
    const emp = await createEmployee({ workYears: 5 })
    await addLeaveRecord(emp.id!, '年休假', '2026-03-02', '2026-03-09', 6)

    const { result } = renderHook(() => useAlertEngine())

    await act(async () => {
      await result.current.executeAlertChecks()
    })
    await act(async () => {
      await result.current.executeAlertChecks()
    })

    const dbAlerts = await db.alertRecords.toArray()
    expect(dbAlerts).toHaveLength(1)
  })
})

// ===================== getStartupAlerts =====================

describe('useAlertEngine - getStartupAlerts', () => {
  beforeEach(async () => {
    await clearAllTables()
  })

  it('返回未处理预警，按创建时间倒序', async () => {
    await db.alertRecords.bulkAdd([
      {
        employeeId: 1,
        leaveRecordId: 0,
        alertType: 'annual_exceeded',
        message: '旧预警',
        severity: 'medium',
        isHandled: false,
        createdAt: '2026-01-01T00:00:00',
      },
      {
        employeeId: 2,
        leaveRecordId: 0,
        alertType: 'sick_leave_exceeded',
        message: '新预警',
        severity: 'high',
        isHandled: false,
        createdAt: '2026-06-01T00:00:00',
      },
      {
        employeeId: 3,
        leaveRecordId: 0,
        alertType: 'work_injury_exceeded',
        message: '已处理预警',
        severity: 'high',
        isHandled: true,
        createdAt: '2026-03-01T00:00:00',
      },
    ] as AlertRecord[])

    const { result } = renderHook(() => useAlertEngine())
    let alerts: AlertRecord[]
    await act(async () => {
      alerts = await result.current.getStartupAlerts()
    })

    expect(alerts!).toHaveLength(2) // 排除已处理的
    expect(alerts![0].message).toBe('新预警') // 最新的在前
    expect(alerts![1].message).toBe('旧预警')
  })

  it('无预警时返回空数组', async () => {
    const { result } = renderHook(() => useAlertEngine())
    let alerts: AlertRecord[]
    await act(async () => {
      alerts = await result.current.getStartupAlerts()
    })
    expect(alerts!).toHaveLength(0)
  })
})
