import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Box,
  Button,
  Card,
  CardContent,
  Typography,
  TextField,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormGroup,
  FormControlLabel,
  Checkbox,
  Divider,
} from '@mui/material'
import { Print as PrintIcon, ArrowBack as BackIcon } from '@mui/icons-material'
import { db } from '../../db'
import type { LeaveRecord, Employee } from '../../types'
import LeavePrintComponent, {
  type LeavePrintFieldConfig,
  DEFAULT_FIELD_CONFIG,
} from '../../components/Print/LeavePrint'
import { setPrintOrientation } from '../../utils/print'

export default function LeavePrint() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [record, setRecord] = useState<(LeaveRecord & { employee?: Employee }) | null>(null)
  const [hospitalName, setHospitalName] = useState('医院')
  const [fieldConfig, setFieldConfig] = useState<LeavePrintFieldConfig>(DEFAULT_FIELD_CONFIG)
  const [paperOrientation, setPaperOrientation] = useState<'portrait' | 'landscape'>('portrait')

  useEffect(() => {
    if (id) {
      loadRecord()
    }
  }, [id])

  async function loadRecord() {
    if (!id) return
    const leaveRecord = await db.leaveRecords.get(parseInt(id))
    if (leaveRecord) {
      const employee = await db.employees.get(leaveRecord.employeeId)
      setRecord({ ...leaveRecord, employee })
    }
  }

  function handlePrint() {
    setPrintOrientation(paperOrientation)
    setTimeout(() => {
      window.print()
    }, 200)
  }

  function updateFieldConfig(key: keyof LeavePrintFieldConfig, value: boolean) {
    setFieldConfig((prev) => ({ ...prev, [key]: value }))
  }

  if (!record) {
    return (
      <Box>
        <Button startIcon={<BackIcon />} onClick={() => navigate('/leave')}>
          返回
        </Button>
        <Typography sx={{ mt: 2 }}>请从请假记录中选择一条进行打印</Typography>
      </Box>
    )
  }

  return (
    <Box>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', className: 'no-print' }}>
        <Button startIcon={<BackIcon />} onClick={() => navigate('/leave')}>
          返回
        </Button>
        <Button variant="contained" startIcon={<PrintIcon />} onClick={handlePrint}>
          打印
        </Button>
      </Box>

      <Grid container spacing={3}>
        {/* 左侧：打印预览 */}
        <Grid item xs={12} md={8}>
          <LeavePrintComponent
            record={record}
            hospitalName={hospitalName}
            fieldConfig={fieldConfig}
            paperOrientation={paperOrientation}
          />
        </Grid>

        {/* 右侧：格式调整面板 */}
        <Grid item xs={12} md={4} className="no-print">
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                格式调整
              </Typography>

              <TextField
                fullWidth
                size="small"
                label="医院名称"
                value={hospitalName}
                onChange={(e) => setHospitalName(e.target.value)}
                sx={{ mb: 2 }}
              />

              <FormControl fullWidth size="small" sx={{ mb: 2 }}>
                <InputLabel>纸张方向</InputLabel>
                <Select
                  value={paperOrientation}
                  label="纸张方向"
                  onChange={(e) =>
                    setPaperOrientation(e.target.value as 'portrait' | 'landscape')
                  }
                >
                  <MenuItem value="portrait">纵向</MenuItem>
                  <MenuItem value="landscape">横向</MenuItem>
                </Select>
              </FormControl>

              <Divider sx={{ my: 2 }} />

              <Typography variant="subtitle2" gutterBottom>
                字段显示/隐藏
              </Typography>
              <FormGroup>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={fieldConfig.showId}
                      onChange={(e) => updateFieldConfig('showId', e.target.checked)}
                      size="small"
                    />
                  }
                  label="单据编号"
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={fieldConfig.showCode}
                      onChange={(e) => updateFieldConfig('showCode', e.target.checked)}
                      size="small"
                    />
                  }
                  label="职工编号"
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={fieldConfig.showName}
                      onChange={(e) => updateFieldConfig('showName', e.target.checked)}
                      size="small"
                    />
                  }
                  label="姓名"
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={fieldConfig.showDepartment}
                      onChange={(e) => updateFieldConfig('showDepartment', e.target.checked)}
                      size="small"
                    />
                  }
                  label="科室"
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={fieldConfig.showLeaveType}
                      onChange={(e) => updateFieldConfig('showLeaveType', e.target.checked)}
                      size="small"
                    />
                  }
                  label="假别"
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={fieldConfig.showDays}
                      onChange={(e) => updateFieldConfig('showDays', e.target.checked)}
                      size="small"
                    />
                  }
                  label="请假天数"
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={fieldConfig.showDateRange}
                      onChange={(e) => updateFieldConfig('showDateRange', e.target.checked)}
                      size="small"
                    />
                  }
                  label="起止日期"
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={fieldConfig.showReason}
                      onChange={(e) => updateFieldConfig('showReason', e.target.checked)}
                      size="small"
                    />
                  }
                  label="请假事由"
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={fieldConfig.showSignatures}
                      onChange={(e) => updateFieldConfig('showSignatures', e.target.checked)}
                      size="small"
                    />
                  }
                  label="审批签字栏"
                />
              </FormGroup>

              <Divider sx={{ my: 2 }} />

              <Button
                fullWidth
                variant="outlined"
                size="small"
                onClick={() => setFieldConfig(DEFAULT_FIELD_CONFIG)}
              >
                恢复默认配置
              </Button>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  )
}
