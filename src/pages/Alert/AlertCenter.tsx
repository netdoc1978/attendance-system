import { useState, useEffect } from 'react'
import {
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  IconButton,
  Alert,
  Card,
  CardContent,
  Grid,
} from '@mui/material'
import { Check as CheckIcon, Delete as DeleteIcon, Warning as WarningIcon } from '@mui/icons-material'
import { useAlert } from '../../context/AlertContext'
import { db } from '../../db'
import type { Employee } from '../../types'

export default function AlertCenter() {
  const { alerts, handleAlert, dismissAlert, unhandledCount, checkAlerts } = useAlert()
  const [employeeMap, setEmployeeMap] = useState<Map<number, Employee>>(new Map())

  useEffect(() => {
    checkAlerts()
  }, [])

  useEffect(() => {
    async function loadEmployees() {
      const employees = await db.employees.toArray()
      setEmployeeMap(new Map(employees.map((e) => [e.id!, e])))
    }
    loadEmployees()
  }, [])

  const getSeverityColor = (severity: string): 'error' | 'warning' | 'info' => {
    switch (severity) {
      case 'high':
        return 'error'
      case 'medium':
        return 'warning'
      default:
        return 'info'
    }
  }

  const highCount = alerts.filter((a) => a.severity === 'high' && !a.isHandled).length
  const mediumCount = alerts.filter((a) => a.severity === 'medium' && !a.isHandled).length
  const lowCount = alerts.filter((a) => a.severity === 'low' && !a.isHandled).length

  return (
    <Box>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h5">预警中心</Typography>
        {unhandledCount > 0 && (
          <Chip
            icon={<WarningIcon />}
            label={`${unhandledCount} 条未处理`}
            color="error"
          />
        )}
      </Box>

      {/* 统计卡片 */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={4}>
          <Card sx={{ bgcolor: '#fef2f2' }}>
            <CardContent>
              <Typography color="error.main" variant="h4">{highCount}</Typography>
              <Typography color="text.secondary">高级预警</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card sx={{ bgcolor: '#fffbeb' }}>
            <CardContent>
              <Typography color="warning.main" variant="h4">{mediumCount}</Typography>
              <Typography color="text.secondary">中级预警</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card sx={{ bgcolor: '#f0fdf4' }}>
            <CardContent>
              <Typography color="success.main" variant="h4">{lowCount}</Typography>
              <Typography color="text.secondary">低级预警</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {unhandledCount === 0 && (
        <Alert severity="success" sx={{ mb: 3 }}>
          当前没有未处理的预警记录，系统运行正常！
        </Alert>
      )}

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>严重程度</TableCell>
              <TableCell>职工姓名</TableCell>
              <TableCell>预警类型</TableCell>
              <TableCell>预警信息</TableCell>
              <TableCell>时间</TableCell>
              <TableCell>状态</TableCell>
              <TableCell>操作</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {alerts.map((alert) => {
              const employee = employeeMap.get(alert.employeeId)
              return (
                <TableRow
                  key={alert.id}
                  sx={{
                    bgcolor: !alert.isHandled ? '#fef2f2' : undefined,
                  }}
                >
                  <TableCell>
                    <Chip
                      label={alert.severity === 'high' ? '高' : alert.severity === 'medium' ? '中' : '低'}
                      color={getSeverityColor(alert.severity)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    {employee ? `${employee.name}（${employee.code}）` : `职工ID:${alert.employeeId}`}
                  </TableCell>
                  <TableCell>{alert.alertType}</TableCell>
                  <TableCell>{alert.message}</TableCell>
                  <TableCell>{new Date(alert.createdAt).toLocaleString()}</TableCell>
                  <TableCell>
                    <Chip
                      label={alert.isHandled ? '已处理' : '未处理'}
                      color={alert.isHandled ? 'success' : 'error'}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    {!alert.isHandled && (
                      <>
                        <IconButton
                          size="small"
                          color="success"
                          onClick={() => alert.id && handleAlert(alert.id)}
                        >
                          <CheckIcon />
                        </IconButton>
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => alert.id && dismissAlert(alert.id)}
                        >
                          <DeleteIcon />
                        </IconButton>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
            {alerts.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                  暂无预警记录
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  )
}
