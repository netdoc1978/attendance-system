import { useEffect, useState } from 'react'
import {
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  FormControl,
  Select,
  MenuItem,
  Menu,
  Box,
  Chip,
} from '@mui/material'
import { Menu as MenuIcon, Person as PersonIcon } from '@mui/icons-material'
import { useAuth } from '../../context/AuthContext'

interface HeaderProps {
  onMenuClick?: () => void
  showMenuButton?: boolean
  currentYear: number
  onYearChange: (year: number) => void
}

/** 可选年份列表 */
const YEAR_OPTIONS = [2024, 2025, 2026, 2027]

/**
 * 顶部栏组件
 * 包含系统名称 + 年度切换下拉框 + 当前用户信息
 */
export default function Header({
  onMenuClick,
  showMenuButton = false,
  currentYear,
  onYearChange,
}: HeaderProps) {
  const { currentUser, role, switchRole } = useAuth()
  const [roleAnchorEl, setRoleAnchorEl] = useState<null | HTMLElement>(null)

  // 从 localStorage 恢复年度选择
  useEffect(() => {
    const savedYear = localStorage.getItem('attendance_current_year')
    if (savedYear) {
      const year = parseInt(savedYear, 10)
      if (YEAR_OPTIONS.includes(year)) {
        onYearChange(year)
      }
    }
  }, [])

  function handleYearChange(value: number) {
    onYearChange(value)
    localStorage.setItem('attendance_current_year', String(value))
  }

  function handleRoleClick(event: React.MouseEvent<HTMLElement>) {
    setRoleAnchorEl(event.currentTarget)
  }

  function handleRoleClose() {
    setRoleAnchorEl(null)
  }

  function handleRoleSelect(selectedRole: 'admin' | 'department_head' | 'employee') {
    switchRole(selectedRole)
    setRoleAnchorEl(null)
  }

  const roleLabel: Record<string, string> = {
    admin: '管理员',
    department_head: '科室主任',
    employee: '普通职工',
  }

  return (
    <AppBar
      position="fixed"
      sx={{
        width: { md: `calc(100% - 240px)` },
        ml: { md: '240px' },
      }}
    >
      <Toolbar>
        {showMenuButton && (
          <IconButton
            color="inherit"
            edge="start"
            onClick={onMenuClick}
            sx={{ mr: 2, display: { md: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
        )}
        <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1 }}>
          医院职工考勤管理系统
        </Typography>

        {/* 年度切换 */}
        <FormControl
          size="small"
          sx={{
            mr: 2,
            minWidth: 100,
            '& .MuiSelect-select': { color: 'white' },
            '& .MuiInputLabel-root': { color: 'white' },
            '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.3)' },
          }}
        >
          <Select
            value={currentYear}
            onChange={(e) => handleYearChange(e.target.value as number)}
            sx={{
              color: 'white',
              '& .MuiSelect-icon': { color: 'white' },
            }}
          >
            {YEAR_OPTIONS.map((year) => (
              <MenuItem key={year} value={year}>
                {year} 年度
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        {/* 当前用户 */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <PersonIcon sx={{ color: 'white' }} />
          <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
            <Typography variant="body2" sx={{ color: 'white' }}>
              {currentUser?.name || '未登录'}
            </Typography>
          </Box>
          <Chip
            label={roleLabel[role] || role}
            size="small"
            onClick={handleRoleClick}
            sx={{
              color: 'white',
              borderColor: 'rgba(255,255,255,0.5)',
              bgcolor: 'rgba(255,255,255,0.15)',
              cursor: 'pointer',
              '&:hover': {
                bgcolor: 'rgba(255,255,255,0.25)',
              },
            }}
            variant="outlined"
          />
          <Menu
            anchorEl={roleAnchorEl}
            open={Boolean(roleAnchorEl)}
            onClose={handleRoleClose}
          >
            <MenuItem onClick={() => handleRoleSelect('admin')}>管理员</MenuItem>
            <MenuItem onClick={() => handleRoleSelect('department_head')}>科室主任</MenuItem>
            <MenuItem onClick={() => handleRoleSelect('employee')}>普通职工</MenuItem>
          </Menu>
        </Box>
      </Toolbar>
    </AppBar>
  )
}
