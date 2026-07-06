import { db } from './schema'
import type { PolicyConfig } from '../types'

/**
 * 默认科室列表
 */
export const DEFAULT_DEPARTMENTS: string[] = [
  '内科',
  '肝病一科',
  '肝病二科',
  '结核一科',
  '结核二科',
  '介入科',
  '门诊部',
  '检验科',
  '放射科',
  '超声科',
  '药局',
  '血透中心',
  '体检中心',
  '病案室',
  '传染病控制科',
  '收款处',
  '党委办公室',
  '行政办公室',
  '总务科',
  '财务科',
  '人事科',
  '信息科',
  '医务科',
  '护理部',
  '采购办',
  '科教',
  '经审',
  '质控',
  '班子成员',
]

/**
 * 默认科室种子数据 — 仅在数据库为空时使用
 */
export async function seedDefaultDepartments(): Promise<void> {
  await db.departments.bulkAdd(
    DEFAULT_DEPARTMENTS.map((name) => ({
      name,
      createdAt: new Date().toISOString(),
    }))
  )
}

/**
 * 用默认科室列表完全替换现有科室数据
 * 清空 departments 表后，用 DEFAULT_DEPARTMENTS 重建
 * 注意：职工表的 department 字段存的是科室名字符串（非外键 id），
 * 清空 departments 表不会影响已有职工记录的科室字段。
 */
export async function ensureDefaultDepartments(): Promise<void> {
  // 完全替换：清空后重建为默认科室列表
  await db.departments.clear()
  await db.departments.bulkAdd(
    DEFAULT_DEPARTMENTS.map((name) => ({
      name,
      createdAt: new Date().toISOString(),
    }))
  )
}

/**
 * 默认政策种子数据 — 基于国家法定休假标准
 */
export async function seedDefaultPolicies(): Promise<void> {
  const defaultPolicies: Omit<PolicyConfig, 'id'>[] = [
    {
      leaveType: '年休假',
      params: {
        tiers: [
          { minYears: 0, maxYears: 1, days: 0, condition: '不满1年' },
          { minYears: 1, maxYears: 10, days: 5, condition: '1年-不满10年' },
          { minYears: 10, maxYears: 20, days: 10, condition: '10年-不满20年' },
          { minYears: 20, maxYears: 100, days: 15, condition: '满20年及以上' },
        ],
        description: '《职工带薪年休假条例》',
      },
      updatedAt: new Date().toISOString(),
      updatedBy: '系统',
    },
    {
      leaveType: '病假',
      params: {
        medicalPeriods: [
          { workYears: '<10', companyYears: '<5', months: 3 },
          { workYears: '<10', companyYears: '>=5', months: 6 },
          { workYears: '>=10', companyYears: '<5', months: 6 },
          { workYears: '>=10', companyYears: '5-10', months: 9 },
          { workYears: '>=10', companyYears: '10-15', months: 12 },
          { workYears: '>=10', companyYears: '15-20', months: 18 },
          { workYears: '>=10', companyYears: '>=20', months: 24 },
        ],
        salaryRatio: 0.8,
        description: '《企业职工患病或非因工负伤医疗期规定》',
      },
      updatedAt: new Date().toISOString(),
      updatedBy: '系统',
    },
    {
      leaveType: '事假',
      params: {
        maxDaysPerYear: 30,
        salaryRatio: 0,
        alertThreshold: 20,
        description: '《工资支付暂行规定》',
      },
      updatedAt: new Date().toISOString(),
      updatedBy: '系统',
    },
    {
      leaveType: '婚假',
      params: {
        baseDays: 3,
        extensionDays: 12, // 黑龙江省《人口与计划生育条例》地方奖励12天，合计15天
        description: '《国家劳动总局、财政部关于国营企业职工请婚丧假和路程假问题的通知》+ 黑龙江省条例',
      },
      updatedAt: new Date().toISOString(),
      updatedBy: '系统',
    },
    {
      leaveType: '产假',
      params: {
        baseDays: 98,
        difficultBirthDays: 15,
        multipleBirthDays: 15,
        miscarriageUnder4Months: 15,
        miscarriageOver4Months: 42,
        rewardDays: 90, // 黑龙江省《人口与计划生育条例》奖励假90天，合计188天
        description: '《女职工劳动保护特别规定》+ 黑龙江省条例',
      },
      updatedAt: new Date().toISOString(),
      updatedBy: '系统',
    },
    {
      leaveType: '陪产假',
      params: {
        baseDays: 15, // 黑龙江省15天
        description: '黑龙江省《人口与计划生育条例》',
      },
      updatedAt: new Date().toISOString(),
      updatedBy: '系统',
    },
    {
      leaveType: '丧假',
      params: {
        baseDays: 3,
        description: '《国家劳动总局、财政部关于国营企业职工请婚丧假和路程假问题的通知》',
      },
      updatedAt: new Date().toISOString(),
      updatedBy: '系统',
    },
    {
      leaveType: '工伤假',
      params: {
        maxMonths: 12,
        extensionMonths: 12,
        description: '《工伤保险条例》',
      },
      updatedAt: new Date().toISOString(),
      updatedBy: '系统',
    },
    {
      leaveType: '育儿假',
      params: {
        daysPerYear: 10, // 黑龙江省10天/年
        childAgeLimit: 3,
        description: '黑龙江省《人口与计划生育条例》',
      },
      updatedAt: new Date().toISOString(),
      updatedBy: '系统',
    },
    {
      leaveType: '其他',
      params: {
        description: '其他假期类型',
      },
      updatedAt: new Date().toISOString(),
      updatedBy: '系统',
    },
  ]

  await db.policyConfigs.bulkAdd(defaultPolicies)
}
