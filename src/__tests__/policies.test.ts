/**
 * 单元测试：src/constants/policies.ts
 * 覆盖：calculateLeaveDays、getAnnualLeaveDays、calculateWorkYears
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  calculateLeaveDays,
  getAnnualLeaveDays,
  calculateWorkYears,
  HOLIDAYS_2026,
  WORKING_WEEKENDS_2026,
  LEAVE_TYPES,
  NATURAL_DAY_LEAVE_TYPES,
} from '../constants/policies'

// ===================== calculateLeaveDays =====================

describe('calculateLeaveDays', () => {
  describe('工作日计算（年休假/事假 — 扣除周末和法定节假日，含调休工作日）', () => {
    it('正常工作日范围（周一到周五）应为 5 天', () => {
      // 2026-03-16(周一) ~ 2026-03-20(周五)
      expect(calculateLeaveDays('2026-03-16', '2026-03-20', '年休假')).toBe(5)
    })

    it('跨周末应扣除周六日（5 个工作日）', () => {
      // 2026-03-16(周一) ~ 2026-03-22(周日) → 5 个工作日
      expect(calculateLeaveDays('2026-03-16', '2026-03-22', '年休假')).toBe(5)
    })

    it('同一天起止（工作日）应为 1 天', () => {
      // 2026-03-16 周一
      expect(calculateLeaveDays('2026-03-16', '2026-03-16', '年休假')).toBe(1)
    })

    it('同一天起止（普通周日，非调休）应为 0 天', () => {
      // 2026-03-15 周日，非调休工作日
      expect(calculateLeaveDays('2026-03-15', '2026-03-15', '年休假')).toBe(0)
    })

    it('法定节假日不计入（元旦）', () => {
      // 2026-01-01 元旦节假日
      expect(calculateLeaveDays('2026-01-01', '2026-01-01', '年休假')).toBe(0)
    })

    it('跨元旦节假日范围应只计工作日', () => {
      // 2026-01-01(周四,节假日) ~ 2026-01-09(周五)
      // 1/1(假) 1/2(假) 1/3(假+周末) 1/4(周末) 1/5(一) 1/6(二) 1/7(三) 1/8(四) 1/9(五) → 5
      expect(calculateLeaveDays('2026-01-01', '2026-01-09', '年休假')).toBe(5)
    })

    it('调休工作日应计入（春节调休 2026-01-25 周日）', () => {
      // 2026-01-25 周日，但在 WORKING_WEEKENDS_2026 中
      expect(calculateLeaveDays('2026-01-25', '2026-01-25', '年休假')).toBe(1)
    })

    it('调休工作日 + 普通工作日混合计算', () => {
      // 2026-01-25(周日,调休) ~ 2026-01-27(周二) → 3 天
      expect(calculateLeaveDays('2026-01-25', '2026-01-27', '事假')).toBe(3)
    })

    it('跨春节长假期范围（1/24~2/8）应正确计算', () => {
      // 1/24(周六) → 周末跳过
      // 1/25(周日,调休) → 计入 1
      // 1/26(周一,调休) → 计入 2
      // 1/27(周二) → 计入 3
      // 1/28~2/3 → 春节节假日全跳过
      // 2/4(周三) → 计入 4
      // 2/5(周四) → 计入 5
      // 2/6(周五) → 计入 6
      // 2/7(周六,调休) → 计入 7
      // 2/8(周日,调休) → 计入 8
      expect(calculateLeaveDays('2026-01-24', '2026-02-08', '年休假')).toBe(8)
    })

    it('事假也按工作日计算', () => {
      expect(calculateLeaveDays('2026-03-16', '2026-03-20', '事假')).toBe(5)
    })
  })

  describe('自然日计算（产假/陪产假/育儿假/工伤假 — 包含所有天数）', () => {
    it('产假包含周末和节假日', () => {
      // 2026-03-16(周一) ~ 2026-03-22(周日) → 7 天自然日
      expect(calculateLeaveDays('2026-03-16', '2026-03-22', '产假')).toBe(7)
    })

    it('产假同一天起止应为 1 天', () => {
      expect(calculateLeaveDays('2026-03-16', '2026-03-16', '产假')).toBe(1)
    })

    it('产假包含法定节假日', () => {
      // 2026-01-01 元旦 → 自然日 1 天
      expect(calculateLeaveDays('2026-01-01', '2026-01-01', '产假')).toBe(1)
    })

    it('陪产假按自然日计算', () => {
      // 15 天陪产假：2026-03-16 ~ 2026-03-30 → 15 天
      expect(calculateLeaveDays('2026-03-16', '2026-03-30', '陪产假')).toBe(15)
    })

    it('育儿假按自然日计算', () => {
      expect(calculateLeaveDays('2026-03-16', '2026-03-25', '育儿假')).toBe(10)
    })

    it('工伤假按自然日计算', () => {
      expect(calculateLeaveDays('2026-03-16', '2026-04-14', '工伤假')).toBe(30)
    })
  })

  describe('边界情况', () => {
    it('跨年计算（2025-12-29 ~ 2026-01-05，年休假）', () => {
      // 2025 年无内置节假日，仅扣周末
      // 12/29(一) → 1, 12/30(二) → 2, 12/31(三) → 3
      // 1/1(四,假) → 跳过, 1/2(五,假) → 跳过, 1/3(六,假+周末) → 跳过, 1/4(日,周末) → 跳过
      // 1/5(一) → 4
      expect(calculateLeaveDays('2025-12-29', '2026-01-05', '年休假')).toBe(4)
    })

    it('自定义节假日列表参数生效', () => {
      // 传入空节假日列表 → 所有日期仅按周末判断
      expect(calculateLeaveDays('2026-01-01', '2026-01-01', '年休假', [])).toBe(1)
      // 1/1 是周四，不是周末，空节假日 → 计入
    })

    it('NATURAL_DAY_LEAVE_TYPES 包含产假/陪产假/育儿假/工伤假', () => {
      expect(NATURAL_DAY_LEAVE_TYPES).toEqual(
        expect.arrayContaining(['产假', '陪产假', '育儿假', '工伤假'])
      )
    })
  })
})

// ===================== getAnnualLeaveDays =====================

describe('getAnnualLeaveDays', () => {
  it.each([
    [0, 0, '不满1年'],
    [0.5, 0, '半年'],
    [0.99, 0, '不满1年'],
    [1, 5, '满1年'],
    [5, 5, '5年'],
    [9.9, 5, '不满10年'],
    [9.99, 5, '接近10年'],
    [10, 10, '满10年'],
    [15, 10, '15年'],
    [19.9, 10, '不满20年'],
    [19.99, 10, '接近20年'],
    [20, 15, '满20年'],
    [25, 15, '25年'],
    [30, 15, '30年'],
  ])('工龄 %s 年 → %s 天年休假（%s）', (workYears, expected) => {
    expect(getAnnualLeaveDays(workYears)).toBe(expected)
  })
})

// ===================== calculateWorkYears =====================

describe('calculateWorkYears', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-01T12:00:00'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('入职恰好1年 → 1.0', () => {
    expect(calculateWorkYears('2025-06-01')).toBe(1.0)
  })

  it('入职5年6个月 → 5.5', () => {
    // 2020-12-01 到 2026-06-01 = 5年6个月
    expect(calculateWorkYears('2020-12-01')).toBe(5.5)
  })

  it('入职当天 → 0', () => {
    expect(calculateWorkYears('2026-06-01')).toBe(0)
  })

  it('入职10年 → 10.0', () => {
    expect(calculateWorkYears('2016-06-01')).toBe(10.0)
  })

  it('入职20年 → 20.0', () => {
    expect(calculateWorkYears('2006-06-01')).toBe(20.0)
  })

  it('入职2年5个月 → 2.4（截断到一位小数）', () => {
    // 2024-01-01 到 2026-06-01 ≈ 2.416 年 → floor(24.16) / 10 = 2.4
    expect(calculateWorkYears('2024-01-01')).toBe(2.4)
  })
})

// ===================== 常量验证 =====================

describe('常量数据验证', () => {
  it('HOLIDAYS_2026 包含元旦', () => {
    expect(HOLIDAYS_2026).toContain('2026-01-01')
    expect(HOLIDAYS_2026).toContain('2026-01-02')
    expect(HOLIDAYS_2026).toContain('2026-01-03')
  })

  it('HOLIDAYS_2026 包含春节', () => {
    expect(HOLIDAYS_2026).toContain('2026-01-28')
    expect(HOLIDAYS_2026).toContain('2026-02-03')
  })

  it('WORKING_WEEKENDS_2026 包含春节调休', () => {
    expect(WORKING_WEEKENDS_2026).toContain('2026-01-25')
    expect(WORKING_WEEKENDS_2026).toContain('2026-01-26')
  })

  it('LEAVE_TYPES 包含全部假别', () => {
    expect(LEAVE_TYPES).toEqual(
      expect.arrayContaining([
        '年休假', '病假', '事假', '婚假', '产假',
        '陪产假', '丧假', '工伤假', '育儿假', '其他',
      ])
    )
  })
})
