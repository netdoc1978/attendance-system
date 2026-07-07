# 医院职工考勤管理系统

面向医院管理者的单机版职工考勤与休假管理系统。预置国家法定休假标准、智能预警超期休假、支持请假单打印与 Excel 批量导入导出，实现全年出勤数据的规范化统计与管理。

**🌐 在线体验（Web 版）**：https://hospital-attendance.netlify.app

**📦 Windows 桌面版（免安装）**：请在 [Releases](https://github.com/netdoc1978/attendance-system/releases) 下载 `*-win-x64.exe` 安装包

---

## ✨ 核心功能

| 模块 | 功能描述 |
|------|---------|
| 👥 **职工管理** | 职工信息增删改查、工龄自动计算、批量 Excel 导入 |
| 📋 **请假管理** | 登记/修改/删除请假记录，自动计算天数（扣法定节假日） |
| 📊 **考勤统计** | 按月/季/年统计，支持按科室筛选，导出 Excel |
| ⚠️ **预警中心** | 超期弹窗提醒 + 列表红色标记，覆盖病假/年休假/事假等 |
| ⚙️ **政策设置** | 查看/修改各假别规则，保留修改历史，一键恢复默认值 |
| 🖨️ **请假单打印** | 生成规范请假单，支持 A4 打印，格式可调整 |
| 💾 **数据备份** | 一键导出/导入 JSON 数据，防止数据丢失 |

---

## 🛠️ 技术栈

| 分类 | 技术 |
|------|------|
| 前端框架 | Vite + React 18 + TypeScript |
| UI 组件 | MUI (Material-UI) v5 |
| 样式方案 | Tailwind CSS v3 |
| 本地数据库 | Dexie.js (IndexedDB) |
| 日期处理 | Day.js |
| Excel 导入导出 | SheetJS (xlsx) |
| 图表 | Recharts |
| 桌面打包 | Electron 28 + electron-builder |
| 测试 | Vitest + Testing Library |

---

## 🚀 快速开始

### 环境要求

- Node.js ≥ 18
- npm ≥ 9

### 1. 克隆项目

```bash
git clone https://github.com/netdoc1978/attendance-system.git
cd attendance-system
```

### 2. 安装依赖

```bash
npm install
```

### 3. 启动开发服务器

```bash
npm run dev
```

访问 http://localhost:3002 即可使用。

### 4. 构建生产版本

```bash
npm run build
```

输出在 `dist/` 目录，可直接用浏览器打开 `dist/index.html`。

### 5. 打包为 Windows 桌面应用

```bash
npm run build:electron
```

输出在 `release/` 目录，生成 NSIS 安装包（`.exe`）和免安装目录。

---

## 📁 项目结构

```
attendance-system/
├── electron/
│   ├── main.cjs          # Electron 主进程入口
│   └── preload.cjs       # 预加载脚本（安全桥接）
├── src/
│   ├── components/       # 公共组件（Layout、Common、Print）
│   ├── constants/
│   │   └── policies.ts   # 默认政策标准库
│   ├── context/          # React Context（Policy/Alert 状态）
│   ├── db/
│   │   ├── index.ts     # Dexie 数据库实例
│   │   ├── schema.ts    # 数据库 Schema
│   │   └── seed.ts      # 黑龙江省默认政策数据
│   ├── hooks/            # 自定义 Hooks
│   ├── pages/            # 页面组件
│   │   ├── Employee/     # 职工管理
│   │   ├── Leave/       # 请假管理
│   │   ├── Statistics/  # 考勤统计
│   │   ├── Policy/      # 政策设置
│   │   ├── Alert/       # 预警中心
│   │   ├── Print/       # 请假单打印
│   │   └── System/      # 系统设置
│   ├── types/            # TypeScript 类型定义
│   ├── utils/            # 工具函数（请假计算/节假日/Excel/打印）
│   ├── App.tsx
│   └── main.tsx
├── public/
├── package.json
├── vite.config.ts
├── tailwind.config.js
└── tsconfig.json
```

---

## 📜 预置政策标准（黑龙江省）

> 系统预置黑龙江省标准，用户可在「政策设置」中修改各项参数。

### 年休假

| 工龄档位 | 天数 |
|---------|------|
| 不满 1 年 | 0 天 |
| 1 — 不满 10 年 | 5 天 |
| 10 — 不满 20 年 | 10 天 |
| 满 20 年及以上 | 15 天 |

### 其他假别

| 假别 | 默认标准 |
|------|---------|
| 病假（医疗期） | 3 — 24 个月（按工龄） |
| 事假 | 年度上限 30 天，预警阈值 20 天 |
| 婚假 | 3 + 12 = **15 天** |
| 产假 | 98 + 90 = **188 天**（难产+15） |
| 陪产假 | **15 天** |
| 丧假 | **3 天** |
| 工伤假 | **12 个月**（可延 12 月） |
| 育儿假 | **10 天/年** |

### 2026 年法定节假日

| 节日 | 日期 | 天数 |
|------|------|------|
| 元旦 | 1月1日 | 1天 |
| 春节 | 1月28日—2月4日 | 8天（含调休） |
| 清明节 | 4月4日—6日 | 3天（含调休） |
| 劳动节 | 5月1日—5日 | 5天（含调休） |
| 端午节 | 6月23日—25日 | 3天（含调休） |
| 中秋节 | 10月6日 | 1天 |
| 国庆节 | 10月1日—8日 | 8天（含调休） |

---

## ⚠️ 预警规则

系统自动检测以下异常并红色标记：

| 预警类型 | 触发条件 | 严重级别 |
|---------|---------|---------|
| 年休假超额 | 已休 > 法定额度 | 中 |
| 病假超医疗期 | 累计病假 > 医疗期 | **高** |
| 事假超阈值 | 年度累计 > 20 天 | 中 |
| 产假超额 | 已休 > 188 天 | 中 |
| 工伤假超期 | 停工留薪期 > 12 月 | **高** |
| 余额为负 | 扣减后 < 0 | **高** |

---

## 🔧 数据存储

所有数据存储在浏览器 IndexedDB 中（本地持久化，**无需联网**）。

- **数据路径**：浏览器私有目录（`indexedDB`）
- **备份方式**：系统设置 → 数据备份 → 导出 JSON 文件
- **数据恢复**：系统设置 → 数据备份 → 导入 JSON 文件

---

## 📄 许可证

MIT License

---

## 🙏 致谢

- [MUI (Material-UI)](https://mui.com/) — React 组件库
- [Dexie.js](https://dexie.org/) — IndexedDB 封装
- [Tailwind CSS](https://tailwindcss.com/) — 样式框架
- [Recharts](https://recharts.org/) — 图表库
- [SheetJS](https://sheetjs.com/) — Excel 处理
- [Electron](https://www.electronjs.org/) — 桌面应用打包
