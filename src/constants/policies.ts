import dayjs from 'dayjs'

// 2026年法定节假日
export const HOLIDAYS_2026 = [
  // 元旦
  '2026-01-01',
  '2026-01-02',
  '2026-01-03',
  // 春节
  '2026-01-28',
  '2026-01-29',
  '2026-01-30',
  '2026-01-31',
  '2026-02-01',
  '2026-02-02',
  '2026-02-03',
  // 清明节
  '2026-04-04',
  '2026-04-05',
  '2026-04-06',
  // 劳动节
  '2026-05-01',
  '2026-05-02',
  '2026-05-03',
  '2026-05-04',
  '2026-05-05',
  // 端午节
  '2026-06-19',
  '2026-06-20',
  '2026-06-21',
  // 中秋节
  '2026-10-01',
  '2026-10-02',
  '2026-10-03',
  '2026-10-04',
  '2026-10-05',
  '2026-10-06',
  '2026-10-07',
  '2026-10-08',
  // 国庆节
  '2026-10-01',
  '2026-10-02',
  '2026-10-03',
]

// 调休工作日（周末但需要上班）
export const WORKING_WEEKENDS_2026 = [
  '2026-01-25', // 春节调休
  '2026-01-26', // 春节调休
  '2026-02-07', // 春节调休
  '2026-02-08', // 春节调休
  '2026-04-25', // 清明调休
  '2026-04-26', // 清明调休
  '2026-05-08', // 劳动节调休
  '2026-05-09', // 劳动节调休
  '2026-09-27', // 国庆节调休
  '2026-10-10', // 国庆节调休
]

// 假别列表
export const LEAVE_TYPES = [
  '年休假',
  '病假',
  '事假',
  '婚假',
  '产假',
  '陪产假',
  '丧假',
  '工伤假',
  '育儿假',
  '其他',
] as const

// 按自然日计算的假别
export const NATURAL_DAY_LEAVE_TYPES = ['产假', '陪产假', '育儿假', '工伤假']

// 计算请假天数
export function calculateLeaveDays(
  startDate: string,
  endDate: string,
  leaveType: string,
  holidays: string[] = HOLIDAYS_2026
): number {
  const start = dayjs(startDate)
  const end = dayjs(endDate)
  const isNaturalDay = NATURAL_DAY_LEAVE_TYPES.includes(leaveType)

  let days = 0
  let current = start

  while (current.isBefore(end) || current.isSame(end, 'day')) {
    const dateStr = current.format('YYYY-MM-DD')
    const dayOfWeek = current.day()
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6
    const isHoliday = holidays.includes(dateStr)
    const isWorkingWeekend = WORKING_WEEKENDS_2026.includes(dateStr)

    if (isNaturalDay) {
      // 自然日计算：包含所有天数
      days++
    } else {
      // 工作日计算：扣除周末和节假日，加上调休工作日
      if (isHoliday && !isWorkingWeekend) {
        // 节假日不计入
      } else if (isWeekend && !isWorkingWeekend) {
        // 周末不计入（非调休）
      } else {
        days++
      }
    }

    current = current.add(1, 'day')
  }

  return days
}

// 计算工龄
export function calculateWorkYears(entryDate: string): number {
  const entry = dayjs(entryDate)
  const now = dayjs()
  const years = now.diff(entry, 'year', true)
  return Math.floor(years * 10) / 10 // 保留一位小数
}

// 获取年休假天数
export function getAnnualLeaveDays(workYears: number): number {
  if (workYears < 1) return 0
  if (workYears < 10) return 5
  if (workYears < 20) return 10
  return 15
}
