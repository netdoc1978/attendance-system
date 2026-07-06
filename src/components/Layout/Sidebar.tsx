import { useNavigate, useLocation } from 'react-router-dom'
import {
  Box,
  Typography,
  Divider,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Badge,
  Toolbar,
} from '@mui/material'
import {
  People as PeopleIcon,
  EventNote as EventNoteIcon,
  BarChart as BarChartIcon,
  Settings as SettingsIcon,
  Warning as WarningIcon,
  Print as PrintIcon,
  Policy as PolicyIcon,
} from '@mui/icons-material'
import { useAlert } from '../../context/AlertContext'

/** 菜单项配置 */
const menuItems = [
  { text: '职工管理', path: '/employees', icon: <PeopleIcon /> },
  { text: '请假管理', path: '/leave', icon: <EventNoteIcon /> },
  { text: '考勤统计', path: '/statistics', icon: <BarChartIcon /> },
  { text: '政策设置', path: '/policy', icon: <PolicyIcon /> },
  { text: '预警中心', path: '/alert', icon: <WarningIcon />, showBadge: true },
  { text: '请假单打印', path: '/print', icon: <PrintIcon /> },
  { text: '系统设置', path: '/system', icon: <SettingsIcon /> },
]

interface SidebarProps {
  onNavigate?: () => void
}

/**
 * 左侧导航菜单组件
 * 使用 MUI List + ListItem 实现，支持预警徽标
 */
export default function Sidebar({ onNavigate }: SidebarProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const { unhandledCount } = useAlert()

  return (
    <Box>
      <Toolbar sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Typography variant="h6" noWrap component="div" color="primary">
          考勤管理系统
        </Typography>
      </Toolbar>
      <Divider />
      <List>
        {menuItems.map((item) => (
          <ListItem key={item.path} disablePadding>
            <ListItemButton
              selected={location.pathname.startsWith(item.path)}
              onClick={() => {
                navigate(item.path)
                onNavigate?.()
              }}
            >
              <ListItemIcon>
                {item.showBadge && unhandledCount > 0 ? (
                  <Badge badgeContent={unhandledCount} color="error">
                    {item.icon}
                  </Badge>
                ) : (
                  item.icon
                )}
              </ListItemIcon>
              <ListItemText primary={item.text} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </Box>
  )
}
