import { useState, useEffect, useRef, ChangeEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box,
  Button,
  TextField,
  InputAdornment,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TablePagination,
  Typography,
  Alert,
  Snackbar,
} from '@mui/material'
import {
  Add as AddIcon,
  Search as SearchIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  FileUpload as ImportIcon,
  FileDownload as ExportIcon,
  Visibility as ViewIcon,
  Download as DownloadIcon,
  Upload as UploadIcon,
} from '@mui/icons-material'
import { db } from '../../db'
import type { Employee, EmployeeImportResult } from '../../types'
import { calculateWorkYears, getAnnualLeaveDays } from '../../constants/policies'
import {
  exportEmployeesExcel,
  downloadEmployeeTemplate,
  parseAndValidateEmployeeExcel,
  importEmployees,
} from '../../utils/excel'

export default function EmployeeList() {
  const navigate = useNavigate()
  const [employees, setEmployees] = useState<Employee[]>([])
  const [departments, setDepartments] = useState<string[]>([])
  const [_loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; employee?: Employee }>({
    open: false,
  })
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [importDialogOpen, setImportDialogOpen] = useState(false)
  const [importResult, setImportResult] = useState<EmployeeImportResult | null>(null)
  const [importing, setImporting] = useState(false)
  const [parseError, setParseError] = useState('')
  const [snackbar, setSnackbar] = useState<{
    open: boolean
    message: string
    severity: 'success' | 'error' | 'warning'
  }>({ open: false, message: '', severity: 'success' })

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    try {
      const emps = await db.employees.toArray()
      setEmployees(emps)
      // 科室列表 = 数据库已配置科室 ∪ 职工表中出现的科室（含"其它"等自定义值）
      const dbDepts = await db.departments.toArray()
      const dbDeptNames = dbDepts.map((d) => d.name)
      const empDeptNames = [...new Set(emps.map((e) => e.department).filter(Boolean))]
      const allDepts = Array.from(new Set([...dbDeptNames, ...empDeptNames]))
      setDepartments(allDepts.sort())
    } catch (error) {
      console.error('加载数据失败:', error)
      setSnackbar({
        open: true,
        message: '加载数据失败，请刷新页面重试',
        severity: 'error',
      })
    } finally {
      setLoading(false)
    }
  }

  const filteredEmployees = employees.filter((emp) => {
    const matchSearch =
      !search ||
      emp.name.includes(search) ||
      emp.code.includes(search) ||
      (emp.idCard || '').includes(search)
    const matchDept = !departmentFilter || emp.department === departmentFilter
    // status 为空/undefined 也视为在职（兼容旧数据）
    const matchStatus = !emp.status || emp.status === '在职'
    return matchSearch && matchDept && matchStatus
  })

  const paginatedEmployees = filteredEmployees.slice(
    page * rowsPerPage,
    page * rowsPerPage + rowsPerPage
  )

  async function handleDelete() {
    if (deleteDialog.employee) {
      await db.employees.update(deleteDialog.employee.id!, { status: '离职' })
      await loadData()
      setDeleteDialog({ open: false })
    }
  }

  // ===================== 批量导入相关 =====================

  function handleOpenImport() {
    setImportDialogOpen(true)
    setImportResult(null)
    setParseError('')
  }

  function handleCloseImport() {
    setImportDialogOpen(false)
    setImportResult(null)
    setParseError('')
  }

  function handleDownloadTemplate() {
    downloadEmployeeTemplate()
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setParseError('')
    setImportResult(null)

    try {
      const result = await parseAndValidateEmployeeExcel(file)
      setImportResult(result)
    } catch (error) {
      console.error('解析Excel失败:', error)
      setParseError('解析Excel文件失败，请检查文件格式')
    }

    // 重置 input，使同一文件可再次选择
    e.target.value = ''
  }

  async function handleConfirmImport() {
    if (!importResult || importResult.validRows.length === 0) return

    setImporting(true)
    try {
      const result = await importEmployees(importResult.validRows)
      const dupMsg = result.duplicates > 0
        ? `，跳过 ${result.duplicates} 条已存在的记录（${result.duplicateDetails.join('、')}）`
        : ''
      setSnackbar({
        open: true,
        message: `成功导入 ${result.success} 条${dupMsg}${result.failed > 0 ? `，失败 ${result.failed} 条` : ''}`,
        severity: result.failed > 0 || result.duplicates > 0 ? 'warning' : 'success',
      })
      setImportDialogOpen(false)
      setImportResult(null)
      await loadData()
    } catch (error) {
      console.error('导入失败:', error)
      setSnackbar({
        open: true,
        message: '导入失败，请重试',
        severity: 'error',
      })
    } finally {
      setImporting(false)
    }
  }

  return (
    <Box>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <TextField
            size="small"
            placeholder="搜索姓名/编号/身份证"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            }}
          />
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>科室筛选</InputLabel>
            <Select
              value={departmentFilter}
              label="科室筛选"
              onChange={(e) => setDepartmentFilter(e.target.value)}
            >
              <MenuItem value="">全部</MenuItem>
              {departments.map((dept) => (
                <MenuItem key={dept} value={dept}>
                  {dept}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outlined" startIcon={<ImportIcon />} onClick={handleOpenImport}>
            批量导入
          </Button>
          <Button
            variant="outlined"
            startIcon={<ExportIcon />}
            onClick={() => exportEmployeesExcel()}
          >
            导出
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => navigate('/employees/new')}
          >
            新增职工
          </Button>
        </Box>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>职工编号</TableCell>
              <TableCell>姓名</TableCell>
              <TableCell>性别</TableCell>
              <TableCell>科室</TableCell>
              <TableCell>入职日期</TableCell>
              <TableCell>工龄</TableCell>
              <TableCell>年休假天数</TableCell>
              <TableCell>联系电话</TableCell>
              <TableCell>操作</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {paginatedEmployees.map((emp) => {
              const workYears = emp.workYears || calculateWorkYears(emp.entryDate)
              const annualLeave = getAnnualLeaveDays(workYears)
              return (
                <TableRow key={emp.id} hover>
                  <TableCell>{emp.code}</TableCell>
                  <TableCell>{emp.name}</TableCell>
                  <TableCell>{emp.gender}</TableCell>
                  <TableCell>{emp.department}</TableCell>
                  <TableCell>{emp.entryDate}</TableCell>
                  <TableCell>{workYears.toFixed(1)}年</TableCell>
                  <TableCell>
                    <Chip label={`${annualLeave}天`} color="primary" size="small" />
                  </TableCell>
                  <TableCell>{emp.phone}</TableCell>
                  <TableCell>
                    <IconButton size="small" onClick={() => navigate(`/employees/${emp.id}`)}>
                      <ViewIcon />
                    </IconButton>
                    <IconButton size="small" onClick={() => navigate(`/employees/${emp.id}`)}>
                      <EditIcon />
                    </IconButton>
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => setDeleteDialog({ open: true, employee: emp })}
                    >
                      <DeleteIcon />
                    </IconButton>
                  </TableCell>
                </TableRow>
              )
            })}
            {paginatedEmployees.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 4 }}>
                  暂无数据
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <TablePagination
        component="div"
        count={filteredEmployees.length}
        page={page}
        onPageChange={(_, newPage) => setPage(newPage)}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={(e) => {
          setRowsPerPage(parseInt(e.target.value, 10))
          setPage(0)
        }}
        rowsPerPageOptions={[10, 25, 50]}
      />

      <Dialog open={deleteDialog.open} onClose={() => setDeleteDialog({ open: false })}>
        <DialogTitle>确认离职</DialogTitle>
        <DialogContent>
          <Typography>确定将 {deleteDialog.employee?.name} 设为离职状态吗？</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialog({ open: false })}>取消</Button>
          <Button onClick={handleDelete} color="error" variant="contained">
            确认
          </Button>
        </DialogActions>
      </Dialog>

      {/* 批量导入弹窗 */}
      <Dialog
        open={importDialogOpen}
        onClose={handleCloseImport}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>批量导入职工</DialogTitle>
        <DialogContent>
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              请先下载标准模板，按模板格式填写职工信息后上传
            </Typography>
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={handleDownloadTemplate}
              size="small"
            >
              下载模板
            </Button>
          </Box>

          <input
            type="file"
            ref={fileInputRef}
            accept=".xlsx,.xls"
            style={{ display: 'none' }}
            onChange={handleFileUpload}
          />
          <Button
            variant="contained"
            startIcon={<UploadIcon />}
            onClick={() => fileInputRef.current?.click()}
            size="small"
          >
            选择Excel文件
          </Button>

          {parseError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {parseError}
            </Alert>
          )}

          {importResult && (
            <Box sx={{ mt: 2 }}>
              <Alert severity="info" sx={{ mb: 2 }}>
                共 {importResult.totalCount} 行，有效 {importResult.validRows.length} 行，无效{' '}
                {importResult.invalidRows.length} 行
              </Alert>

              {importResult.invalidRows.length > 0 && (
                <>
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    失败行详情：
                  </Typography>
                  <TableContainer component={Paper} sx={{ maxHeight: 200, mb: 2 }}>
                    <Table size="small" stickyHeader>
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ width: 80 }}>行号</TableCell>
                          <TableCell>错误信息</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {importResult.invalidRows.map((invalid, idx) => (
                          <TableRow key={idx} sx={{ bgcolor: '#fef2f2' }}>
                            <TableCell>{invalid.row}</TableCell>
                            <TableCell>{invalid.errors.join('；')}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </>
              )}

              {importResult.validRows.length > 0 && (
                <>
                  <Alert severity="info" sx={{ mb: 1 }}>
                    若科室列填写的名称不在系统科室列表中，将自动归类为「其它」
                  </Alert>
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    有效数据预览：
                  </Typography>
                  <TableContainer component={Paper} sx={{ maxHeight: 250 }}>
                    <Table size="small" stickyHeader>
                      <TableHead>
                        <TableRow>
                          <TableCell>职工编号</TableCell>
                          <TableCell>姓名</TableCell>
                          <TableCell>性别</TableCell>
                          <TableCell>科室</TableCell>
                          <TableCell>入职日期</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {importResult.validRows.map((row, idx) => (
                          <TableRow key={idx}>
                            <TableCell>{row.code || '自动生成'}</TableCell>
                            <TableCell>{row.name}</TableCell>
                            <TableCell>{row.gender}</TableCell>
                            <TableCell>
                              {row.department}
                              {row.department === '其它' && (
                                <Typography component="span" sx={{ ml: 1, color: 'text.disabled', fontSize: '0.75em' }}>
                                  （系统外科室，已归类）
                                </Typography>
                              )}
                            </TableCell>
                            <TableCell>{row.entryDate}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseImport}>取消</Button>
          <Button
            variant="contained"
            onClick={handleConfirmImport}
            disabled={
              importing || !importResult || importResult.validRows.length === 0
            }
          >
            {importing
              ? '导入中...'
              : `确认导入${importResult ? ` (${importResult.validRows.length} 行)` : ''}`}
          </Button>
        </DialogActions>
      </Dialog>

      {/* 操作结果提示 */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert
          severity={snackbar.severity}
          onClose={() => setSnackbar({ ...snackbar, open: false })}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  )
}
