import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import type { User } from '../types'

/**
 * 用户认证上下文
 * P1 阶段简单版：默认 admin 登录，支持切换角色
 */

type UserRole = 'admin' | 'department_head' | 'employee'

interface AuthContextType {
  currentUser: User | null
  role: UserRole
  permissions: string[]
  login: (username: string, role?: UserRole) => void
  logout: () => void
  switchRole: (role: UserRole) => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

/** 角色权限映射 */
const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  admin: [
    'employee:read',
    'employee:write',
    'leave:read',
    'leave:write',
    'policy:read',
    'policy:write',
    'statistics:read',
    'alert:read',
    'alert:write',
    'system:read',
    'system:write',
    'print:read',
  ],
  department_head: [
    'employee:read',
    'leave:read',
    'leave:write',
    'statistics:read',
    'alert:read',
    'print:read',
  ],
  employee: [
    'leave:read',
    'statistics:read',
    'print:read',
  ],
}

/** 默认管理员用户 */
const DEFAULT_ADMIN: User = {
  id: 1,
  username: 'admin',
  name: '系统管理员',
  role: 'admin',
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(DEFAULT_ADMIN)

  useEffect(() => {
    // P1 阶段：从 localStorage 恢复用户状态
    const saved = localStorage.getItem('attendance_current_user')
    if (saved) {
      try {
        const user = JSON.parse(saved) as User
        setCurrentUser(user)
      } catch {
        // 解析失败则使用默认用户
      }
    }
  }, [])

  function login(username: string, role: UserRole = 'admin') {
    const user: User = {
      id: Date.now(),
      username,
      name: username === 'admin' ? '系统管理员' : username,
      role,
    }
    setCurrentUser(user)
    localStorage.setItem('attendance_current_user', JSON.stringify(user))
  }

  function logout() {
    setCurrentUser(DEFAULT_ADMIN)
    localStorage.removeItem('attendance_current_user')
  }

  function switchRole(role: UserRole) {
    if (!currentUser) return
    const updated = { ...currentUser, role }
    setCurrentUser(updated)
    localStorage.setItem('attendance_current_user', JSON.stringify(updated))
  }

  const role: UserRole = currentUser?.role || 'admin'
  const permissions = ROLE_PERMISSIONS[role] || []

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        role,
        permissions,
        login,
        logout,
        switchRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
