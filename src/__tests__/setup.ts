/**
 * Vitest 全局测试配置
 * 在每个测试文件运行前执行
 */

// 注入 fake-indexeddb 到全局环境，供 Dexie 使用
import 'fake-indexeddb/auto'

// jest-dom 断言扩展
import '@testing-library/jest-dom'
