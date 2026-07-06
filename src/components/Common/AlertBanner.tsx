import { useState } from 'react'
import { Alert, IconButton, Collapse, Box } from '@mui/material'
import { Close as CloseIcon, Warning as WarningIcon } from '@mui/icons-material'

interface AlertBannerProps {
  message: string
  severity?: 'error' | 'warning' | 'info' | 'success'
  onDismiss?: () => void
  dismissible?: boolean
}

/**
 * 预警横幅组件
 * 用于页面顶部显示预警信息，支持手动关闭
 */
export default function AlertBanner({
  message,
  severity = 'error',
  onDismiss,
  dismissible = true,
}: AlertBannerProps) {
  const [visible, setVisible] = useState(true)

  function handleDismiss() {
    setVisible(false)
    onDismiss?.()
  }

  return (
    <Box sx={{ width: '100%', mb: 2 }}>
      <Collapse in={visible}>
        <Alert
          severity={severity}
          icon={severity === 'error' || severity === 'warning' ? <WarningIcon /> : undefined}
          action={
            dismissible ? (
              <IconButton
                aria-label="close"
                color="inherit"
                size="small"
                onClick={handleDismiss}
              >
                <CloseIcon fontSize="inherit" />
              </IconButton>
            ) : undefined
          }
          sx={{
            fontWeight: severity === 'error' ? 600 : 400,
            '& .MuiAlert-icon': {
              fontSize: 28,
            },
          }}
        >
          {message}
        </Alert>
      </Collapse>
    </Box>
  )
}
