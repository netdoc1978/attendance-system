import * as XLSX from 'xlsx'
import dayjs from 'dayjs'
import { db } from '../db'
import type { LeaveRecord, LeaveType, StatisticsData, Employee, EmployeeImportRow, EmployeeImportResult } from '../types'
import { calculateLeaveDays, LEAVE_TYPES, calculateWorkYears, getAnnualLeaveDays } from '../constants/policies'

/**
 * Excel 导入导出工具
 */

/** Excel 导入行接口 */
export interface ImportLeaveRow {
  职工编号: string
  姓名: string
  假别: string
  起始日期: string
  结束日期: string
  天数?: number
  事由?: string
}

/** 导入校验结果 */
export interface ImportValidationResult {
  row: number
  data: ImportLeaveRow
  valid: boolean
  errors: string[]
}

/** 导入结果 */
export interface ImportResult {
  success: number
  failed: number
  errors: { row: number; message: string }[]
}

/**
 * 下载请假记录 Excel 模板
 */
export function downloadLeaveTemplate(): void {
  const templateData: Partial<ImportLeaveRow>[] = [
    {
      职工编号: 'EMP001',
      姓名: '张三',
      假别: '年休假',
      起始日期: '2026-01-15',
      结束日期: '2026-01-16',
      天数: 2,
      事由: '示例：回家探亲',
    },
  ]

  const ws = XLSX.utils.json_to_sheet(templateData)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '请假记录模板')
  XLSX.writeFile(wb, '请假记录导入模板.xlsx')
}

/**
 * 解析 Excel 文件并校验数据
 */
export async function parseAndValidateLeaveExcel(
  file: File
): Promise<ImportValidationResult[]> {
  const arrayBuffer = await file.arrayBuffer()
  const workbook = XLSX.read(arrayBuffer, { type: 'array' })
  const sheetName = workbook.SheetNames[0]
  const sheet = workbook.Sheets[sheetName]
  const jsonData = XLSX.utils.sheet_to_json<ImportLeaveRow>(sheet)

  // 预加载所有职工编号用于校验
  const employees = await db.employees.toArray()
  const empCodeSet = new Set(employees.map((e) => e.code))

  const validLeaveTypes = LEAVE_TYPES as readonly string[]

  const results: ImportValidationResult[] = jsonData.map((row, index) => {
    const errors: string[] = []
    const rowNum = index + 2 // Excel 行号（第 1 行为表头）

    // 必填字段校验
    if (!row.职工编号 || String(row.职工编号).trim() === '') {
      errors.push('职工编号不能为空')
    } else if (!empCodeSet.has(String(row.职工编号).trim())) {
      errors.push(`职工编号"${row.职工编号}"在系统中不存在`)
    }

    if (!row.姓名 || String(row.姓名).trim() === '') {
      errors.push('姓名不能为空')
    }

    if (!row.假别 || String(row.假别).trim() === '') {
      errors.push('假别不能为空')
    } else if (!validLeaveTypes.includes(String(row.假别).trim())) {
      errors.push(`假别"${row.假别}"不合法，可选：${validLeaveTypes.join('、')}`)
    }

    if (!row.起始日期 || String(row.起始日期).trim() === '') {
      errors.push('起始日期不能为空')
    } else if (!isValidDate(String(row.起始日期))) {
      errors.push('起始日期格式错误，应为 YYYY-MM-DD')
    }

    if (!row.结束日期 || String(row.结束日期).trim() === '') {
      errors.push('结束日期不能为空')
    } else if (!isValidDate(String(row.结束日期))) {
      errors.push('结束日期格式错误，应为 YYYY-MM-DD')
    }

    // 日期逻辑校验
    if (
      row.起始日期 &&
      row.结束日期 &&
      isValidDate(String(row.起始日期)) &&
      isValidDate(String(row.结束日期)) &&
      dayjs(String(row.起始日期)).isAfter(dayjs(String(row.结束日期)))
    ) {
      errors.push('起始日期不能晚于结束日期')
    }

    return {
      row: rowNum,
      data: {
        ...row,
        职工编号: String(row.职工编号 || '').trim(),
        姓名: String(row.姓名 || '').trim(),
        假别: String(row.假别 || '').trim(),
        起始日期: formatDateString(String(row.起始日期 || '')),
        结束日期: formatDateString(String(row.结束日期 || '')),
      },
      valid: errors.length === 0,
      errors,
    }
  })

  return results
}

/**
 * 批量导入校验通过的请假记录到数据库
 */
export async function importLeaveRecords(
  results: ImportValidationResult[]
): Promise<ImportResult> {
  const validResults = results.filter((r) => r.valid)
  const importResult: ImportResult = { success: 0, failed: 0, errors: [] }
  const now = new Date().toISOString()

  for (const result of validResults) {
    try {
      const employee = await db.employees
        .where('code')
        .equals(result.data.职工编号)
        .first()

      if (!employee || !employee.id) {
        importResult.failed++
        importResult.errors.push({ row: result.row, message: '职工不存在' })
        continue
      }

      // 天数：如果 Excel 中未提供，则自动计算
      const days =
        result.data.天数 && result.data.天数 > 0
          ? result.data.天数
          : calculateLeaveDays(
              result.data.起始日期,
              result.data.结束日期,
              result.data.假别
            )

      const record: Omit<LeaveRecord, 'id'> = {
        employeeId: employee.id,
        leaveType: result.data.假别 as LeaveType,
        startDate: result.data.起始日期,
        endDate: result.data.结束日期,
        days,
        reason: result.data.事由 || '',
        status: '正常',
        isExceeded: false,
        createdAt: now,
        updatedAt: now,
      }

      await db.leaveRecords.add(record)
      importResult.success++
    } catch (error) {
      importResult.failed++
      importResult.errors.push({
        row: result.row,
        message: error instanceof Error ? error.message : '未知错误',
      })
    }
  }

  return importResult
}

/**
 * 导出考勤统计报表为 Excel
 */
export function exportStatisticsExcel(
  data: StatisticsData[],
  periodLabel: string
): void {
  const exportData = data.map((s) => ({
    职工编号: s.employeeCode,
    姓名: s.employeeName,
    科室: s.department,
    应出勤天数: s.shouldAttend,
    实际出勤天数: s.actualAttend,
    出勤率: `${s.attendanceRate}%`,
    年休假: s.annualLeave,
    病假: s.sickLeave,
    事假: s.personalLeave,
    婚假: s.marriageLeave,
    产假: s.maternityLeave,
    陪产假: s.paternityLeave,
    丧假: s.funeralLeave,
    工伤假: s.workInjuryLeave,
    育儿假: s.parentingLeave,
    其他: s.otherLeave,
  }))

  const ws = XLSX.utils.json_to_sheet(exportData)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '考勤统计')
  XLSX.writeFile(wb, `考勤统计_${periodLabel}.xlsx`)
}

/**
 * 导出职工列表为 Excel
 */
export async function exportEmployeesExcel(): Promise<void> {
  const employees = await db.employees.where('status').equals('在职').toArray()

  const data = employees.map((emp) => ({
    职工编号: emp.code,
    姓名: emp.name,
    性别: emp.gender,
    科室: emp.department,
    入职日期: emp.entryDate,
    工龄: `${(emp.workYears || calculateWorkYears(emp.entryDate)).toFixed(1)}年`,
    年休假天数: getAnnualLeaveDays(emp.workYears || calculateWorkYears(emp.entryDate)),
    身份证号: emp.idCard,
    联系电话: emp.phone,
    状态: emp.status,
  }))

  const ws = XLSX.utils.json_to_sheet(data)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '职工列表')
  XLSX.writeFile(wb, `职工列表_${dayjs().format('YYYYMMDD')}.xlsx`)
}

// ===================== 职工批量导入 =====================

/**
 * 下载职工导入 Excel 模板
 * 模板列：职工编号 | 姓名 | 性别 | 科室 | 入职日期 | 身份证号 | 联系电话 | 工龄（可选）
 *
 * 实现说明：SheetJS 0.18.5 存在 dataValidation 写入 bug（只读不写），
 * 因此改用预先生成的静态模板文件（public/职工导入模板.xlsx），
 * 该文件由 openpyxl 生成，已含 D 列科室下拉验证（29个科室，D2:D101）。
 */
export async function downloadEmployeeTemplate(): Promise<void> {
  const filename = '职工导入模板.xlsx'
  try {
    const response = await fetch(`/${filename}`)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (err) {
    console.error('下载模板失败:', err)
    alert('模板下载失败，请刷新页面后重试。')
  }
}

/**
 * 解析职工 Excel 文件并校验数据
 *
 * 科室校验规则（2026-07-02 变更）：
 *  - 科室必填
 *  - 若科室名称在数据库科室列表中 → 正常写入
 *  - 若科室名称不在列表中 → 自动归类为"其它"（允许导入，数据存为"其它"）
 *
 * 其他校验规则：
 *  - 姓名：必填
 *  - 性别：必填，必须为"男"或"女"
 *  - 入职日期：必填，格式 YYYY-MM-DD，不能晚于今天
 *  - 身份证号：可选，若填写需校验长度（15或18位）
 *  - 联系电话：可选
 *  - 职工编号：可选，留空则系统自动生成
 *  - 工龄：可选，留空则根据入职日期计算
 */
export async function parseAndValidateEmployeeExcel(
  file: File
): Promise<EmployeeImportResult> {
  const arrayBuffer = await file.arrayBuffer()
  const workbook = XLSX.read(arrayBuffer, { type: 'array' })
  if (workbook.SheetNames.length === 0) {
    return {
      validRows: [],
      invalidRows: [],
      totalCount: 0,
      debug: { sheetName: '', sheetRange: '', firstDataRow: 0, lastRow: 0, idCardSamples: {}, error: 'Excel 文件中没有工作表' },
    }
  }

  // 优先查找"职工导入模板"sheet，找不到则用第一个 sheet
  const templateSheetName = workbook.SheetNames.find(name => name.includes('导入') || name.includes('职工'))
  const sheetName = templateSheetName || workbook.SheetNames[0]
  const sheet = workbook.Sheets[sheetName]
  const sheetRange = sheet['!ref'] || 'A1'

  // 定义列名到列字母的映射（基于模板表头顺序）
  // A=职工编号 B=姓名 C=性别 D=科室 E=入职日期 F=身份证号 G=联系电话 H=工龄（可选）
  const COL_LETTERS: Record<string, string> = {
    职工编号: 'A',
    姓名: 'B',
    性别: 'C',
    科室: 'D',
    入职日期: 'E',
    身份证号: 'F',
    联系电话: 'G',
    '工龄（可选）': 'H',
  }

  // 从 sheet 中直接提取每行数据，精确到单元格，避免 sheet_to_json 的隐式行为
  const range = XLSX.utils.decode_range(sheetRange)
  const firstDataRow = range.s.r + 1 // 数据从第 2 行开始（第 1 行是表头）
  const lastRow = range.e.r

  // 构建 idCard 原始值映射（处理超长数字精度丢失）
  const idCardRawMap: Record<number, string> = {}
  for (let r = firstDataRow; r <= lastRow; r++) {
    const cellRef = `F${r + 1}` // XLSX 行号从 0 开始，Excel 行号从 1 开始
    const cell = sheet[cellRef]
    if (cell) {
      if (cell.t === 's' || cell.t === 'str') {
        idCardRawMap[r + 1] = String(cell.v || '').trim()
      } else if (cell.t === 'n') {
        idCardRawMap[r + 1] = String(cell.v)
      }
    }
  }

  // 动态加载数据库科室列表，不使用硬编码的 DEFAULT_DEPARTMENTS
  const dbDepts = await db.departments.toArray()
  const validDeptSet = new Set(dbDepts.map((d) => d.name))
  const today = dayjs()

  const validRows: EmployeeImportRow[] = []
  const invalidRows: { row: number; data: any; errors: string[] }[] = []

  // 逐行解析，精确读取每个单元格
  for (let r = firstDataRow; r <= lastRow; r++) {
    const excelRowNum = r + 1 // Excel 显示的行号（1-based）
    const errors: string[] = []

    const raw = (col: string): string => {
      const colLetter = COL_LETTERS[col]
      if (!colLetter) return ''
      const ref = `${colLetter}${excelRowNum}`
      const cell = sheet[ref]
      if (!cell) return ''
      if (cell.t === 's' || cell.t === 'str') return String(cell.v || '').trim()
      if (cell.t === 'n') return String(cell.v).trim()
      return String(cell.v || '').trim()
    }

    const name = raw('姓名')
    const gender = raw('性别')
    const department = raw('科室')
    const entryDateRaw = raw('入职日期')
    const idCardFromRaw = idCardRawMap[excelRowNum] || raw('身份证号')
    const phone = raw('联系电话')
    const code = raw('职工编号') // 职工编号在 A 列
    const workYearsRaw = raw('工龄（可选）') // 工龄在 H 列

    // 姓名：必填，非空
    if (!name) {
      errors.push('姓名不能为空')
    }

    // 性别：必填，必须为"男"或"女"
    if (!gender) {
      errors.push('性别不能为空')
    } else if (gender !== '男' && gender !== '女') {
      errors.push('性别必须为"男"或"女"')
    }

    // 科室：必填；不匹配时自动归类为"其它"（不报错，提示在预览中体现）
    if (!department) {
      errors.push('科室不能为空')
    }

    // 入职日期：必填，格式 YYYY-MM-DD，不能晚于今天
    let entryDate = ''
    if (!entryDateRaw) {
      errors.push('入职日期不能为空')
    } else {
      entryDate = formatDateString(entryDateRaw)
      if (!isValidDate(entryDate)) {
        errors.push('入职日期格式错误，应为 YYYY-MM-DD')
      } else if (dayjs(entryDate).isAfter(today, 'day')) {
        errors.push('入职日期不能晚于今天')
      }
    }

    // 身份证号：可选，若填写需校验长度（15或18位）
    const idCard = idCardFromRaw
    if (idCard && idCard.length !== 15 && idCard.length !== 18) {
      if (idCard.length === 15 && raw('身份证号').length > 15) {
        errors.push('身份证号在 Excel 中被截断（超过 15 位精度丢失），请在 Excel 中将身份证号列设置为文本格式后重新填写导入')
      } else {
        errors.push('身份证号长度必须为15位或18位')
      }
    }

    // 跳过空行（没有任何填写内容的行）
    const hasAnyData = name || gender || department || entryDateRaw || idCard || phone || code
    if (!hasAnyData) {
      continue // 跳过空行，不计入任何列表
    }

    // 工龄：可选，留空则根据入职日期计算
    let workYears: number | undefined
    if (workYearsRaw && workYearsRaw.trim() !== '') {
      workYears = Number(workYearsRaw)
      if (isNaN(workYears) || workYears < 0) {
        errors.push('工龄必须为非负数字')
      }
    }

    if (errors.length > 0) {
      invalidRows.push({
        row: excelRowNum,
        data: { 姓名: name, 性别: gender, 科室: department, 入职日期: entryDateRaw, 身份证号: idCard },
        errors,
      })
    } else {
      // 科室标准化：
      // - 在数据库科室列表中 → 直接使用原名
      // - 不在列表中（包括手动输入的非标准名称）→ department 存"其它"，originalDepartment 保留原始值
      const isValidDept = department && validDeptSet.has(department)
      const normalizedDept = isValidDept ? department : '其它'
      validRows.push({
        code,
        name,
        gender: gender as '男' | '女',
        department: normalizedDept,
        originalDepartment: isValidDept ? undefined : department,
        entryDate,
        idCard: idCard || undefined,
        phone: phone || undefined,
        workYears,
      })
    }
  }

  return {
    validRows,
    invalidRows,
    totalCount: validRows.length + invalidRows.length,
    debug: {
      sheetName,
      sheetRange,
      firstDataRow,
      lastRow,
      idCardSamples: Object.fromEntries(Object.entries(idCardRawMap).slice(0, 3)),
    },
  }
}

/**
 * 批量导入职工数据到数据库
 * - 若 code 为空，自动生成 EMP + 4位序号
 * - 若 workYears 为空，根据入职日期自动计算
 * - 自动计算 annualLeaveDays
 * - 跳过校验失败的行（兜底）
 */
export async function importEmployees(
  rows: EmployeeImportRow[]
): Promise<{ success: number; failed: number; duplicates: number; duplicateDetails: string[] }> {
  const now = new Date().toISOString()
  const existingCount = await db.employees.count()
  let success = 0
  let failed = 0
  let duplicates = 0
  const duplicateDetails: string[] = []
  let codeIndex = 1

  for (const row of rows) {
    try {
      // === 去重检查 ===
      // 优先根据身份证号查重
      if (row.idCard) {
        const existing = await db.employees.where('idCard').equals(row.idCard).first()
        if (existing) {
          duplicateDetails.push(`${row.name}（身份证号 ${row.idCard}）`)
          duplicates++
          continue
        }
      }
      // 如果没有身份证号，则无法提取出生日期，不做额外去重检查

      // 生成职工编号（留空时自动生成）
      let code = row.code
      if (!code) {
        const seq = String(existingCount + codeIndex).padStart(4, '0')
        code = `EMP${seq}`
        codeIndex++
      }

      // 计算工龄（留空时根据入职日期计算）
      const workYears = row.workYears ?? calculateWorkYears(row.entryDate)

      // 计算年休假天数
      const annualLeaveDays = getAnnualLeaveDays(workYears)

      const employee: Omit<Employee, 'id'> = {
        code,
        name: row.name,
        gender: row.gender,
        department: row.department,
        originalDepartment: row.originalDepartment,
        entryDate: row.entryDate,
        workYears,
        annualLeaveDays,
        idCard: row.idCard || '',
        phone: row.phone || '',
        status: '在职',
        createdAt: now,
        updatedAt: now,
      }

      await db.employees.add(employee)
      success++
    } catch (error) {
      console.error('导入职工失败:', error)
      failed++
    }
  }

  return { success, failed, duplicates, duplicateDetails }
}

// ===================== 内部辅助函数 =====================

/** 验证日期字符串格式 */
function isValidDate(dateStr: string): boolean {
  const parsed = dayjs(dateStr)
  return parsed.isValid()
}

/** 将日期字符串统一格式化为 YYYY-MM-DD */
function formatDateString(dateStr: string): string {
  // 处理 Excel 日期数字（如 45659 表示某个日期）
  const asNum = Number(dateStr)
  if (!isNaN(asNum) && asNum > 30000 && asNum < 60000) {
    // Excel 日期序列号转换
    const excelEpoch = new Date(Date.UTC(1899, 11, 30))
    const date = new Date(excelEpoch.getTime() + asNum * 24 * 60 * 60 * 1000)
    return dayjs(date).format('YYYY-MM-DD')
  }
  const parsed = dayjs(dateStr)
  if (parsed.isValid()) {
    return parsed.format('YYYY-MM-DD')
  }
  return dateStr
}
