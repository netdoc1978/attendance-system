import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { ThemeProvider, createTheme } from '@mui/material/styles'
import CssBaseline from '@mui/material/CssBaseline'
import { PolicyProvider } from './context/PolicyContext'
import { AlertProvider } from './context/AlertContext'
import { AuthProvider } from './context/AuthContext'
import Layout from './components/Layout/Layout'
import EmployeeList from './pages/Employee/EmployeeList'
import EmployeeForm from './pages/Employee/EmployeeForm'
import LeaveList from './pages/Leave/LeaveList'
import LeaveForm from './pages/Leave/LeaveForm'
import LeaveImport from './pages/Leave/LeaveImport'
import Statistics from './pages/Statistics/Statistics'
import PolicySettings from './pages/Policy/PolicySettings'
import AlertCenter from './pages/Alert/AlertCenter'
import LeavePrint from './pages/Print/LeavePrint'
import SystemSettings from './pages/System/SystemSettings'
import { initializeDatabase } from './db'

const theme = createTheme({
  palette: {
    primary: {
      main: '#2563eb',
    },
    secondary: {
      main: '#64748b',
    },
    background: {
      default: '#f5f5f5',
    },
  },
  typography: {
    fontFamily: [
      '-apple-system',
      'BlinkMacSystemFont',
      '"Segoe UI"',
      'Roboto',
      '"Helvetica Neue"',
      'Arial',
      'sans-serif',
    ].join(','),
  },
})

function App() {
  const [dbReady, setDbReady] = useState(false)

  useEffect(() => {
    initializeDatabase()
      .then(() => setDbReady(true))
      .catch((err) => {
        console.error('数据库初始化失败:', err)
        setDbReady(true) // 即使失败也继续，避免页面空白
      })
  }, [])

  if (!dbReady) {
    return null // 等待数据库初始化
  }

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AuthProvider>
        <PolicyProvider>
          <AlertProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<Layout />}>
                  <Route index element={<Navigate to="/employees" replace />} />
                  <Route path="employees" element={<EmployeeList />} />
                  <Route path="employees/new" element={<EmployeeForm />} />
                  <Route path="employees/:id" element={<EmployeeForm />} />
                  <Route path="leave" element={<LeaveList />} />
                  <Route path="leave/new" element={<LeaveForm />} />
                  <Route path="leave/import" element={<LeaveImport />} />
                  <Route path="statistics" element={<Statistics />} />
                  <Route path="policy" element={<PolicySettings />} />
                  <Route path="alert" element={<AlertCenter />} />
                  <Route path="print/:id?" element={<LeavePrint />} />
                  <Route path="system" element={<SystemSettings />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </AlertProvider>
        </PolicyProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
