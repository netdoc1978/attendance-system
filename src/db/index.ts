/**
 * 数据库入口模块
 * 统一导出数据库实例、Schema 类和种子数据函数
 */
export { db, AttendanceDatabase } from './schema'
export { seedDefaultPolicies, seedDefaultDepartments, ensureDefaultDepartments } from './seed'

import { db } from './schema'
import { seedDefaultPolicies, ensureDefaultDepartments } from './seed'

/**
 * 初始化数据库 — 首次运行时写入默认政策与科室种子数据
 * 每次启动都用默认科室列表完全替换现有科室数据
 */
export async function initializeDatabase(): Promise<void> {
  const policyCount = await db.policyConfigs.count()
  if (policyCount === 0) {
    await seedDefaultPolicies()
  }

  // 用默认科室列表完全替换现有科室数据
  await ensureDefaultDepartments()
}
