import { Box, Typography, Grid } from '@mui/material'
import type { LeaveRecord, Employee } from '../../types'
import { generateLeaveFormId } from '../../utils/leaveCalc'
import dayjs from 'dayjs'

/** 字段显示/隐藏配置 */
export interface LeavePrintFieldConfig {
  showCode: boolean
  showName: boolean
  showDepartment: boolean
  showLeaveType: boolean
  showDays: boolean
  showDateRange: boolean
  showReason: boolean
  showId: boolean
  showSignatures: boolean
}

/** 默认字段配置（全部显示） */
export const DEFAULT_FIELD_CONFIG: LeavePrintFieldConfig = {
  showCode: true,
  showName: true,
  showDepartment: true,
  showLeaveType: true,
  showDays: true,
  showDateRange: true,
  showReason: true,
  showId: true,
  showSignatures: true,
}

interface LeavePrintComponentProps {
  record: LeaveRecord & { employee?: Employee }
  hospitalName?: string
  fieldConfig?: LeavePrintFieldConfig
  paperOrientation?: 'portrait' | 'landscape'
}

/**
 * 请假单打印预览组件
 * A4 格式，含字段：编号/姓名/科室/假别/起止日期/天数/事由/签字栏
 * 支持字段显示/隐藏配置
 */
export default function LeavePrintComponent({
  record,
  hospitalName = '医院',
  fieldConfig = DEFAULT_FIELD_CONFIG,
  paperOrientation = 'portrait',
}: LeavePrintComponentProps) {
  const formId = generateLeaveFormId(record.id)
  const today = dayjs().format('YYYY-MM-DD')

  const labelStyle: React.CSSProperties = {
    border: '1px solid #333',
    padding: '8px 12px',
    backgroundColor: '#f5f5f5',
    fontWeight: 'bold',
    width: '15%',
    textAlign: 'center',
  }

  const valueStyle: React.CSSProperties = {
    border: '1px solid #333',
    padding: '8px 12px',
    width: '18%',
    textAlign: 'center',
  }

  return (
    <Box
      className="print-area"
      sx={{
        maxWidth: paperOrientation === 'portrait' ? 800 : 1130,
        mx: 'auto',
        p: 3,
        bgcolor: 'white',
        '@media print': {
          maxWidth: '100%',
          boxShadow: 'none',
          padding: 0,
        },
      }}
    >
      {/* 标题 */}
      <Box sx={{ textAlign: 'center', mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 'bold' }}>
          {hospitalName}职工请假申请单
        </Typography>
      </Box>

      {/* 编号 */}
      {fieldConfig.showId && (
        <Box sx={{ mb: 2 }}>
          <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
            单据编号：{formId}
          </Typography>
        </Box>
      )}

      {/* 主体表格 */}
      <Box sx={{ border: '1px solid #333', p: 2 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <tbody>
            {/* 第一行：编号、姓名、科室 */}
            {(fieldConfig.showCode || fieldConfig.showName || fieldConfig.showDepartment) && (
              <tr>
                {fieldConfig.showCode && (
                  <>
                    <td style={labelStyle}>职工编号</td>
                    <td style={valueStyle}>{record.employee?.code || '-'}</td>
                  </>
                )}
                {fieldConfig.showName && (
                  <>
                    <td style={labelStyle}>姓名</td>
                    <td style={valueStyle}>{record.employee?.name || '-'}</td>
                  </>
                )}
                {fieldConfig.showDepartment && (
                  <>
                    <td style={labelStyle}>科室</td>
                    <td style={valueStyle}>{record.employee?.department || '-'}</td>
                  </>
                )}
              </tr>
            )}

            {/* 第二行：假别、天数、申请日期 */}
            {(fieldConfig.showLeaveType || fieldConfig.showDays) && (
              <tr>
                {fieldConfig.showLeaveType && (
                  <>
                    <td style={labelStyle}>假别</td>
                    <td style={valueStyle}>{record.leaveType}</td>
                  </>
                )}
                {fieldConfig.showDays && (
                  <>
                    <td style={labelStyle}>请假天数</td>
                    <td style={valueStyle}>{record.days} 天</td>
                  </>
                )}
                <td style={labelStyle}>申请日期</td>
                <td style={valueStyle}>{today}</td>
              </tr>
            )}

            {/* 第三行：起止日期 */}
            {fieldConfig.showDateRange && (
              <tr>
                <td style={labelStyle}>请假起止日期</td>
                <td colSpan={5} style={{ ...valueStyle, textAlign: 'left' }}>
                  {record.startDate} 至 {record.endDate}
                </td>
              </tr>
            )}

            {/* 第四行：事由 */}
            {fieldConfig.showReason && (
              <tr>
                <td style={labelStyle}>请假事由</td>
                <td
                  colSpan={5}
                  style={{ ...valueStyle, height: 80, verticalAlign: 'top', textAlign: 'left' }}
                >
                  {record.reason || '（无）'}
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* 申请人签字 */}
        <Box sx={{ mt: 3, display: 'flex', justifyContent: 'space-between' }}>
          <Typography>申请人签字：________________</Typography>
          <Typography>日期：______年______月______日</Typography>
        </Box>

        {/* 审批签字栏 */}
        {fieldConfig.showSignatures && (
          <Box sx={{ mt: 3, borderTop: '1px solid #333', pt: 2 }}>
            <Grid container spacing={2}>
              <Grid item xs={4}>
                <Typography sx={{ fontWeight: 'bold' }}>科室主任意见：</Typography>
                <Box sx={{ height: 60 }} />
                <Typography>签字：___________</Typography>
              </Grid>
              <Grid item xs={4}>
                <Typography sx={{ fontWeight: 'bold' }}>人事科意见：</Typography>
                <Box sx={{ height: 60 }} />
                <Typography>签字：___________</Typography>
              </Grid>
              <Grid item xs={4}>
                <Typography sx={{ fontWeight: 'bold' }}>院领导意见：</Typography>
                <Box sx={{ height: 60 }} />
                <Typography>签字：___________</Typography>
              </Grid>
            </Grid>
          </Box>
        )}
      </Box>

      {/* 页脚 */}
      <Box sx={{ mt: 2, textAlign: 'right' }}>
        <Typography variant="body2" color="text.secondary">
          第 1 页 / 共 1 页
        </Typography>
      </Box>
    </Box>
  )
}
