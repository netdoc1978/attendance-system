import React, { useState, useEffect } from 'react'
import {
  Box,
  Typography,
  Card,
  CardContent,
  Tabs,
  Tab,
  Alert,
  Button,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemText,
  Divider,
} from '@mui/material'
import { Save as SaveIcon, Restore as RestoreIcon, History as HistoryIcon } from '@mui/icons-material'
import { usePolicy } from '../../context/PolicyContext'
import { db } from '../../db'
import type { LeaveType, PolicyHistory } from '../../types'
import { LEAVE_TYPES } from '../../constants/policies'

const leaveTypes: LeaveType[] = LEAVE_TYPES.filter(
  (t) => t !== '其他'
) as LeaveType[]

export default function PolicySettings() {
  const { policies, loading, updatePolicy, resetPolicy } = usePolicy()
  const [selectedType, setSelectedType] = useState<LeaveType>('年休假')
  const [editParams, setEditParams] = useState<Record<string, any>>({})
  const [saving, setSaving] = useState(false)
  const [savedMessage, setSavedMessage] = useState('')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [histories, setHistories] = useState<PolicyHistory[]>([])

  const currentPolicy = policies.get(selectedType)

  useEffect(() => {
    if (currentPolicy) {
      // 深拷贝 params 避免直接修改
      setEditParams(JSON.parse(JSON.stringify(currentPolicy.params)))
    }
  }, [selectedType, currentPolicy])

  if (loading) {
    return <Typography>加载中...</Typography>
  }

  async function handleSave() {
    setSaving(true)
    try {
      // 记录修改历史
      if (currentPolicy) {
        const history: Omit<PolicyHistory, 'id'> = {
          leaveType: selectedType,
          before: currentPolicy.params,
          after: editParams,
          updatedAt: new Date().toISOString(),
          updatedBy: '管理员',
        }
        await db.policyHistories.add(history)
      }
      await updatePolicy(selectedType, editParams)
      setSavedMessage('保存成功！')
      setTimeout(() => setSavedMessage(''), 3000)
    } catch (error) {
      console.error('保存政策失败:', error)
      setSavedMessage('保存失败，请重试')
    } finally {
      setSaving(false)
    }
  }

  async function handleReset() {
    setSaving(true)
    try {
      await resetPolicy(selectedType)
      setSavedMessage('已恢复默认值')
      setTimeout(() => setSavedMessage(''), 3000)
    } catch (error) {
      console.error('恢复默认值失败:', error)
    } finally {
      setSaving(false)
    }
  }

  async function handleViewHistory() {
    const history = await db.policyHistories
      .where('leaveType')
      .equals(selectedType)
      .reverse()
      .toArray()
    setHistories(history)
    setHistoryOpen(true)
  }

  function updateParam(key: string, value: any) {
    setEditParams((prev) => ({ ...prev, [key]: value }))
  }

  const thStyle: React.CSSProperties = {
    border: '1px solid #ddd',
    padding: '8px 12px',
    textAlign: 'left',
    fontWeight: 600,
  }

  const tdStyle: React.CSSProperties = {
    border: '1px solid #ddd',
    padding: '8px 12px',
  }

  return (
    <Box>
      <Typography variant="h5" sx={{ mb: 3 }}>
        政策设置
      </Typography>

      <Alert severity="warning" sx={{ mb: 3 }}>
        ⚠️ 当前显示为国家法定标准默认值，修改后将适用于全院职工，请谨慎操作。
      </Alert>

      {savedMessage && (
        <Alert
          severity={savedMessage.includes('失败') ? 'error' : 'success'}
          sx={{ mb: 2 }}
          onClose={() => setSavedMessage('')}
        >
          {savedMessage}
        </Alert>
      )}

      <Card>
        <CardContent>
          <Tabs
            value={selectedType}
            onChange={(_, v) => setSelectedType(v as LeaveType)}
            variant="scrollable"
            scrollButtons="auto"
          >
            {leaveTypes.map((type) => (
              <Tab key={type} label={type} value={type} />
            ))}
          </Tabs>

          {currentPolicy && (
            <Box sx={{ mt: 3 }}>
              <Typography variant="h6" gutterBottom>
                {selectedType} - 配置参数
              </Typography>
              <Typography color="text.secondary" sx={{ mb: 2 }}>
                政策依据：{editParams.description || currentPolicy.params.description || '无'}
              </Typography>

              {/* 年休假 */}
              {selectedType === '年休假' && (
                <Box>
                  <Typography variant="subtitle2" gutterBottom>
                    工龄档位与年休假天数对照表
                  </Typography>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ background: '#f5f5f5' }}>
                        <th style={thStyle}>工龄条件</th>
                        <th style={thStyle}>法定天数</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(editParams.tiers || []).map((tier: any, i: number) => (
                        <tr key={i}>
                          <td style={tdStyle}>{tier.condition}</td>
                          <td style={tdStyle}>
                            <TextField
                              type="number"
                              size="small"
                              value={tier.days}
                              onChange={(e) => {
                                const tiers = [...editParams.tiers]
                                tiers[i] = { ...tier, days: parseInt(e.target.value, 10) || 0 }
                                updateParam('tiers', tiers)
                              }}
                              sx={{ width: 80 }}
                            />
                            {' '}天
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Box>
              )}

              {/* 病假 */}
              {selectedType === '病假' && (
                <Box>
                  <Typography variant="subtitle2" gutterBottom>
                    医疗期标准
                  </Typography>
                  <Box sx={{ mb: 2 }}>
                    <TextField
                      label="病假工资比例"
                      type="number"
                      size="small"
                      value={(editParams.salaryRatio || 0.8) * 100}
                      onChange={(e) =>
                        updateParam('salaryRatio', (parseFloat(e.target.value) || 80) / 100)
                      }
                      InputProps={{ endAdornment: '%' }}
                      sx={{ width: 150 }}
                    />
                  </Box>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ background: '#f5f5f5' }}>
                        <th style={thStyle}>实际工作年限</th>
                        <th style={thStyle}>本单位工作年限</th>
                        <th style={thStyle}>医疗期</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(editParams.medicalPeriods || []).map((period: any, i: number) => (
                        <tr key={i}>
                          <td style={tdStyle}>{period.workYears}</td>
                          <td style={tdStyle}>{period.companyYears}</td>
                          <td style={tdStyle}>{period.months} 个月</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Box>
              )}

              {/* 事假 */}
              {selectedType === '事假' && (
                <Box>
                  <TextField
                    label="年度累计上限（天）"
                    type="number"
                    size="small"
                    value={editParams.maxDaysPerYear || 30}
                    onChange={(e) => updateParam('maxDaysPerYear', parseInt(e.target.value, 10) || 0)}
                    sx={{ width: 200, mb: 2, display: 'block' }}
                  />
                  <TextField
                    label="预警阈值（天）"
                    type="number"
                    size="small"
                    value={editParams.alertThreshold || 20}
                    onChange={(e) => updateParam('alertThreshold', parseInt(e.target.value, 10) || 0)}
                    sx={{ width: 200, mb: 2, display: 'block' }}
                  />
                  <TextField
                    label="工资比例"
                    type="number"
                    size="small"
                    value={(editParams.salaryRatio || 0) * 100}
                    onChange={(e) => updateParam('salaryRatio', (parseFloat(e.target.value) || 0) / 100)}
                    InputProps={{ endAdornment: '%' }}
                    sx={{ width: 200 }}
                  />
                </Box>
              )}

              {/* 婚假 */}
              {selectedType === '婚假' && (
                <Box>
                  <TextField
                    label="基础婚假（天）"
                    type="number"
                    size="small"
                    value={editParams.baseDays || 3}
                    onChange={(e) => updateParam('baseDays', parseInt(e.target.value, 10) || 0)}
                    sx={{ width: 200, mb: 2, display: 'block' }}
                  />
                  <TextField
                    label="地方延长（天）"
                    type="number"
                    size="small"
                    value={editParams.extensionDays || 0}
                    onChange={(e) => updateParam('extensionDays', parseInt(e.target.value, 10) || 0)}
                    sx={{ width: 200 }}
                  />
                </Box>
              )}

              {/* 产假 */}
              {selectedType === '产假' && (
                <Box>
                  <TextField
                    label="基础产假（天）"
                    type="number"
                    size="small"
                    value={editParams.baseDays || 98}
                    onChange={(e) => updateParam('baseDays', parseInt(e.target.value, 10) || 0)}
                    sx={{ width: 200, mb: 2, display: 'block' }}
                  />
                  <TextField
                    label="难产增加（天）"
                    type="number"
                    size="small"
                    value={editParams.difficultBirthDays || 15}
                    onChange={(e) => updateParam('difficultBirthDays', parseInt(e.target.value, 10) || 0)}
                    sx={{ width: 200, mb: 2, display: 'block' }}
                  />
                  <TextField
                    label="多胞胎每增1个（天）"
                    type="number"
                    size="small"
                    value={editParams.multipleBirthDays || 15}
                    onChange={(e) => updateParam('multipleBirthDays', parseInt(e.target.value, 10) || 0)}
                    sx={{ width: 200, mb: 2, display: 'block' }}
                  />
                  <TextField
                    label="奖励假（天）"
                    type="number"
                    size="small"
                    value={editParams.rewardDays || 60}
                    onChange={(e) => updateParam('rewardDays', parseInt(e.target.value, 10) || 0)}
                    sx={{ width: 200 }}
                  />
                </Box>
              )}

              {/* 陪产假 */}
              {selectedType === '陪产假' && (
                <Box>
                  <TextField
                    label="陪产假天数"
                    type="number"
                    size="small"
                    value={editParams.baseDays || 15}
                    onChange={(e) => updateParam('baseDays', parseInt(e.target.value, 10) || 0)}
                    sx={{ width: 200 }}
                  />
                </Box>
              )}

              {/* 丧假 */}
              {selectedType === '丧假' && (
                <Box>
                  <TextField
                    label="基础丧假（天）"
                    type="number"
                    size="small"
                    value={editParams.baseDays || 3}
                    onChange={(e) => updateParam('baseDays', parseInt(e.target.value, 10) || 0)}
                    sx={{ width: 200 }}
                  />
                </Box>
              )}

              {/* 工伤假 */}
              {selectedType === '工伤假' && (
                <Box>
                  <TextField
                    label="最长停工留薪期（月）"
                    type="number"
                    size="small"
                    value={editParams.maxMonths || 12}
                    onChange={(e) => updateParam('maxMonths', parseInt(e.target.value, 10) || 0)}
                    sx={{ width: 200, mb: 2, display: 'block' }}
                  />
                  <TextField
                    label="可延长不超过（月）"
                    type="number"
                    size="small"
                    value={editParams.extensionMonths || 12}
                    onChange={(e) => updateParam('extensionMonths', parseInt(e.target.value, 10) || 0)}
                    sx={{ width: 200 }}
                  />
                </Box>
              )}

              {/* 育儿假 */}
              {selectedType === '育儿假' && (
                <Box>
                  <TextField
                    label="每年育儿假（天）"
                    type="number"
                    size="small"
                    value={editParams.daysPerYear || 10}
                    onChange={(e) => updateParam('daysPerYear', parseInt(e.target.value, 10) || 0)}
                    sx={{ width: 200, mb: 2, display: 'block' }}
                  />
                  <TextField
                    label="子女年龄限制（周岁以下）"
                    type="number"
                    size="small"
                    value={editParams.childAgeLimit || 3}
                    onChange={(e) => updateParam('childAgeLimit', parseInt(e.target.value, 10) || 0)}
                    sx={{ width: 200 }}
                  />
                </Box>
              )}
            </Box>
          )}

          <Box sx={{ mt: 3, display: 'flex', gap: 2 }}>
            <Button
              variant="contained"
              startIcon={<SaveIcon />}
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? '保存中...' : '保存修改'}
            </Button>
            <Button
              variant="outlined"
              startIcon={<RestoreIcon />}
              onClick={handleReset}
              disabled={saving}
            >
              恢复默认值
            </Button>
            <Button
              variant="outlined"
              startIcon={<HistoryIcon />}
              onClick={handleViewHistory}
            >
              查看修改历史
            </Button>
          </Box>
        </CardContent>
      </Card>

      {/* 修改历史弹窗 */}
      <Dialog open={historyOpen} onClose={() => setHistoryOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>{selectedType} - 修改历史</DialogTitle>
        <DialogContent>
          {histories.length === 0 ? (
            <Typography sx={{ py: 2 }}>暂无修改历史</Typography>
          ) : (
            <List>
              {histories.map((h, i) => (
                <React.Fragment key={i}>
                  <ListItem>
                    <ListItemText
                      primary={`修改时间：${new Date(h.updatedAt).toLocaleString()}  修改人：${h.updatedBy}`}
                      secondary={
                        <Box sx={{ mt: 1 }}>
                          <Typography variant="body2" color="text.secondary">
                            修改前：{JSON.stringify(h.before)}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            修改后：{JSON.stringify(h.after)}
                          </Typography>
                        </Box>
                      }
                    />
                  </ListItem>
                  {i < histories.length - 1 && <Divider />}
                </React.Fragment>
              ))}
            </List>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHistoryOpen(false)}>关闭</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
