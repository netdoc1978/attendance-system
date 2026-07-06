import { useState, useEffect } from 'react'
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
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TablePagination,
  Alert,
} from '@mui/material'
import {
  Add as AddIcon,
  Search as SearchIcon,
  Edit as EditIcon,
  FileUpload as ImportIcon,
  Warning as WarningIcon,
  Print as PrintIcon,
} from '@mui/icons-material'
import { db } from '../../db'
import type { LeaveRecord, Employee } from '../../types'
import { LEAVE_TYPES } from '../../constants/policies'

const LEAVE_TYPE_LIST: string[] = [...LEAVE_TYPES]

export default function LeaveList() {
  const navigate = useNavigate()
  const [records, setRecords] = useState<(LeaveRecord & { employee?: Employee })[]>([])
  const [_loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    try {
      const [leaveRecords, employees] = await Promise.all([
        db.leaveRecords.orderBy('createdAt').reverse().toArray(),
        db.employees.toArray(),
      ])
      const empMap = new Map(employees.map((e) => [e.id, e]))
      const merged = leaveRecords.map((r) => ({
        ...r,
        employee: empMap.get(r.employeeId),
      }))
      setRecords(merged)
    } catch (error) {
      console.error('加载数据失败:', error)
    } finally {
      setLoading(false)
    }
  }

  const filteredRecords = records.filter((r) => {
    const emp = r.employee
    const matchSearch =
      !search ||
      (emp?.name && emp.name.includes(search)) ||
      (emp?.code && emp.code.includes(search))
    const matchType = !typeFilter || r.leaveType === typeFilter
    return matchSearch && matchType
  })

  const paginatedRecords = filteredRecords.slice(
    page * rowsPerPage,
    page * rowsPerPage + rowsPerPage
  )

  const getStatusColor = (record: LeaveRecord): 'error' | 'warning' | 'success' | 'default' => {
    if (record.isExceeded) return 'error'
    if (record.status === '预警') return 'warning'
    if (record.status === '已处理') return 'default'
    return 'success'
  }

  return (
    <Box>
      {records.some((r) => r.isExceeded) && (
        <Alert severity="error" sx={{ mb: 2 }}>
          当前存在超期预警记录，请及时处理！
        </Alert>
      )}

      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <TextField
            size="small"
            placeholder="搜索职工姓名/编号"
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
            <InputLabel>假别筛选</InputLabel>
            <Select
              value={typeFilter}
              label="假别筛选"
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <MenuItem value="">全部</MenuItem>
              {LEAVE_TYPE_LIST.map((type) => (
                <MenuItem key={type} value={type}>
                  {type}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outlined" startIcon={<ImportIcon />} onClick={() => navigate('/leave/import')}>
            Excel导入
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => navigate('/leave/new')}
          >
            请假登记
          </Button>
        </Box>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>职工编号</TableCell>
              <TableCell>姓名</TableCell>
              <TableCell>科室</TableCell>
              <TableCell>假别</TableCell>
              <TableCell>开始日期</TableCell>
              <TableCell>结束日期</TableCell>
              <TableCell>天数</TableCell>
              <TableCell>状态</TableCell>
              <TableCell>操作</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {paginatedRecords.map((record) => (
              <TableRow
                key={record.id}
                hover
                sx={{
                  bgcolor: record.isExceeded
                    ? '#fef2f2'
                    : record.status === '预警'
                    ? '#fffbeb'
                    : undefined,
                }}
              >
                <TableCell>{record.employee?.code}</TableCell>
                <TableCell>{record.employee?.name}</TableCell>
                <TableCell>{record.employee?.department}</TableCell>
                <TableCell>{record.leaveType}</TableCell>
                <TableCell>{record.startDate}</TableCell>
                <TableCell>{record.endDate}</TableCell>
                <TableCell>{record.days}天</TableCell>
                <TableCell>
                  <Chip
                    icon={record.isExceeded ? <WarningIcon /> : undefined}
                    label={record.isExceeded ? '超期' : record.status}
                    color={getStatusColor(record)}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  <IconButton size="small" onClick={() => navigate(`/print/${record.id}`)}>
                    <PrintIcon />
                  </IconButton>
                  <IconButton size="small" onClick={() => navigate(`/leave/new?id=${record.id}`)}>
                    <EditIcon />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
            {paginatedRecords.length === 0 && (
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
        count={filteredRecords.length}
        page={page}
        onPageChange={(_, newPage) => setPage(newPage)}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={(e) => {
          setRowsPerPage(parseInt(e.target.value, 10))
          setPage(0)
        }}
        rowsPerPageOptions={[10, 25, 50]}
      />
    </Box>
  )
}
