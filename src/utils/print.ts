/**
 * 打印工具：触发浏览器打印 + 打印样式注入
 */

/** 打印样式 CSS 字符串 */
const PRINT_STYLE_ID = 'attendance-print-style'

/** 请假单打印样式 */
const LEAVE_PRINT_CSS = `
  @page {
    size: A4;
    margin: 15mm;
  }
  @media print {
    body * {
      visibility: hidden;
    }
    .print-area, .print-area * {
      visibility: visible;
    }
    .print-area {
      position: absolute;
      left: 0;
      top: 0;
      width: 100%;
    }
    .no-print {
      display: none !important;
    }
  }
`

/**
 * 注入打印样式到文档头部
 */
export function injectPrintStyles(): void {
  if (document.getElementById(PRINT_STYLE_ID)) return
  const style = document.createElement('style')
  style.id = PRINT_STYLE_ID
  style.textContent = LEAVE_PRINT_CSS
  document.head.appendChild(style)
}

/**
 * 移除打印样式
 */
export function removePrintStyles(): void {
  const existing = document.getElementById(PRINT_STYLE_ID)
  if (existing) {
    existing.remove()
  }
}

/**
 * 触发浏览器打印
 * @param areaSelector 打印区域 CSS 选择器，默认 '.print-area'
 */
export function printDocument(_areaSelector: string = '.print-area'): void {
  injectPrintStyles()
  // 确保样式生效后调用打印
  setTimeout(() => {
    window.print()
  }, 100)
}

/**
 * 打印指定 HTML 内容
 * @param htmlContent 要打印的 HTML 内容
 */
export function printHtmlContent(htmlContent: string): void {
  const printWindow = window.open('', '_blank', 'width=800,height=600')
  if (!printWindow) {
    alert('无法打开打印窗口，请检查浏览器弹窗设置')
    return
  }

  printWindow.document.write(`
    <!DOCTYPE html>
    <html lang="zh-CN">
    <head>
      <meta charset="UTF-8" />
      <title>打印</title>
      <style>
        @page { size: A4; margin: 15mm; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
        ${LEAVE_PRINT_CSS}
      </style>
    </head>
    <body>
      <div class="print-area">${htmlContent}</div>
    </body>
    </html>
  `)
  printWindow.document.close()
  printWindow.focus()
  setTimeout(() => {
    printWindow.print()
    printWindow.close()
  }, 250)
}

/**
 * 设置页面打印方向
 * @param orientation 'portrait' | 'landscape'
 */
export function setPrintOrientation(orientation: 'portrait' | 'landscape'): void {
  let styleEl = document.getElementById('print-orientation-style')
  if (!styleEl) {
    styleEl = document.createElement('style')
    styleEl.id = 'print-orientation-style'
    document.head.appendChild(styleEl)
  }
  styleEl.textContent = `@page { size: A4 ${orientation}; margin: 15mm; }`
}
