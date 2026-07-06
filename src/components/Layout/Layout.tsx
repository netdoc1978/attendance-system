import { useState, useEffect } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { Box, Drawer, Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography, List, ListItem, ListItemText, Chip } from '@mui/material'
import Sidebar from './Sidebar'
import Header from './Header'
import { useAlert } from '../../context/AlertContext'
import { db } from '../../db'
import type { AlertRecord } from '../../types'

const DRAWER_WIDTH = 240

export default function Layout() {
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear())
  const { checkAlerts } = useAlert()
  const [startupAlertOpen, setStartupAlertOpen] = useState(false)
  const [startupAlerts, setStartupAlerts] = useState<(AlertRecord & { employeeName?: string })[]>([])

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen)
  }

  // 系统启动时检查超期预警
  useEffect(() => {
    async function checkStartupAlerts() {
      await checkAlerts()
      const allAlerts = await db.alertRecords.toArray()
      const unhandled = allAlerts.filter((a) => !a.isHandled)
      if (unhandled.length > 0) {
        // 加载职工姓名
        const employees = await db.employees.toArray()
        const empMap = new Map(employees.map((e) => [e.id, e.name]))
        const alertsWithNames = unhandled.map((a) => ({
          ...a,
          employeeName: empMap.get(a.employeeId) || `职工${a.employeeId}`,
        }))
        setStartupAlerts(alertsWithNames)
        setStartupAlertOpen(true)
      }
    }
    // 延迟执行以等待数据库初始化完成
    const timer = setTimeout(checkStartupAlerts, 500)
    return () => clearTimeout(timer)
  }, [])

  // 当路由变化时关闭移动端抽屉
  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <Header
        onMenuClick={handleDrawerToggle}
        showMenuButton
        currentYear={currentYear}
        onYearChange={setCurrentYear}
      />
      <Box
        component="nav"
        sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={handleDrawerToggle}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: DRAWER_WIDTH },
          }}
        >
          <Sidebar onNavigate={() => setMobileOpen(false)} />
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: DRAWER_WIDTH },
          }}
          open
        >
          <Sidebar />
        </Drawer>
      </Box>
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 3,
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          mt: { xs: 8, md: 9 },
        }}
      >
        <Outlet context={{ currentYear }} />
      </Box>

      {/* 启动超期预警弹窗 */}
      <Dialog
        open={startupAlertOpen}
        onClose={() => setStartupAlertOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ color: 'error.main', fontWeight: 'bold' }}>
          ⚠️ 系统启动预警提醒
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 2 }}>
            检测到 {startupAlerts.length} 条未处理的预警记录，请及时处理：
          </Typography>
          <List dense>
            {startupAlerts.slice(0, 10).map((alert) => (
              <ListItem key={alert.id} divider>
                <ListItemText
                  primary={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Chip
                        label={alert.severity === 'high' ? '高' : alert.severity === 'medium' ? '中' : '低'}
                        size="small"
                        color={alert.severity === 'high' ? 'error' : alert.severity === 'medium' ? 'warning' : 'info'}
                      />
                      <Typography variant="body2">{alert.employeeName}</Typography>
                    </Box>
                  }
                  secondary={alert.message}
                />
              </ListItem>
            ))}
            {startupAlerts.length > 10 && (
              <ListItem>
                <ListItemText secondary={`...还有 ${startupAlerts.length - 10} 条预警`} />
              </ListItem>
            )}
          </List>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStartupAlertOpen(false)}>稍后处理</Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => {
              setStartupAlertOpen(false)
              navigate('/alert')
            }}
          >
            前往预警中心
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
