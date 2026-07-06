import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { db } from '../db'
import type { AlertRecord } from '../types'
import { useAlertEngine } from '../hooks/useAlert'

interface AlertContextType {
  alerts: AlertRecord[]
  unhandledCount: number
  loading: boolean
  checkAlerts: () => Promise<void>
  handleAlert: (id: number) => Promise<void>
  dismissAlert: (id: number) => Promise<void>
}

const AlertContext = createContext<AlertContextType | undefined>(undefined)

export function AlertProvider({ children }: { children: ReactNode }) {
  const [alerts, setAlerts] = useState<AlertRecord[]>([])
  const [loading, setLoading] = useState(true)
  const { executeAlertChecks } = useAlertEngine()

  useEffect(() => {
    loadAlerts()
  }, [])

  async function loadAlerts() {
    try {
      const allAlerts = await db.alertRecords.orderBy('createdAt').reverse().toArray()
      setAlerts(allAlerts)
    } catch (error) {
      console.error('加载预警记录失败:', error)
    } finally {
      setLoading(false)
    }
  }

  /**
   * 执行预警检查：扫描所有职工请假记录，生成预警并写入数据库
   */
  async function checkAlerts() {
    await executeAlertChecks()
    await loadAlerts()
  }

  async function handleAlert(id: number) {
    await db.alertRecords.update(id, { isHandled: true })
    await loadAlerts()
  }

  async function dismissAlert(id: number) {
    await db.alertRecords.delete(id)
    await loadAlerts()
  }

  const unhandledCount = alerts.filter((a) => !a.isHandled).length

  return (
    <AlertContext.Provider
      value={{
        alerts,
        unhandledCount,
        loading,
        checkAlerts,
        handleAlert,
        dismissAlert,
      }}
    >
      {children}
    </AlertContext.Provider>
  )
}

export function useAlert() {
  const context = useContext(AlertContext)
  if (!context) {
    throw new Error('useAlert must be used within an AlertProvider')
  }
  return context
}
