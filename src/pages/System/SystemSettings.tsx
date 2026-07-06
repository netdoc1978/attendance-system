import { useRef, useState } from 'react'
import {
  Box,
  Typography,
  Card,
  CardContent,
  Button,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Divider,
  Alert,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material'
import {
  Backup as BackupIcon,
  Restore as RestoreIcon,
  Delete as DeleteIcon,
  Download as DownloadIcon,
  Upload as UploadIcon,
  Person as PersonIcon,
} from '@mui/icons-material'
import { db } from '../../db'
import { useAuth } from '../../context/AuthContext'

export default function SystemSettings() {
  const { currentUser, role, switchRole } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null)

  async function handleBackup() {
    try {
      const [employees, leaveRecords, policyConfigs, policyHistories, alertRecords, departments] =
        await Promise.all([
          db.employees.toArray(),
          db.leaveRecords.toArray(),
          db.policyConfigs.toArray(),
          db.policyHistories.toArray(),
          db.alertRecords.toArray(),
          db.departments.toArray(),
        ])

      const data = {
        employees,
        leaveRecords,
        policyConfigs,
        policyHistories,
        alertRecords,
        departments,
        exportDate: new Date().toISOString(),
        version: '1.0.0',
      }

      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `考勤系统备份_${new Date().toISOString().split('T')[0]}.json`
      a.click()
      URL.revokeObjectURL(url)

      setMessage({ type: 'success', text: '数据备份成功！' })
    } catch (error) {
      console.error('备份失败:', error)
      setMessage({ type: 'error', text: '备份失败，请重试' })
    }
  }

  async function handleRestore(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    if (!window.confirm('导入数据将覆盖现有数据，确定继续吗？')) {
      return
    }

    try {
      const text = await file.text()
      const data = JSON.parse(text)

      await db.transaction('rw', db.tables, async () => {
        if (data.employees) {
          await db.employees.clear()
          await db.employees.bulkAdd(data.employees)
        }
        if (data.leaveRecords) {
          await db.leaveRecords.clear()
          await db.leaveRecords.bulkAdd(data.leaveRecords)
        }
        if (data.policyConfigs) {
          await db.policyConfigs.clear()
          await db.policyConfigs.bulkAdd(data.policyConfigs)
        }
        if (data.policyHistories) {
          await db.policyHistories.clear()
          await db.policyHistories.bulkAdd(data.policyHistories)
        }
        if (data.alertRecords) {
          await db.alertRecords.clear()
          await db.alertRecords.bulkAdd(data.alertRecords)
        }
        if (data.departments) {
          await db.departments.clear()
          await db.departments.bulkAdd(data.departments)
        }
      })

      setMessage({ type: 'success', text: '数据恢复成功！请刷新页面以加载最新数据。' })
    } catch (error) {
      console.error('恢复失败:', error)
      setMessage({ type: 'error', text: '数据恢复失败，请检查文件格式' })
    }
  }

  async function handleClearData() {
    if (window.confirm('确定要清空所有数据吗？此操作不可恢复！')) {
      if (window.confirm('再次确认：清空后所有数据将丢失！')) {
        await db.employees.clear()
        await db.leaveRecords.clear()
        await db.alertRecords.clear()
        setMessage({ type: 'info', text: '数据已清空' })
      }
    }
  }

  return (
    <Box>
      <Typography variant="h5" sx={{ mb: 3 }}>
        系统设置
      </Typography>

      {message && (
        <Alert
          severity={message.type}
          sx={{ mb: 2 }}
          onClose={() => setMessage(null)}
        >
          {message.text}
        </Alert>
      )}

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            数据管理
          </Typography>

          <Alert severity="info" sx={{ mb: 2 }}>
            建议定期备份数据，防止意外丢失。导出后可保存到安全的位置。
          </Alert>

          <List>
            <ListItem>
              <BackupIcon sx={{ mr: 2, color: 'primary.main' }} />
              <ListItemText
                primary="数据备份"
                secondary="导出所有数据为JSON文件"
              />
              <ListItemSecondaryAction>
                <Button variant="contained" startIcon={<DownloadIcon />} onClick={handleBackup}>
                  导出备份
                </Button>
              </ListItemSecondaryAction>
            </ListItem>

            <Divider />

            <ListItem>
              <RestoreIcon sx={{ mr: 2, color: 'warning.main' }} />
              <ListItemText
                primary="数据恢复"
                secondary="从备份文件导入数据（将覆盖现有数据）"
              />
              <ListItemSecondaryAction>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".json"
                  style={{ display: 'none' }}
                  onChange={handleRestore}
                />
                <Button
                  variant="outlined"
                  startIcon={<UploadIcon />}
                  onClick={() => fileInputRef.current?.click()}
                >
                  导入数据
                </Button>
              </ListItemSecondaryAction>
            </ListItem>

            <Divider />

            <ListItem>
              <DeleteIcon sx={{ mr: 2, color: 'error.main' }} />
              <ListItemText
                primary="清空数据"
                secondary="清空所有业务数据（谨慎操作）"
              />
              <ListItemSecondaryAction>
                <Button variant="outlined" color="error" onClick={handleClearData}>
                  清空
                </Button>
              </ListItemSecondaryAction>
            </ListItem>
          </List>
        </CardContent>
      </Card>

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            用户管理
          </Typography>
          <List>
            <ListItem>
              <PersonIcon sx={{ mr: 2, color: 'primary.main' }} />
              <ListItemText
                primary={`当前用户：${currentUser?.name || '未登录'}`}
                secondary={`用户名：${currentUser?.username || '-'} ｜ 角色：${role}`}
              />
            </ListItem>
            <ListItem>
              <ListItemText primary="切换角色（P1 测试用）" />
              <ListItemSecondaryAction>
                <FormControl size="small" sx={{ minWidth: 150 }}>
                  <InputLabel>角色</InputLabel>
                  <Select
                    value={role}
                    label="角色"
                    onChange={(e) => switchRole(e.target.value as any)}
                  >
                    <MenuItem value="admin">管理员</MenuItem>
                    <MenuItem value="department_head">科室主任</MenuItem>
                    <MenuItem value="employee">普通职工</MenuItem>
                  </Select>
                </FormControl>
              </ListItemSecondaryAction>
            </ListItem>
          </List>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            系统信息
          </Typography>
          <List>
            <ListItem>
              <ListItemText primary="系统版本" secondary="v1.0.0" />
            </ListItem>
            <ListItem>
              <ListItemText primary="技术栈" secondary="Vite + React + MUI + Dexie.js" />
            </ListItem>
            <ListItem>
              <ListItemText primary="数据存储" secondary="IndexedDB (本地浏览器存储)" />
            </ListItem>
          </List>
        </CardContent>
      </Card>
    </Box>
  )
}
