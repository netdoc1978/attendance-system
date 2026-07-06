import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
} from '@mui/material'
import {
  Save as SaveIcon,
  ArrowBack as BackIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material'
import { db } from '../../db'
import type { Employee, Department } from '../../types'
import { calculateWorkYears, getAnnualLeaveDays } from '../../constants/policies'
import { DEFAULT_DEPARTMENTS } from '../../db/seed'

export default function EmployeeForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const isEdit = Boolean(id)

  const [formData, setFormData] = useState<Partial<Employee>>({
    code: '',
    name: '',
    gender: '男',
    department: '',
    entryDate: '',
    idCard: '',
    phone: '',
    workYears: 0,
  })
  const [departments, setDepartments] = useState<Department[]>([])
  const [loading, setLoading] = useState(false)
  const [saved, setSaved] = useState(false)
  const [deptDialogOpen, setDeptDialogOpen] = useState(false)
  const [newDeptName, setNewDeptName] = useState('')
  const [deptSaveError, setDeptSaveError] = useState('')

  useEffect(() => {
    loadDepartments()
    if (isEdit) {
      loadEmployee()
    }
  }, [id])

  async function loadDepartments() {
    let depts = await db.departments.toArray()
    // 若科室表为空，先用 DEFAULT_DEPARTMENTS 初始化
    if (depts.length === 0) {
      await db.departments.bulkAdd(
        DEFAULT_DEPARTMENTS.map((name) => ({
          name,
          createdAt: new Date().toISOString(),
        }))
      )
      depts = await db.departments.toArray()
    }
    setDepartments(depts)
  }

  async function handleAddDepartment() {
    const name = newDeptName.trim()
    if (!name) {
      setDeptSaveError('科室名称不能为空')
      return
    }
    if (departments.some((d) => d.name === name)) {
      setDeptSaveError('该科室已存在')
      return
    }
    await db.departments.add({ name, createdAt: new Date().toISOString() })
    await loadDepartments()
    setNewDeptName('')
    setDeptSaveError('')
    // 自动选中新添加的科室
    setFormData((prev) => ({ ...prev, department: name }))
  }

  async function handleDeleteDepartment(id: number, name: string) {
    if (!window.confirm(`确定删除科室"${name}"？`)) return
    await db.departments.delete(id)
    await loadDepartments()
    // 若当前表单正在使用被删除的科室，清空选择
    if (formData.department === name) {
      setFormData((prev) => ({ ...prev, department: '' }))
    }
  }

  async function loadEmployee() {
    if (!id) return
    const emp = await db.employees.get(parseInt(id))
    if (emp) {
      setFormData({
        ...emp,
        workYears: calculateWorkYears(emp.entryDate),
      })
    }
  }

  const workYears = formData.entryDate
    ? calculateWorkYears(formData.entryDate)
    : formData.workYears || 0
  const annualLeave = getAnnualLeaveDays(workYears)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)

    try {
      const now = new Date().toISOString()

      // 非编辑模式下，若职工编号为空则自动生成
      let code = formData.code
      if (!isEdit && !code) {
        const count = await db.employees.count()
        code = `EMP${String(count + 1).padStart(4, '0')}`
      }

      const data = {
        ...formData,
        code,
        entryDate: formData.entryDate || '',
        workYears,
        status: '在职' as const,
        updatedAt: now,
        createdAt: isEdit ? (formData as Employee).createdAt : now,
      }

      if (isEdit) {
        await db.employees.update(parseInt(id!), data)
      } else {
        await db.employees.add(data as Omit<Employee, 'id'>)
      }

      setSaved(true)
      setTimeout(() => navigate('/employees'), 1500)
    } catch (error) {
      console.error('保存失败:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Box>
      <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
        <Button startIcon={<BackIcon />} onClick={() => navigate('/employees')}>
          返回
        </Button>
        <Typography variant="h5">{isEdit ? '编辑职工' : '新增职工'}</Typography>
      </Box>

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
                <TextField
                  fullWidth
                  label="职工编号"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  helperText="留空将自动生成"
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  required
                  label="姓名"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>性别</InputLabel>
                  <Select
                    value={formData.gender}
                    label="性别"
                    onChange={(e) =>
                      setFormData({ ...formData, gender: e.target.value as '男' | '女' })
                    }
                  >
                    <MenuItem value="男">男</MenuItem>
                    <MenuItem value="女">女</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>科室</InputLabel>
                  <Select
                    value={formData.department}
                    label="科室"
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    endAdornment={
                      <IconButton
                        size="small"
                        onClick={(e) => { e.stopPropagation(); setDeptDialogOpen(true) }}
                        sx={{ mr: 1 }}
                        title="管理科室"
                      >
                        <AddIcon fontSize="small" />
                      </IconButton>
                    }
                  >
                    {departments.map((dept) => (
                      <MenuItem key={dept.id} value={dept.name}>
                        {dept.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  required
                  type="date"
                  label="入职日期"
                  InputLabelProps={{ shrink: true }}
                  value={formData.entryDate}
                  onChange={(e) => setFormData({ ...formData, entryDate: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="工龄"
                  value={`${workYears.toFixed(1)} 年`}
                  InputProps={{ readOnly: true }}
                  helperText="自动计算"
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="年休假天数"
                  value={`${annualLeave} 天`}
                  InputProps={{ readOnly: true }}
                  helperText="根据工龄自动计算"
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="身份证号"
                  value={formData.idCard}
                  onChange={(e) => setFormData({ ...formData, idCard: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="联系电话"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </Grid>
              <Grid item xs={12}>
                <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
                  <Button variant="outlined" onClick={() => navigate('/employees')}>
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

      {/* 科室管理弹窗 */}
      <Dialog open={deptDialogOpen} onClose={() => setDeptDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>科室管理</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', gap: 1, mb: 2, mt: 1 }}>
            <TextField
              size="small"
              label="新科室名称"
              value={newDeptName}
              onChange={(e) => { setNewDeptName(e.target.value); setDeptSaveError('') }}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAddDepartment() }}
              error={Boolean(deptSaveError)}
              helperText={deptSaveError}
              sx={{ flex: 1 }}
            />
            <Button variant="contained" onClick={handleAddDepartment} startIcon={<AddIcon />}>
              添加
            </Button>
          </Box>
          <Typography variant="subtitle2" sx={{ mb: 1, color: 'text.secondary' }}>
            已有的科室（{departments.length} 个）
          </Typography>
          <List dense sx={{ maxHeight: 300, overflow: 'auto', border: '1px solid #eee', borderRadius: 1 }}>
            {departments.map((dept) => (
              <ListItem key={dept.id} divider>
                <ListItemText primary={dept.name} />
                <ListItemSecondaryAction>
                  <IconButton
                    edge="end"
                    size="small"
                    color="error"
                    onClick={() => dept.id && handleDeleteDepartment(dept.id, dept.name)}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </ListItemSecondaryAction>
              </ListItem>
            ))}
          </List>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeptDialogOpen(false)}>关闭</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
