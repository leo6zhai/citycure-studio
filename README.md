# CityCure Studio 2.0

整合升级自 5 个旧版 Google AI Studio 城市修复性微更新应用（`CityCure`、`CityCure AI - Urban Restoration`、`社区修复设计 AI 渲染器`、`社区公共空间素材库`、`深水埗互动街景画布`）的一体化本地全栈工作台。

## 三大联动模块

1. **调研与 PRS 评估（CityCure）**
   - 街景拍照/上传 → AI 自动识别尺度、35 项诊断指标与初始 PRS 评分
   - 修复旧版 `no_ads` / `no_wires` 正负号反转 Bug，支持手动锁定与自动计算
   - 多轮改造迭代 + 改造后 AI 自动重评（Before/After PRS 差值与中文评估）+ 拖拽对比滑块
   - 独立离线 HTML 报告预览与下载、汇总归档 HTML、Excel 友好 CSV 导出
2. **65 项社区修复素材库 & AI 渲染器**
   - 完整保留 8 大类 65 项社区公共空间修复素材与详细设计说明
   - 支持单素材精绘（可一键纯白底抠图直传画布）与多素材组合文生图/图生图改造
3. **互动街景共创画布**
   - 彻底解除 Firebase 登录限制，IndexedDB 本地即时保存
   - 四大工具：原位涂鸦、素材布置（联动 65 项社区库 + 自定义白底抠图 + Wikimedia/AI 搜图）、AI 草图转 3D、红笔 AI 消除 + AI 实景融合渲染与版本对比

## 双引擎 API 配置（Google Gemini + OpenAI）

支持两种方式（可随时混用，例如文本用 Gemini、生图用 OpenAI `gpt-image-1`）：

1. **页面内配置（推荐）**：点击右上角「配置 API Key」弹窗填写 Key、Base URL 与模型名，并点击「测试连通性」。
2. **本地环境变量**：复制 `.env.example` 为 `.env.local` 并填入 `GEMINI_API_KEY` / `OPENAI_API_KEY` / `OPENAI_BASE_URL`。

## 启动方式

```powershell
npm.cmd install
npm.cmd run dev
```

默认访问：`http://localhost:3080`
