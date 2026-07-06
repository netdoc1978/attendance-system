import { useState, useMemo } from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  TablePagination,
  TableSortLabel,
  IconButton,
  Checkbox,
} from '@mui/material'
import { Edit as EditIcon, Delete as DeleteIcon } from '@mui/icons-material'

/** 列定义 */
export interface DataTableColumn<T> {
  id: string
  label: string
  render?: (row: T) => React.ReactNode
  sortable?: boolean
  sortValue?: (row: T) => string | number
  width?: string | number
  align?: 'left' | 'right' | 'center'
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[]
  data: T[]
  onEdit?: (row: T) => void
  onDelete?: (row: T) => void
  selectable?: boolean
  onSelectionChange?: (selectedIds: number[]) => void
  getRowId?: (row: T) => number
  rowSx?: (row: T) => any
  initialPage?: number
  rowsPerPageOptions?: number[]
  initialRowsPerPage?: number
}

/**
 * 通用数据表格组件
 * 支持排序、分页、行选择、编辑/删除操作
 */
export default function DataTable<T extends Record<string, any>>({
  columns,
  data,
  onEdit,
  onDelete,
  selectable = false,
  onSelectionChange,
  getRowId,
  rowSx,
  initialPage = 0,
  rowsPerPageOptions = [10, 25, 50],
  initialRowsPerPage = 10,
}: DataTableProps<T>) {
  const [page, setPage] = useState(initialPage)
  const [rowsPerPage, setRowsPerPage] = useState(initialRowsPerPage)
  const [orderBy, setOrderBy] = useState<string | null>(null)
  const [order, setOrder] = useState<'asc' | 'desc'>('asc')
  const [selected, setSelected] = useState<number[]>([])

  const handleSort = (columnId: string) => {
    const isAsc = orderBy === columnId && order === 'asc'
    setOrder(isAsc ? 'desc' : 'asc')
    setOrderBy(columnId)
  }

  const sortedData = useMemo(() => {
    if (!orderBy) return data
    const column = columns.find((c) => c.id === orderBy)
    if (!column || !column.sortValue) return data

    return [...data].sort((a, b) => {
      const valA = column.sortValue!(a)
      const valB = column.sortValue!(b)
      if (valA < valB) return order === 'asc' ? -1 : 1
      if (valA > valB) return order === 'asc' ? 1 : -1
      return 0
    })
  }, [data, columns, orderBy, order])

  const paginatedData = sortedData.slice(
    page * rowsPerPage,
    page * rowsPerPage + rowsPerPage
  )

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const allIds = data.map((row) => (getRowId ? getRowId(row) : row.id))
      setSelected(allIds)
      onSelectionChange?.(allIds)
    } else {
      setSelected([])
      onSelectionChange?.([])
    }
  }

  const handleSelectRow = (id: number, checked: boolean) => {
    const newSelected = checked
      ? [...selected, id]
      : selected.filter((s) => s !== id)
    setSelected(newSelected)
    onSelectionChange?.(newSelected)
  }

  const hasActions = Boolean(onEdit || onDelete)

  return (
    <Paper>
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              {selectable && (
                <TableCell padding="checkbox">
                  <Checkbox
                    indeterminate={selected.length > 0 && selected.length < data.length}
                    checked={data.length > 0 && selected.length === data.length}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                  />
                </TableCell>
              )}
              {columns.map((col) => (
                <TableCell
                  key={col.id}
                  align={col.align || 'left'}
                  sx={{ width: col.width }}
                >
                  {col.sortable && col.sortValue ? (
                    <TableSortLabel
                      active={orderBy === col.id}
                      direction={orderBy === col.id ? order : 'asc'}
                      onClick={() => handleSort(col.id)}
                    >
                      {col.label}
                    </TableSortLabel>
                  ) : (
                    col.label
                  )}
                </TableCell>
              ))}
              {hasActions && (
                <TableCell align="center" sx={{ width: 120 }}>
                  操作
                </TableCell>
              )}
            </TableRow>
          </TableHead>
          <TableBody>
            {paginatedData.map((row, index) => {
              const rowId = getRowId ? getRowId(row) : row.id
              const isSelectable = selectable && rowId !== undefined
              return (
                <TableRow
                  key={rowId || index}
                  hover
                  sx={rowSx ? rowSx(row) : undefined}
                >
                  {isSelectable && (
                    <TableCell padding="checkbox">
                      <Checkbox
                        checked={selected.includes(rowId)}
                        onChange={(e) => handleSelectRow(rowId, e.target.checked)}
                      />
                    </TableCell>
                  )}
                  {columns.map((col) => (
                    <TableCell key={col.id} align={col.align || 'left'}>
                      {col.render ? col.render(row) : row[col.id]}
                    </TableCell>
                  ))}
                  {hasActions && (
                    <TableCell align="center">
                      {onEdit && (
                        <IconButton size="small" onClick={() => onEdit(row)}>
                          <EditIcon fontSize="small" />
                        </IconButton>
                      )}
                      {onDelete && (
                        <IconButton size="small" color="error" onClick={() => onDelete(row)}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              )
            })}
            {paginatedData.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={columns.length + (selectable ? 1 : 0) + (hasActions ? 1 : 0)}
                  align="center"
                  sx={{ py: 4 }}
                >
                  暂无数据
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        component="div"
        count={sortedData.length}
        page={page}
        onPageChange={(_, newPage) => setPage(newPage)}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={(e) => {
          setRowsPerPage(parseInt(e.target.value, 10))
          setPage(0)
        }}
        rowsPerPageOptions={rowsPerPageOptions}
        labelRowsPerPage="每页"
        labelDisplayedRows={({ from, to, count }) => `${from}-${to} / 共 ${count} 条`}
      />
    </Paper>
  )
}
