import { useState, useEffect, FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Box,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  Card,
  CardContent,
  Typography,
  Alert,
  InputAdornment,
  Autocomplete,
} from '@mui/material'
import { Save as SaveIcon, ArrowBack as BackIcon, Calculate as CalcIcon } from '@mui/icons-material'
import { db } from '../../db'
import type { LeaveRecord, Employee, LeaveType } from '../../types'
import { calculateLeaveDays, LEAVE_TYPES, getAnnualLeaveDays } from '../../constants/policies'

const LEAVE_TYPE_LIST: string[] = [...LEAVE_TYPES]

export default function LeaveForm() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const editId = searchParams.get('id')

  const [employees, setEmployees] = useState<Employee[]>([])
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null)
  const [formData, setFormData] = useState({
    employeeId: '',
    leaveType: '' as LeaveType | '',
    startDate: '',
    endDate: '',
    days: 0,
    reason: '',
  })
  const [loading, setLoading] = useState(false)
  const [saved, setSaved] = useState(false)
  const [errors, setErrors] = useState<string[]>([])

  useEffect(() => {
    loadEmployees()
    if (editId) {
      loadRecord()
    }
  }, [editId])

  async function loadEmployees() {
    const emps = await db.employees.where('status').equals('在职').toArray()
    setEmployees(emps)
  }

  async function loadRecord() {
    if (!editId) return
    const record = await db.leaveRecords.get(parseInt(editId))
    if (record) {
      setFormData({
        employeeId: record.employeeId.toString(),
        leaveType: record.leaveType,
        startDate: record.startDate,
        endDate: record.endDate,
        days: record.days,
        reason: record.reason,
      })
      // 编辑模式下，根据 employeeId 查找对应的 Employee 对象设为初始值
      const emp = await db.employees.get(record.employeeId)
      setSelectedEmployee(emp || null)
    }
  }

  function calculateDays() {
    if (formData.startDate && formData.endDate && formData.leaveType) {
      const days = calculateLeaveDays(formData.startDate, formData.endDate, formData.leaveType)
      setFormData({ ...formData, days })
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setErrors([])

    // 验证
    const validationErrors: string[] = []
    if (!formData.employeeId) validationErrors.push('请选择职工')
    if (!formData.leaveType) validationErrors.push('请选择假别')
    if (!formData.startDate) validationErrors.push('请选择开始日期')
    if (!formData.endDate) validationErrors.push('请选择结束日期')
    if (formData.startDate && formData.endDate && formData.startDate > formData.endDate) {
      validationErrors.push('开始日期不能晚于结束日期')
    }

    if (validationErrors.length > 0) {
      setErrors(validationErrors)
      return
    }

    setLoading(true)
    try {
      const now = new Date().toISOString()
      const leaveType = formData.leaveType as LeaveType
      const days = calculateLeaveDays(formData.startDate, formData.endDate, leaveType)

      // 检查是否超期
      const isExceeded = await checkExceeded(parseInt(formData.employeeId), leaveType, days)

      const data: Omit<LeaveRecord, 'id'> = {
        employeeId: parseInt(formData.employeeId),
        leaveType: formData.leaveType as LeaveType,
        startDate: formData.startDate,
        endDate: formData.endDate,
        days,
        reason: formData.reason,
        status: isExceeded ? '预警' : '正常',
        isExceeded,
        createdAt: now,
        updatedAt: now,
      }

      if (editId) {
        await db.leaveRecords.update(parseInt(editId), data)
      } else {
        await db.leaveRecords.add(data)
      }

      setSaved(true)
      setTimeout(() => navigate('/leave'), 1500)
    } catch (error) {
      console.error('保存失败:', error)
      setErrors(['保存失败，请重试'])
    } finally {
      setLoading(false)
    }
  }

  async function checkExceeded(employeeId: number, leaveType: LeaveType, days: number): Promise<boolean> {
    const emp = await db.employees.get(employeeId)
    if (!emp) return false

    const existing = await db.leaveRecords
      .where({ employeeId, leaveType })
      .toArray()
    const used = existing.reduce((sum, r) => sum + r.days, 0)

    if (leaveType === '年休假') {
      const quota = getAnnualLeaveDays(emp.workYears)
      return used + days > quota
    }
    if (leaveType === '事假') {
      return used + days > 20 // 事假预警阈值默认 20 天
    }
    if (leaveType === '丧假') {
      return days > 3 // 单次丧假超过 3 天
    }
    return false
  }

  return (
    <Box>
      <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
        <Button startIcon={<BackIcon />} onClick={() => navigate('/leave')}>
          返回
        </Button>
        <Typography variant="h5">{editId ? '编辑请假' : '请假登记'}</Typography>
      </Box>

      {errors.length > 0 && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {errors.map((e, i) => (
            <div key={i}>{e}</div>
          ))}
        </Alert>
      )}

      {saved && (
        <Alert severity="success" sx={{ mb: 2 }}>
          保存成功！即将返回列表页...
        </Alert>
      )}

      <Card>
        <CardContent>
          <Box component="form" onSubmit={handleSubmit}>
            <Grid container spacing={3}>
              <Grid item xs={12} sm={6}>
                <Autocomplete
                  fullWidth
                  options={employees}
                  value={selectedEmployee}
                  freeSolo={false}
                  isOptionEqualToValue={(option, value) => option.id === value.id}
                  onChange={(_event, newValue: Employee | null) => {
                    setSelectedEmployee(newValue)
                    setFormData({ ...formData, employeeId: newValue?.id?.toString() || '' })
                  }}
                  getOptionLabel={(option) =>
                    `${option.code} - ${option.name} (${option.department})`
                  }
                  filterOptions={(options, state) => {
                    const inputValue = state.inputValue.toLowerCase().trim()
                    if (!inputValue) return options
                    return options.filter(
                      (option) =>
                        option.code.toLowerCase().includes(inputValue) ||
                        option.name.toLowerCase().includes(inputValue) ||
                        option.department.toLowerCase().includes(inputValue)
                    )
                  }}
                  noOptionsText="未找到匹配的职工"
                  renderInput={(params) => (
                    <TextField {...params} label="职工" required />
                  )}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>假别</InputLabel>
                  <Select
                    value={formData.leaveType}
                    label="假别"
                    onChange={(e) =>
                      setFormData({ ...formData, leaveType: e.target.value as LeaveType })
                    }
                  >
                    {LEAVE_TYPE_LIST.map((type) => (
                      <MenuItem key={type} value={type}>
                        {type}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  required
                  type="date"
                  label="开始日期"
                  InputLabelProps={{ shrink: true }}
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  required
                  type="date"
                  label="结束日期"
                  InputLabelProps={{ shrink: true }}
                  value={formData.endDate}
                  onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  required
                  label="请假天数"
                  value={formData.days}
                  InputProps={{
                    endAdornment: (
                      <InputAdornment position="end">
                        <Button size="small" onClick={calculateDays} startIcon={<CalcIcon />}>
                          计算
                        </Button>
                      </InputAdornment>
                    ),
                  }}
                  helperText="点击计算自动扣除节假日"
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  rows={3}
                  label="请假事由"
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                />
              </Grid>
              <Grid item xs={12}>
                <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
                  <Button variant="outlined" onClick={() => navigate('/leave')}>
                    取消
                  </Button>
                  <Button type="submit" variant="contained" startIcon={<SaveIcon />} disabled={loading}>
                    {loading ? '保存中...' : '保存'}
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </Box>
        </CardContent>
      </Card>
    </Box>
  )
}
