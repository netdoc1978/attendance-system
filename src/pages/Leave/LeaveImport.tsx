import { useRef, useState, ChangeEvent } from 'react'
import { useNavigate } from 'react-router-dom'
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
  Alert,
} from '@mui/material'
import {
  Upload as UploadIcon,
  Check as CheckIcon,
  Close as CloseIcon,
  Download as DownloadIcon,
  ArrowBack as BackIcon,
} from '@mui/icons-material'
import {
  downloadLeaveTemplate,
  parseAndValidateLeaveExcel,
  importLeaveRecords,
  type ImportValidationResult,
  type ImportResult,
} from '../../utils/excel'

export default function LeaveImport() {
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [results, setResults] = useState<ImportValidationResult[]>([])
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<ImportResult | null>(null)
  const [parseError, setParseError] = useState('')

  function handleDownloadTemplate() {
    downloadLeaveTemplate()
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setParseError('')
    setImportResult(null)

    try {
      const validated = await parseAndValidateLeaveExcel(file)
      setResults(validated)
    } catch (error) {
      console.error('解析Excel失败:', error)
      setParseError('解析Excel文件失败，请检查文件格式')
    }
  }

  async function handleImport() {
    setImporting(true)
    try {
      const result = await importLeaveRecords(results)
      setImportResult(result)
      if (result.success > 0) {
        setResults([])
      }
    } catch (error) {
      console.error('导入失败:', error)
      setParseError('导入失败，请重试')
    } finally {
      setImporting(false)
    }
  }

  return (
    <Box>
      <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
        <Button startIcon={<BackIcon />} onClick={() => navigate('/leave')}>
          返回
        </Button>
        <Typography variant="h5">Excel导入请假记录</Typography>
      </Box>

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            1. 下载模板
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            请先下载标准模板，按模板格式填写请假记录
          </Typography>
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            onClick={handleDownloadTemplate}
            sx={{ mb: 3 }}
          >
            下载Excel模板
          </Button>

          <Typography variant="h6" gutterBottom>
            2. 上传文件
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            支持 .xlsx、.xls 格式文件
          </Typography>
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
          >
            选择Excel文件
          </Button>
        </CardContent>
      </Card>

      {parseError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {parseError}
        </Alert>
      )}

      {results.length > 0 && (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              3. 预览数据
            </Typography>

            <Alert severity="info" sx={{ mb: 2 }}>
              共 {results.length} 行，有效 {results.filter((r) => r.valid).length} 行，无效{' '}
              {results.filter((r) => !r.valid).length} 行
            </Alert>

            <TableContainer component={Paper} sx={{ maxHeight: 400, mb: 2 }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell>行号</TableCell>
                    <TableCell>状态</TableCell>
                    <TableCell>职工编号</TableCell>
                    <TableCell>姓名</TableCell>
                    <TableCell>假别</TableCell>
                    <TableCell>起始日期</TableCell>
                    <TableCell>结束日期</TableCell>
                    <TableCell>天数</TableCell>
                    <TableCell>错误信息</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {results.map((result, index) => (
                    <TableRow
                      key={index}
                      sx={{ bgcolor: result.valid ? undefined : '#fef2f2' }}
                    >
                      <TableCell>{result.row}</TableCell>
                      <TableCell>
                        {result.valid ? (
                          <CheckIcon color="success" />
                        ) : (
                          <CloseIcon color="error" />
                        )}
                      </TableCell>
                      <TableCell>{result.data.职工编号}</TableCell>
                      <TableCell>{result.data.姓名}</TableCell>
                      <TableCell>{result.data.假别}</TableCell>
                      <TableCell>{result.data.起始日期}</TableCell>
                      <TableCell>{result.data.结束日期}</TableCell>
                      <TableCell>{result.data.天数 || '自动计算'}</TableCell>
                      <TableCell>{result.errors.join(', ')}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
              <Button variant="outlined" onClick={() => setResults([])}>
                重新选择
              </Button>
              <Button
                variant="contained"
                onClick={handleImport}
                disabled={importing || results.filter((r) => r.valid).length === 0}
              >
                {importing
                  ? '导入中...'
                  : `确认导入 (${results.filter((r) => r.valid).length} 行)`}
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}

      {importResult && (
        <Alert
          severity={importResult.failed === 0 ? 'success' : 'warning'}
          sx={{ mt: 2 }}
        >
          导入完成！成功 {importResult.success} 行，失败 {importResult.failed} 行
          {importResult.errors.length > 0 && (
            <Box sx={{ mt: 1 }}>
              {importResult.errors.slice(0, 5).map((e, i) => (
                <Typography key={i} variant="body2">
                  第{e.row}行：{e.message}
                </Typography>
              ))}
            </Box>
          )}
        </Alert>
      )}
    </Box>
  )
}
