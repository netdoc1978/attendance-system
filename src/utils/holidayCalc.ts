import dayjs from 'dayjs'
import { HOLIDAYS_2026, WORKING_WEEKENDS_2026 } from '../constants/policies'

/**
 * 法定节假日查询与工作日判断工具
 */

/** 获取指定年份的法定节假日列表 */
export function getHolidays(year: number): string[] {
  // 目前仅内置 2026 年节假日
  if (year === 2026) {
    return [...HOLIDAYS_2026]
  }
  // 其他年份返回空列表，可后续扩展
  return []
}

/** 获取指定年份的调休工作日（周末但需上班）列表 */
export function getWorkingWeekends(year: number): string[] {
  if (year === 2026) {
    return [...WORKING_WEEKENDS_2026]
  }
  return []
}

/** 判断指定日期是否为法定节假日 */
export function isHoliday(date: string | Date, year: number = 2026): boolean {
  const dateStr = typeof date === 'string' ? date : dayjs(date).format('YYYY-MM-DD')
  return getHolidays(year).includes(dateStr)
}

/** 判断指定日期是否为周末 */
export function isWeekend(date: string | Date): boolean {
  const d = typeof date === 'string' ? dayjs(date) : dayjs(date)
  const dayOfWeek = d.day()
  return dayOfWeek === 0 || dayOfWeek === 6
}

/** 判断指定日期是否为调休工作日（周末但需上班） */
export function isWorkingWeekend(date: string | Date, year: number = 2026): boolean {
  const dateStr = typeof date === 'string' ? date : dayjs(date).format('YYYY-MM-DD')
  return getWorkingWeekends(year).includes(dateStr)
}

/** 判断指定日期是否为工作日（非周末非节假日，或调休工作日） */
export function isWorkday(date: string | Date, year: number = 2026): boolean {
  const dateStr = typeof date === 'string' ? date : dayjs(date).format('YYYY-MM-DD')
  const holidayList = getHolidays(year)
  const workingWeekendList = getWorkingWeekends(year)

  // 调休工作日 → 是工作日
  if (workingWeekendList.includes(dateStr)) {
    return true
  }
  // 法定节假日 → 不是工作日
  if (holidayList.includes(dateStr)) {
    return false
  }
  // 周末 → 不是工作日
  return !isWeekend(dateStr)
}

/** 计算两个日期之间的工作日天数 */
export function countWorkdays(startDate: string, endDate: string, year: number = 2026): number {
  const start = dayjs(startDate)
  const end = dayjs(endDate)
  let count = 0
  let current = start

  while (current.isBefore(end) || current.isSame(end, 'day')) {
    if (isWorkday(current.format('YYYY-MM-DD'), year)) {
      count++
    }
    current = current.add(1, 'day')
  }

  return count
}

/** 计算两个日期之间的自然日天数 */
export function countNaturalDays(startDate: string, endDate: string): number {
  const start = dayjs(startDate)
  const end = dayjs(endDate)
  return end.diff(start, 'day') + 1
}

/** 获取某年某月的应出勤工作日天数（估算） */
export function getMonthlyWorkdays(year: number, month: number): number {
  const daysInMonth = dayjs(`${year}-${String(month).padStart(2, '0')}`).daysInMonth()
  let count = 0
  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    if (isWorkday(dateStr, year)) {
      count++
    }
  }
  return count
}

/** 获取某年的应出勤工作日天数 */
export function getYearlyWorkdays(year: number): number {
  let count = 0
  for (let month = 1; month <= 12; month++) {
    count += getMonthlyWorkdays(year, month)
  }
  return count
}

/** 获取某季度的应出勤工作日天数 */
export function getQuarterlyWorkdays(year: number, startMonth: number): number {
  let count = 0
  const endMonth = Math.min(startMonth + 2, 12)
  for (let m = startMonth; m <= endMonth; m++) {
    count += getMonthlyWorkdays(year, m)
  }
  return count
}
