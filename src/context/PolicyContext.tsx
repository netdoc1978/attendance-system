import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { db } from '../db'
import type { PolicyConfig, LeaveType } from '../types'

interface PolicyContextType {
  policies: Map<LeaveType, PolicyConfig>
  loading: boolean
  updatePolicy: (leaveType: LeaveType, params: Record<string, any>) => Promise<void>
  resetPolicy: (leaveType: LeaveType) => Promise<void>
  getPolicy: (leaveType: LeaveType) => PolicyConfig | undefined
}

const PolicyContext = createContext<PolicyContextType | undefined>(undefined)

export function PolicyProvider({ children }: { children: ReactNode }) {
  const [policies, setPolicies] = useState<Map<LeaveType, PolicyConfig>>(new Map())
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadPolicies()
  }, [])

  async function loadPolicies() {
    try {
      const allPolicies = await db.policyConfigs.toArray()
      const policyMap = new Map<LeaveType, PolicyConfig>()
      allPolicies.forEach((p) => policyMap.set(p.leaveType, p))
      setPolicies(policyMap)
    } catch (error) {
      console.error('加载政策配置失败:', error)
    } finally {
      setLoading(false)
    }
  }

  async function updatePolicy(leaveType: LeaveType, params: Record<string, any>) {
    const existing = policies.get(leaveType)
    if (existing) {
      await db.policyConfigs.update(existing.id!, {
        params,
        updatedAt: new Date().toISOString(),
        updatedBy: '管理员',
      })
    }
    await loadPolicies()
  }

  async function resetPolicy(leaveType: LeaveType) {
    // 重置为默认值
    const defaultParams = getDefaultPolicyParams(leaveType)
    await updatePolicy(leaveType, defaultParams)
  }

  function getPolicy(leaveType: LeaveType) {
    return policies.get(leaveType)
  }

  return (
    <PolicyContext.Provider
      value={{
        policies,
        loading,
        updatePolicy,
        resetPolicy,
        getPolicy,
      }}
    >
      {children}
    </PolicyContext.Provider>
  )
}

export function usePolicy() {
  const context = useContext(PolicyContext)
  if (!context) {
    throw new Error('usePolicy must be used within a PolicyProvider')
  }
  return context
}

// 默认政策参数
function getDefaultPolicyParams(leaveType: LeaveType): Record<string, any> {
  const defaults: Record<LeaveType, Record<string, any>> = {
    年休假: {
      tiers: [
        { minYears: 0, maxYears: 1, days: 0, condition: '不满1年' },
        { minYears: 1, maxYears: 10, days: 5, condition: '1年-不满10年' },
        { minYears: 10, maxYears: 20, days: 10, condition: '10年-不满20年' },
        { minYears: 20, maxYears: 100, days: 15, condition: '满20年及以上' },
      ],
    },
    病假: {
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
    },
    事假: { maxDaysPerYear: 30, salaryRatio: 0 },
    婚假: { baseDays: 3, extensionDays: 0 },
    产假: {
      baseDays: 98,
      difficultBirthDays: 15,
      multipleBirthDays: 15,
      miscarriageUnder4Months: 15,
      miscarriageOver4Months: 42,
      rewardDays: 60,
    },
    陪产假: { baseDays: 15 },
    丧假: { baseDays: 3 },
    工伤假: { maxMonths: 12, extensionMonths: 12 },
    育儿假: { daysPerYear: 10, childAgeLimit: 3 },
    其他: {},
  }
  return defaults[leaveType] || {}
}
