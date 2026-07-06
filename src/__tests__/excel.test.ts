/**
 * 单元测试：src/utils/excel.ts
 * 覆盖：parseAndValidateLeaveExcel（解析校验）、importLeaveRecords（批量导入）
 */
import { describe, it, expect, beforeEach } from 'vitest'
import * as XLSX from 'xlsx'
import {
  parseAndValidateLeaveExcel,
  importLeaveRecords,
  type ImportValidationResult,
} from '../utils/excel'
import { db } from '../db'
import type { Employee } from '../types'

// ===================== 测试辅助 =====================

/** 在内存中创建 Excel File 对象 */
function createExcelFile(rows: Record<string, unknown>[]): File {
  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1')
  const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
  return new File([buffer], 'test.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

async function seedEmployee(code: string, name: string): Promise<number> {
  return db.employees.add({
    code,
    name,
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
}

async function clearAllTables() {
  await Promise.all([
    db.employees.clear(),
    db.leaveRecords.clear(),
    db.policyConfigs.clear(),
    db.alertRecords.clear(),
  ])
}

// ===================== parseAndValidateLeaveExcel =====================

describe('parseAndValidateLeaveExcel', () => {
  beforeEach(async () => {
    await clearAllTables()
    await seedEmployee('EMP001', '张三')
    await seedEmployee('EMP002', '李四')
  })

  it('正确解析有效数据行', async () => {
    const file = createExcelFile([
      {
        职工编号: 'EMP001',
        姓名: '张三',
        假别: '年休假',
        起始日期: '2026-03-16',
        结束日期: '2026-03-17',
        天数: 2,
        事由: '回家探亲',
      },
    ])

    const results = await parseAndValidateLeaveExcel(file)

    expect(results).toHaveLength(1)
    expect(results[0].valid).toBe(true)
    expect(results[0].errors).toHaveLength(0)
    expect(results[0].row).toBe(2) // 第1行是表头，数据从第2行开始
    expect(results[0].data.职工编号).toBe('EMP001')
    expect(results[0].data.姓名).toBe('张三')
    expect(results[0].data.假别).toBe('年休假')
    expect(results[0].data.起始日期).toBe('2026-03-16')
    expect(results[0].data.结束日期).toBe('2026-03-17')
  })

  it('职工编号不存在 → 标记错误', async () => {
    const file = createExcelFile([
      {
        职工编号: 'EMP999',
        姓名: '王五',
        假别: '年休假',
        起始日期: '2026-03-16',
        结束日期: '2026-03-17',
      },
    ])

    const results = await parseAndValidateLeaveExcel(file)

    expect(results[0].valid).toBe(false)
    expect(results[0].errors).toContain('职工编号"EMP999"在系统中不存在')
  })

  it('假别不合法 → 标记错误', async () => {
    const file = createExcelFile([
      {
        职工编号: 'EMP001',
        姓名: '张三',
        假别: '年假', // 应为"年休假"
        起始日期: '2026-03-16',
        结束日期: '2026-03-17',
      },
    ])

    const results = await parseAndValidateLeaveExcel(file)

    expect(results[0].valid).toBe(false)
    expect(results[0].errors.some((e) => e.includes('假别"年假"不合法'))).toBe(true)
  })

  it('日期格式错误 → 标记错误', async () => {
    const file = createExcelFile([
      {
        职工编号: 'EMP001',
        姓名: '张三',
        假别: '年休假',
        起始日期: 'invalid-date',
        结束日期: '2026-03-17',
      },
    ])

    const results = await parseAndValidateLeaveExcel(file)

    expect(results[0].valid).toBe(false)
    expect(results[0].errors.some((e) => e.includes('起始日期格式错误'))).toBe(true)
  })

  it('起始日期晚于结束日期 → 标记错误', async () => {
    const file = createExcelFile([
      {
        职工编号: 'EMP001',
        姓名: '张三',
        假别: '年休假',
        起始日期: '2026-03-20',
        结束日期: '2026-03-16',
      },
    ])

    const results = await parseAndValidateLeaveExcel(file)

    expect(results[0].valid).toBe(false)
    expect(results[0].errors.some((e) => e.includes('起始日期不能晚于结束日期'))).toBe(true)
  })

  it('必填字段为空 → 标记多个错误', async () => {
    const file = createExcelFile([
      {
        职工编号: '',
        姓名: '',
        假别: '',
        起始日期: '',
        结束日期: '',
      },
    ])

    const results = await parseAndValidateLeaveExcel(file)

    expect(results[0].valid).toBe(false)
    expect(results[0].errors).toContain('职工编号不能为空')
    expect(results[0].errors).toContain('姓名不能为空')
    expect(results[0].errors).toContain('假别不能为空')
    expect(results[0].errors).toContain('起始日期不能为空')
    expect(results[0].errors).toContain('结束日期不能为空')
  })

  it('多行批量校验（混合有效和无效）', async () => {
    const file = createExcelFile([
      {
        职工编号: 'EMP001',
        姓名: '张三',
        假别: '年休假',
        起始日期: '2026-03-16',
        结束日期: '2026-03-17',
        天数: 2,
      },
      {
        职工编号: 'EMP999', // 不存在
        姓名: '王五',
        假别: '事假',
        起始日期: '2026-03-16',
        结束日期: '2026-03-17',
      },
      {
        职工编号: 'EMP002',
        姓名: '李四',
        假别: '病假',
        起始日期: '2026-04-06',
        结束日期: '2026-04-07',
      },
    ])

    const results = await parseAndValidateLeaveExcel(file)

    expect(results).toHaveLength(3)
    expect(results[0].valid).toBe(true)
    expect(results[0].row).toBe(2)
    expect(results[1].valid).toBe(false)
    expect(results[1].row).toBe(3)
    expect(results[2].valid).toBe(true)
    expect(results[2].row).toBe(4)
  })

  it('所有合法假别均可通过校验', async () => {
    const leaveTypes = [
      '年休假', '病假', '事假', '婚假', '产假',
      '陪产假', '丧假', '工伤假', '育儿假', '其他',
    ]
    const rows = leaveTypes.map((lt) => ({
      职工编号: 'EMP001',
      姓名: '张三',
      假别: lt,
      起始日期: '2026-03-16',
      结束日期: '2026-03-17',
    }))

    const file = createExcelFile(rows)
    const results = await parseAndValidateLeaveExcel(file)

    expect(results).toHaveLength(10)
    results.forEach((r) => {
      expect(r.valid).toBe(true)
    })
  })
})

// ===================== importLeaveRecords =====================

describe('importLeaveRecords', () => {
  beforeEach(async () => {
    await clearAllTables()
    await seedEmployee('EMP001', '张三')
    await seedEmployee('EMP002', '李四')
  })

  it('批量导入有效记录到数据库', async () => {
    const results: ImportValidationResult[] = [
      {
        row: 2,
        data: {
          职工编号: 'EMP001',
          姓名: '张三',
          假别: '年休假',
          起始日期: '2026-03-16',
          结束日期: '2026-03-17',
          天数: 2,
          事由: '探亲',
        },
        valid: true,
        errors: [],
      },
      {
        row: 3,
        data: {
          职工编号: 'EMP002',
          姓名: '李四',
          假别: '事假',
          起始日期: '2026-04-06',
          结束日期: '2026-04-07',
          天数: 2,
          事由: '',
        },
        valid: true,
        errors: [],
      },
    ]

    const importResult = await importLeaveRecords(results)

    expect(importResult.success).toBe(2)
    expect(importResult.failed).toBe(0)
    expect(importResult.errors).toHaveLength(0)

    const records = await db.leaveRecords.toArray()
    expect(records).toHaveLength(2)
    expect(records[0].leaveType).toBe('年休假')
    expect(records[0].days).toBe(2)
    expect(records[0].reason).toBe('探亲')
    expect(records[0].status).toBe('正常')
  })

  it('天数未提供时自动计算', async () => {
    const results: ImportValidationResult[] = [
      {
        row: 2,
        data: {
          职工编号: 'EMP001',
          姓名: '张三',
          假别: '年休假',
          起始日期: '2026-03-16', // 周一
          结束日期: '2026-03-20', // 周五
          // 天数未提供
        },
        valid: true,
        errors: [],
      },
    ]

    const importResult = await importLeaveRecords(results)

    expect(importResult.success).toBe(1)
    const records = await db.leaveRecords.toArray()
    expect(records).toHaveLength(1)
    // 2026-03-16(周一) ~ 2026-03-20(周五) = 5 个工作日
    expect(records[0].days).toBe(5)
  })

  it('跳过无效记录（valid=false）', async () => {
    const results: ImportValidationResult[] = [
      {
        row: 2,
        data: {
          职工编号: 'EMP001',
          姓名: '张三',
          假别: '年休假',
          起始日期: '2026-03-16',
          结束日期: '2026-03-17',
          天数: 2,
        },
        valid: true,
        errors: [],
      },
      {
        row: 3,
        data: {
          职工编号: 'EMP999',
          姓名: '无效',
          假别: '年休假',
          起始日期: '2026-03-16',
          结束日期: '2026-03-17',
        },
        valid: false,
        errors: ['职工编号"EMP999"在系统中不存在'],
      },
    ]

    const importResult = await importLeaveRecords(results)

    expect(importResult.success).toBe(1)
    const records = await db.leaveRecords.toArray()
    expect(records).toHaveLength(1)
    expect(records[0].employeeId).toBeDefined()
  })

  it('空数组导入返回全零', async () => {
    const importResult = await importLeaveRecords([])
    expect(importResult.success).toBe(0)
    expect(importResult.failed).toBe(0)
  })

  it('导入的记录包含正确的时间戳和状态', async () => {
    const results: ImportValidationResult[] = [
      {
        row: 2,
        data: {
          职工编号: 'EMP001',
          姓名: '张三',
          假别: '年休假',
          起始日期: '2026-03-16',
          结束日期: '2026-03-17',
          天数: 2,
        },
        valid: true,
        errors: [],
      },
    ]

    await importLeaveRecords(results)
    const records = await db.leaveRecords.toArray()
    expect(records[0].status).toBe('正常')
    expect(records[0].isExceeded).toBe(false)
    expect(records[0].createdAt).toBeDefined()
    expect(records[0].updatedAt).toBeDefined()
  })
})
