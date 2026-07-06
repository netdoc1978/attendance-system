/**
 * 单元测试：src/utils/holidayCalc.ts
 * 覆盖：isHoliday、isWeekend、isWorkingWeekend、isWorkday、countWorkdays、countNaturalDays
 */
import { describe, it, expect } from 'vitest'
import {
  getHolidays,
  getWorkingWeekends,
  isHoliday,
  isWeekend,
  isWorkingWeekend,
  isWorkday,
  countWorkdays,
  countNaturalDays,
  getMonthlyWorkdays,
  getYearlyWorkdays,
} from '../utils/holidayCalc'

// ===================== isHoliday =====================

describe('isHoliday', () => {
  it('2026-01-01 元旦 → true', () => {
    expect(isHoliday('2026-01-01')).toBe(true)
  })

  it('2026-01-02 元旦 → true', () => {
    expect(isHoliday('2026-01-02')).toBe(true)
  })

  it('2026-02-01 春节 → true', () => {
    expect(isHoliday('2026-02-01')).toBe(true)
  })

  it('2026-10-01 国庆/中秋 → true', () => {
    expect(isHoliday('2026-10-01')).toBe(true)
  })

  it('2026-03-15 普通日期 → false', () => {
    expect(isHoliday('2026-03-15')).toBe(false)
  })

  it('2026-01-25 调休工作日（非节假日）→ false', () => {
    expect(isHoliday('2026-01-25')).toBe(false)
  })

  it('支持 Date 对象入参', () => {
    expect(isHoliday(new Date('2026-01-01'))).toBe(true)
  })

  it('非2026年返回空节假日列表', () => {
    expect(isHoliday('2025-01-01', 2025)).toBe(false)
  })
})

// ===================== isWeekend =====================

describe('isWeekend', () => {
  it('2026-03-15 周日 → true', () => {
    expect(isWeekend('2026-03-15')).toBe(true)
  })

  it('2026-03-21 周六 → true', () => {
    expect(isWeekend('2026-03-21')).toBe(true)
  })

  it('2026-03-16 周一 → false', () => {
    expect(isWeekend('2026-03-16')).toBe(false)
  })

  it('2026-01-25 周日（调休工作日）→ true（仍是周末）', () => {
    expect(isWeekend('2026-01-25')).toBe(true)
  })
})

// ===================== isWorkingWeekend =====================

describe('isWorkingWeekend', () => {
  it('2026-01-25 春节调休 → true', () => {
    expect(isWorkingWeekend('2026-01-25')).toBe(true)
  })

  it('2026-02-07 春节调休 → true', () => {
    expect(isWorkingWeekend('2026-02-07')).toBe(true)
  })

  it('2026-03-15 普通周日 → false', () => {
    expect(isWorkingWeekend('2026-03-15')).toBe(false)
  })

  it('2026-03-16 周一（非周末）→ false', () => {
    expect(isWorkingWeekend('2026-03-16')).toBe(false)
  })
})

// ===================== isWorkday =====================

describe('isWorkday', () => {
  it('2026-01-25 调休工作日 → true（周末但需上班）', () => {
    expect(isWorkday('2026-01-25')).toBe(true)
  })

  it('2026-03-15 普通周日 → false', () => {
    expect(isWorkday('2026-03-15')).toBe(false)
  })

  it('2026-01-01 节假日 → false', () => {
    expect(isWorkday('2026-01-01')).toBe(false)
  })

  it('2026-03-16 周一 → true', () => {
    expect(isWorkday('2026-03-16')).toBe(true)
  })

  it('2026-03-20 周五 → true', () => {
    expect(isWorkday('2026-03-20')).toBe(true)
  })

  it('2026-03-21 周六（非调休）→ false', () => {
    expect(isWorkday('2026-03-21')).toBe(false)
  })
})

// ===================== countWorkdays =====================

describe('countWorkdays', () => {
  it('周一到周五 → 5 个工作日', () => {
    expect(countWorkdays('2026-03-16', '2026-03-20')).toBe(5)
  })

  it('跨周末（周一到周日）→ 5 个工作日', () => {
    expect(countWorkdays('2026-03-16', '2026-03-22')).toBe(5)
  })

  it('含调休工作日 → 正确计算', () => {
    // 2026-01-24(周六) ~ 2026-01-27(周二)
    // 1/24(六) → 跳过, 1/25(日,调休) → 1, 1/26(一,调休) → 2, 1/27(二) → 3
    expect(countWorkdays('2026-01-24', '2026-01-27')).toBe(3)
  })

  it('同一天（工作日）→ 1', () => {
    expect(countWorkdays('2026-03-16', '2026-03-16')).toBe(1)
  })

  it('同一天（节假日）→ 0', () => {
    expect(countWorkdays('2026-01-01', '2026-01-01')).toBe(0)
  })
})

// ===================== countNaturalDays =====================

describe('countNaturalDays', () => {
  it('同一天 → 1', () => {
    expect(countNaturalDays('2026-03-16', '2026-03-16')).toBe(1)
  })

  it('5 天范围 → 5', () => {
    expect(countNaturalDays('2026-03-16', '2026-03-20')).toBe(5)
  })

  it('7 天范围（含周末）→ 7', () => {
    expect(countNaturalDays('2026-03-16', '2026-03-22')).toBe(7)
  })
})

// ===================== getMonthlyWorkdays =====================

describe('getMonthlyWorkdays', () => {
  it('2026年3月应返回合理的工作日天数', () => {
    const workdays = getMonthlyWorkdays(2026, 3)
    // 3月有31天，4个完整周末(8天) + 可能的调休
    // 应在 21~23 范围内
    expect(workdays).toBeGreaterThanOrEqual(20)
    expect(workdays).toBeLessThanOrEqual(23)
  })

  it('2026年10月（含国庆+中秋长假）工作日应偏少', () => {
    const workdays = getMonthlyWorkdays(2026, 10)
    // 10月有大量节假日，工作日应较少
    expect(workdays).toBeLessThan(20)
  })
})

// ===================== getYearlyWorkdays =====================

describe('getYearlyWorkdays', () => {
  it('2026年全年工作日应为正数', () => {
    const workdays = getYearlyWorkdays(2026)
    expect(workdays).toBeGreaterThan(200)
    expect(workdays).toBeLessThan(260)
  })
})

// ===================== getHolidays / getWorkingWeekends =====================

describe('getHolidays / getWorkingWeekends', () => {
  it('getHolidays(2026) 返回非空数组', () => {
    const holidays = getHolidays(2026)
    expect(holidays.length).toBeGreaterThan(0)
    expect(holidays).toContain('2026-01-01')
  })

  it('getHolidays(2025) 返回空数组（未内置）', () => {
    expect(getHolidays(2025)).toEqual([])
  })

  it('getWorkingWeekends(2026) 返回非空数组', () => {
    const weekends = getWorkingWeekends(2026)
    expect(weekends.length).toBeGreaterThan(0)
    expect(weekends).toContain('2026-01-25')
  })

  it('getWorkingWeekends(2025) 返回空数组', () => {
    expect(getWorkingWeekends(2025)).toEqual([])
  })
})
