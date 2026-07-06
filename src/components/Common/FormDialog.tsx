import { useState, useEffect } from 'react'
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  Box,
} from '@mui/material'
import { Save as SaveIcon } from '@mui/icons-material'

/** 表单字段定义 */
export interface FormField {
  name: string
  label: string
  type?: 'text' | 'number' | 'date' | 'select' | 'textarea'
  options?: { label: string; value: string | number }[]
  required?: boolean
  fullWidth?: boolean
  readOnly?: boolean
  helperText?: string
  defaultValue?: any
}

interface FormDialogProps {
  title: string
  fields: FormField[]
  initialValues?: Record<string, any>
  onSubmit: (values: Record<string, any>) => void | Promise<void>
  open: boolean
  onClose: () => void
  submitLabel?: string
}

/**
 * 通用表单弹窗组件
 * 支持文本、数字、日期、下拉选择、多行文本等字段类型
 */
export default function FormDialog({
  title,
  fields,
  initialValues,
  onSubmit,
  open,
  onClose,
  submitLabel = '保存',
}: FormDialogProps) {
  const [values, setValues] = useState<Record<string, any>>({})
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) {
      const init: Record<string, any> = {}
      fields.forEach((field) => {
        init[field.name] = initialValues?.[field.name] ?? field.defaultValue ?? ''
      })
      setValues(init)
    }
  }, [open, fields, initialValues])

  function handleChange(name: string, value: any) {
    setValues((prev) => ({ ...prev, [name]: value }))
  }

  async function handleSubmit() {
    setLoading(true)
    try {
      await onSubmit(values)
      onClose()
    } catch (error) {
      console.error('表单提交失败:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Box sx={{ mt: 1 }}>
          <Grid container spacing={2}>
            {fields.map((field) => (
              <Grid
                item
                key={field.name}
                xs={12}
                sm={field.fullWidth ? 12 : 6}
              >
                {field.type === 'select' ? (
                  <FormControl fullWidth required={field.required}>
                    <InputLabel>{field.label}</InputLabel>
                    <Select
                      value={values[field.name] || ''}
                      label={field.label}
                      onChange={(e) => handleChange(field.name, e.target.value)}
                      size="small"
                    >
                      {field.options?.map((opt) => (
                        <MenuItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                ) : field.type === 'textarea' ? (
                  <TextField
                    fullWidth
                    label={field.label}
                    value={values[field.name] || ''}
                    onChange={(e) => handleChange(field.name, e.target.value)}
                    multiline
                    rows={3}
                    size="small"
                    required={field.required}
                    helperText={field.helperText}
                    InputProps={field.readOnly ? { readOnly: true } : undefined}
                  />
                ) : (
                  <TextField
                    fullWidth
                    label={field.label}
                    type={field.type || 'text'}
                    value={values[field.name] || ''}
                    onChange={(e) =>
                      handleChange(
                        field.name,
                        field.type === 'number'
                          ? Number(e.target.value)
                          : e.target.value
                      )
                    }
                    size="small"
                    required={field.required}
                    helperText={field.helperText}
                    InputLabelProps={field.type === 'date' ? { shrink: true } : undefined}
                    InputProps={field.readOnly ? { readOnly: true } : undefined}
                  />
                )}
              </Grid>
            ))}
          </Grid>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>取消</Button>
        <Button
          variant="contained"
          startIcon={<SaveIcon />}
          onClick={handleSubmit}
          disabled={loading}
        >
          {loading ? '保存中...' : submitLabel}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
