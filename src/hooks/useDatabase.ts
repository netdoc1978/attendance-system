import { useState, useCallback } from 'react'
import { db } from '../db'
import type {
  Employee,
  LeaveRecord,
  PolicyConfig,
  PolicyHistory,
  AlertRecord,
  Department,
} from '../types'

/**
 * 数据库 CRUD 操作封装 Hook
 * 统一提供职工、请假记录、政策、预警、科室的增删改查
 */
export function useDatabase() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /** 执行异步操作并处理加载/错误状态 */
  const execute = useCallback(async <T>(fn: () => Promise<T>): Promise<T | null> => {
    setLoading(true)
    setError(null)
    try {
      const result = await fn()
      return result
    } catch (err) {
      const message = err instanceof Error ? err.message : '操作失败'
      setError(message)
      console.error('数据库操作失败:', err)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  // ==================== 职工管理 ====================

  /** 获取所有在职职工 */
  const getActiveEmployees = useCallback(async (): Promise<Employee[]> => {
    return await db.employees.where('status').equals('在职').toArray()
  }, [])

  /** 获取所有职工（含离职） */
  const getAllEmployees = useCallback(async (): Promise<Employee[]> => {
    return await db.employees.toArray()
  }, [])

  /** 按 ID 获取职工 */
  const getEmployee = useCallback(async (id: number): Promise<Employee | undefined> => {
    return await db.employees.get(id)
  }, [])

  /** 新增职工 */
  const addEmployee = useCallback(
    async (employee: Omit<Employee, 'id'>): Promise<number> => {
      const id = await db.employees.add(employee)
      return id as number
    },
    []
  )

  /** 更新职工 */
  const updateEmployee = useCallback(
    async (id: number, changes: Partial<Employee>): Promise<void> => {
      await db.employees.update(id, changes)
    },
    []
  )

  /** 删除职工（设为离职状态） */
  const deleteEmployee = useCallback(async (id: number): Promise<void> => {
    await db.employees.update(id, { status: '离职', updatedAt: new Date().toISOString() })
  }, [])

  // ==================== 请假记录 ====================

  /** 获取所有请假记录 */
  const getAllLeaveRecords = useCallback(async (): Promise<LeaveRecord[]> => {
    return await db.leaveRecords.orderBy('createdAt').reverse().toArray()
  }, [])

  /** 按职工 ID 获取请假记录 */
  const getLeaveRecordsByEmployee = useCallback(
    async (employeeId: number): Promise<LeaveRecord[]> => {
      return await db.leaveRecords.where({ employeeId }).toArray()
    },
    []
  )

  /** 新增请假记录 */
  const addLeaveRecord = useCallback(
    async (record: Omit<LeaveRecord, 'id'>): Promise<number> => {
      const id = await db.leaveRecords.add(record)
      return id as number
    },
    []
  )

  /** 更新请假记录 */
  const updateLeaveRecord = useCallback(
    async (id: number, changes: Partial<LeaveRecord>): Promise<void> => {
      await db.leaveRecords.update(id, changes)
    },
    []
  )

  /** 删除请假记录 */
  const deleteLeaveRecord = useCallback(async (id: number): Promise<void> => {
    await db.leaveRecords.delete(id)
  }, [])

  /** 批量新增请假记录 */
  const bulkAddLeaveRecords = useCallback(
    async (records: Omit<LeaveRecord, 'id'>[]): Promise<void> => {
      await db.leaveRecords.bulkAdd(records)
    },
    []
  )

  // ==================== 政策配置 ====================

  /** 获取所有政策配置 */
  const getAllPolicies = useCallback(async (): Promise<PolicyConfig[]> => {
    return await db.policyConfigs.toArray()
  }, [])

  /** 按假别获取政策配置 */
  const getPolicy = useCallback(
    async (leaveType: string): Promise<PolicyConfig | undefined> => {
      return await db.policyConfigs.where('leaveType').equals(leaveType).first()
    },
    []
  )

  /** 更新政策配置 */
  const updatePolicy = useCallback(
    async (id: number, changes: Partial<PolicyConfig>): Promise<void> => {
      await db.policyConfigs.update(id, changes)
    },
    []
  )

  // ==================== 政策历史 ====================

  /** 获取政策修改历史 */
  const getPolicyHistory = useCallback(
    async (leaveType?: string): Promise<PolicyHistory[]> => {
      if (leaveType) {
        return await db.policyHistories
          .where('leaveType')
          .equals(leaveType)
          .reverse()
          .toArray()
      }
      return await db.policyHistories.orderBy('updatedAt').reverse().toArray()
    },
    []
  )

  /** 新增政策修改历史记录 */
  const addPolicyHistory = useCallback(
    async (history: Omit<PolicyHistory, 'id'>): Promise<void> => {
      await db.policyHistories.add(history)
    },
    []
  )

  // ==================== 预警记录 ====================

  /** 获取所有预警记录 */
  const getAllAlerts = useCallback(async (): Promise<AlertRecord[]> => {
    return await db.alertRecords.orderBy('createdAt').reverse().toArray()
  }, [])

  /** 获取未处理预警 */
  const getUnhandledAlerts = useCallback(async (): Promise<AlertRecord[]> => {
    const all = await db.alertRecords.toArray()
    return all.filter((a) => !a.isHandled)
  }, [])

  /** 新增预警记录 */
  const addAlert = useCallback(
    async (alert: Omit<AlertRecord, 'id'>): Promise<number> => {
      const id = await db.alertRecords.add(alert)
      return id as number
    },
    []
  )

  /** 标记预警为已处理 */
  const handleAlert = useCallback(async (id: number): Promise<void> => {
    await db.alertRecords.update(id, { isHandled: true })
  }, [])

  /** 删除预警记录 */
  const deleteAlert = useCallback(async (id: number): Promise<void> => {
    await db.alertRecords.delete(id)
  }, [])

  // ==================== 科室管理 ====================

  /** 获取所有科室 */
  const getAllDepartments = useCallback(async (): Promise<Department[]> => {
    return await db.departments.toArray()
  }, [])

  /** 新增科室 */
  const addDepartment = useCallback(
    async (name: string): Promise<number> => {
      const id = await db.departments.add({
        name,
        createdAt: new Date().toISOString(),
      })
      return id as number
    },
    []
  )

  // ==================== 数据备份 ====================

  /** 导出全部数据 */
  const exportAllData = useCallback(async (): Promise<string> => {
    const [employees, leaveRecords, policyConfigs, policyHistories, alertRecords, departments] =
      await Promise.all([
        db.employees.toArray(),
        db.leaveRecords.toArray(),
        db.policyConfigs.toArray(),
        db.policyHistories.toArray(),
        db.alertRecords.toArray(),
        db.departments.toArray(),
      ])

    return JSON.stringify(
      {
        employees,
        leaveRecords,
        policyConfigs,
        policyHistories,
        alertRecords,
        departments,
        exportDate: new Date().toISOString(),
        version: '1.0.0',
      },
      null,
      2
    )
  }, [])

  /** 从备份 JSON 导入数据 */
  const importAllData = useCallback(async (jsonStr: string): Promise<void> => {
    const data = JSON.parse(jsonStr)

    await db.transaction('rw', db.tables, async () => {
      if (data.employees) {
        await db.employees.clear()
        await db.employees.bulkAdd(data.employees)
      }
      if (data.leaveRecords) {
        await db.leaveRecords.clear()
        await db.leaveRecords.bulkAdd(data.leaveRecords)
      }
      if (data.policyConfigs) {
        await db.policyConfigs.clear()
        await db.policyConfigs.bulkAdd(data.policyConfigs)
      }
      if (data.policyHistories) {
        await db.policyHistories.clear()
        await db.policyHistories.bulkAdd(data.policyHistories)
      }
      if (data.alertRecords) {
        await db.alertRecords.clear()
        await db.alertRecords.bulkAdd(data.alertRecords)
      }
      if (data.departments) {
        await db.departments.clear()
        await db.departments.bulkAdd(data.departments)
      }
    })
  }, [])

  /** 清空所有业务数据 */
  const clearAllData = useCallback(async (): Promise<void> => {
    await db.transaction('rw', [db.employees, db.leaveRecords, db.alertRecords], async () => {
      await db.employees.clear()
      await db.leaveRecords.clear()
      await db.alertRecords.clear()
    })
  }, [])

  return {
    loading,
    error,
    execute,
    // 职工
    getActiveEmployees,
    getAllEmployees,
    getEmployee,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    // 请假记录
    getAllLeaveRecords,
    getLeaveRecordsByEmployee,
    addLeaveRecord,
    updateLeaveRecord,
    deleteLeaveRecord,
    bulkAddLeaveRecords,
    // 政策
    getAllPolicies,
    getPolicy,
    updatePolicy,
    // 政策历史
    getPolicyHistory,
    addPolicyHistory,
    // 预警
    getAllAlerts,
    getUnhandledAlerts,
    addAlert,
    handleAlert,
    deleteAlert,
    // 科室
    getAllDepartments,
    addDepartment,
    // 数据备份
    exportAllData,
    importAllData,
    clearAllData,
  }
}
