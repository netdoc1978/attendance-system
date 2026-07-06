import { useState, useEffect } from 'react'
import {
  Box,
  Button,
  Card,
  CardContent,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Tabs,
  Tab,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
} from '@mui/material'
import { FileDownload as ExportIcon } from '@mui/icons-material'
import * as XLSX from 'xlsx'
import { db } from '../../db'
import type { Employee } from '../../types'
import dayjs from 'dayjs'

type StatisticsPeriod = 'monthly' | 'quarterly' | 'yearly'

interface EmployeeStatistics {
  employee: Employee
  leaveStats: Record<string, number>
  shouldAttend: number
  actualAttend: number
  attendanceRate: number
}

export default function Statistics() {
  const [period, setPeriod] = useState<StatisticsPeriod>('yearly')
  const [year, setYear] = useState(new Date().getFullYear())
  const [month, setMonth] = useState(new Date().getMonth() + 1)
  const [department, setDepartment] = useState('')
  const [departments, setDepartments] = useState<string[]>([])
  const [statistics, setStatistics] = useState<EmployeeStatistics[]>([])
  const [_loading, setLoading] = useState(true)

  useEffect(() => {
    loadDepartments()
  }, [])

  useEffect(() => {
    loadStatistics()
  }, [period, year, month, department])

  async function loadDepartments() {
    const depts = await db.departments.toArray()
    setDepartments(depts.map((d) => d.name))
  }

  async function loadStatistics() {
    setLoading(true)
    try {
      const [employees, leaveRecords] = await Promise.all([
        db.employees.where('status').equals('在职').toArray(),
        db.leaveRecords.toArray(),
      ])

      const filteredEmployees = department
        ? employees.filter((e) => e.department === department)
        : employees

      const stats: EmployeeStatistics[] = filteredEmployees.map((emp) => {
        const empRecords = leaveRecords.filter(
          (r) =>
            r.employeeId === emp.id &&
            dayjs(r.startDate).year() === year
        )

        const leaveStats: Record<string, number> = {}
        const leaveTypes = ['年休假', '病假', '事假', '婚假', '产假', '陪产假', '丧假', '工伤假', '育儿假', '其他']

        leaveTypes.forEach((type) => {
          leaveStats[type] = empRecords
            .filter((r) => r.leaveType === type)
            .reduce((sum, r) => sum + r.days, 0)
        })

        const totalLeave = Object.values(leaveStats).reduce((a, b) => a + b, 0)
        const shouldAttend = getShouldAttendDays(year, month, period)
        const actualAttend = shouldAttend - totalLeave
        const attendanceRate = shouldAttend > 0 ? (actualAttend / shouldAttend) * 100 : 100

        return {
          employee: emp,
          leaveStats,
          shouldAttend,
          actualAttend,
          attendanceRate: Math.round(attendanceRate * 100) / 100,
        }
      })

      setStatistics(stats)
    } catch (error) {
      console.error('加载统计数据失败:', error)
    } finally {
      setLoading(false)
    }
  }

  function getShouldAttendDays(year: number, month: number, period: StatisticsPeriod): number {
    if (period === 'monthly') {
      const daysInMonth = dayjs(`${year}-${month}`).daysInMonth()
      // 粗略估算：每月应出勤天数 = 总天数 - 平均周末数
      return Math.round(daysInMonth * 5 / 7)
    } else if (period === 'quarterly') {
      const endMonth = month + 2
      let total = 0
      for (let m = month; m <= endMonth && m <= 12; m++) {
        const daysInMonth = dayjs(`${year}-${m}`).daysInMonth()
        total += Math.round(daysInMonth * 5 / 7)
      }
      return total
    } else {
      // yearly
      return 250 // 粗略估算年度工作日
    }
  }

  function exportToExcel() {
    const data = statistics.map((s) => ({
      职工编号: s.employee.code,
      姓名: s.employee.name,
      科室: s.employee.department,
      应出勤: s.shouldAttend,
      实际出勤: s.actualAttend,
      出勤率: `${s.attendanceRate}%`,
      年休假: s.leaveStats['年休假'],
      病假: s.leaveStats['病假'],
      事假: s.leaveStats['事假'],
      婚假: s.leaveStats['婚假'],
      产假: s.leaveStats['产假'],
      陪产假: s.leaveStats['陪产假'],
      丧假: s.leaveStats['丧假'],
      工伤假: s.leaveStats['工伤假'],
      育儿假: s.leaveStats['育儿假'],
      其他: s.leaveStats['其他'],
    }))

    const ws = XLSX.utils.json_to_sheet(data)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, '考勤统计')

    const periodLabel = period === 'monthly' ? `${year}年${month}月` : period === 'quarterly' ? `${year}年第${Math.ceil(month / 3)}季度` : `${year}年`
    XLSX.writeFile(wb, `考勤统计_${periodLabel}.xlsx`)
  }

  return (
    <Box>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h5">考勤统计</Typography>
        <Button variant="contained" startIcon={<ExportIcon />} onClick={exportToExcel}>
          导出Excel
        </Button>
      </Box>

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
            <Tabs value={period} onChange={(_, v) => setPeriod(v)}>
              <Tab label="月度" value="monthly" />
              <Tab label="季度" value="quarterly" />
              <Tab label="年度" value="yearly" />
            </Tabs>

            <FormControl size="small" sx={{ minWidth: 120 }}>
              <InputLabel>年份</InputLabel>
              <Select value={year} label="年份" onChange={(e) => setYear(e.target.value as number)}>
                {[2024, 2025, 2026].map((y) => (
                  <MenuItem key={y} value={y}>{y}年</MenuItem>
                ))}
              </Select>
            </FormControl>

            {period === 'monthly' && (
              <FormControl size="small" sx={{ minWidth: 100 }}>
                <InputLabel>月份</InputLabel>
                <Select value={month} label="月份" onChange={(e) => setMonth(e.target.value as number)}>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <MenuItem key={m} value={m}>{m}月</MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}

            {period === 'quarterly' && (
              <FormControl size="small" sx={{ minWidth: 120 }}>
                <InputLabel>季度</InputLabel>
                <Select value={month} label="季度" onChange={(e) => setMonth(e.target.value as number)}>
                  <MenuItem value={1}>第一季度</MenuItem>
                  <MenuItem value={4}>第二季度</MenuItem>
                  <MenuItem value={7}>第三季度</MenuItem>
                  <MenuItem value={10}>第四季度</MenuItem>
                </Select>
              </FormControl>
            )}

            <FormControl size="small" sx={{ minWidth: 150 }}>
              <InputLabel>科室</InputLabel>
              <Select value={department} label="科室" onChange={(e) => setDepartment(e.target.value)}>
                <MenuItem value="">全部</MenuItem>
                {departments.map((d) => (
                  <MenuItem key={d} value={d}>{d}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
        </CardContent>
      </Card>

      <Alert severity="info" sx={{ mb: 2 }}>
        {period === 'monthly' && `${year}年${month}月`}
        {period === 'quarterly' && `${year}年第${Math.ceil(month / 3)}季度`}
        {period === 'yearly' && `${year}年`}考勤统计数据（共 {statistics.length} 名职工）
      </Alert>

      <TableContainer component={Paper}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>职工编号</TableCell>
              <TableCell>姓名</TableCell>
              <TableCell>科室</TableCell>
              <TableCell>应出勤</TableCell>
              <TableCell>实际出勤</TableCell>
              <TableCell>出勤率</TableCell>
              <TableCell>年休假</TableCell>
              <TableCell>病假</TableCell>
              <TableCell>事假</TableCell>
              <TableCell>婚假</TableCell>
              <TableCell>产假</TableCell>
              <TableCell>陪产假</TableCell>
              <TableCell>丧假</TableCell>
              <TableCell>育儿假</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {statistics.map((s) => (
              <TableRow key={s.employee.id}>
                <TableCell>{s.employee.code}</TableCell>
                <TableCell>{s.employee.name}</TableCell>
                <TableCell>{s.employee.department}</TableCell>
                <TableCell>{s.shouldAttend}</TableCell>
                <TableCell>{s.actualAttend}</TableCell>
                <TableCell
                  sx={{
                    color: s.attendanceRate < 80 ? 'error.main' : s.attendanceRate < 90 ? 'warning.main' : 'success.main',
                  }}
                >
                  {s.attendanceRate}%
                </TableCell>
                <TableCell>{s.leaveStats['年休假']}</TableCell>
                <TableCell>{s.leaveStats['病假']}</TableCell>
                <TableCell>{s.leaveStats['事假']}</TableCell>
                <TableCell>{s.leaveStats['婚假']}</TableCell>
                <TableCell>{s.leaveStats['产假']}</TableCell>
                <TableCell>{s.leaveStats['陪产假']}</TableCell>
                <TableCell>{s.leaveStats['丧假']}</TableCell>
                <TableCell>{s.leaveStats['育儿假']}</TableCell>
              </TableRow>
            ))}
            {statistics.length === 0 && (
              <TableRow>
                <TableCell colSpan={14} align="center" sx={{ py: 4 }}>
                  暂无数据
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  )
}
