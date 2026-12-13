# MetaCoach · AI 代谢私教

> **前台是极简的 AI 饮食/体重管家，后台是硬核的确定性动态 TDEE 算法引擎。**

解决传统热量记录软件“记账太累（称重、搜菜、算克数）、3 天就卸载”的痛点，将 **多模态 AI 低门槛记录**、**纯数学动态 TDEE 引擎** 与 **MacroFactor 式 Adherence-Neutral（不惩罚机制）** 融为一体。

---

## 核心特性

### 1. 极低门槛的 AI 饮食拆解（AI 只做它擅长的事）
- **自然语言 / 语音输入**：直接说 *“中午吃了一碗牛肉面加个卤蛋，面剩了一半”*，自动识别菜品、数量与中文剩余修饰词（如 `面剩了一半` 自动扣减主食碳水而非粗暴全砍），拆解热量与蛋白质 / 碳水 / 脂肪。
- **餐盘拍照 & 外卖截图**：支持上传餐盘照片或外卖订单截图，预览后支持一键微调并入账。
- **双模式运行**：
  - 开箱即用：内置中文语义与份量修饰词营养引擎，**无需 API Key 即可完整体验**。
  - 云端增强：配置 `.env` 中的 `OPENAI_API_KEY`（兼容 OpenAI / Gemini / DeepSeek / 通义千问等），自动切换为多模态视觉大模型直读图片与复杂描述。

### 2. 确定性动态 TDEE 算法引擎（切忌让大模型瞎算）
后台 [`backend/src/engine/tdeeEngine.ts`](./backend/src/engine/tdeeEngine.ts) 采用纯确定性数学模型，并附带完整单元测试：
- **EWMA 趋势体重（支持断签平滑）**：
  $$T_t = \alpha_{\text{gap}} \cdot W_t + (1 - \alpha_{\text{gap}}) \cdot T_{t-1}, \quad \alpha_{\text{gap}} = 1 - (1 - \alpha)^{\Delta d}$$
  自动过滤日常水分、盐分、糖原带来的 ±0.5~1.5 kg 体重噪声。
- **14 日滚动能量守恒反推真实 TDEE**：
  $$\text{RawTDEE}_t = \bar{I}_{[t-14, t]} - \frac{(T_t - T_{t-14}) \times 7700}{14}$$
  结合 Mifflin-St Jeor 初始先验与数据置信度平滑融合，并对单日漂移做防抖钳位（±25 kcal/day）。
- **每周 Check-in Day 自动预算校准**：
  在用户设定的固定校准日（如每周日），透明展示公式推导过程、7 日趋势变化与算法置信度，一键更新下周每日热量与三大营养素预算。

### 3. Adherence-Neutral（不惩罚情绪机制）
- 聚餐吃火锅超标了？界面**绝不标红、不弹警告、不道德绑架**。
- 使用温和的暖沙色卡片，平静算出数学真相（例如 *“今日盈余 +680 kcal，按能量守恒理论上仅相当于 +0.09 kg 组织波动，平摊到 30 天里每天仅 +23 kcal，对长期趋势几乎无影响”*），并提供“顺其自然（推荐）”或“未来 3 天温和微调（封顶 -150 kcal/天，防止节食-暴食循环）”两种无焦虑方案。

---

## 技术栈与项目结构

```text
meta-coach/
├── backend/                 # Express + TypeScript + Node 24 原生 SQLite (node:sqlite)
│   └── src/
│       ├── engine/          # 核心确定性 TDEE 算法引擎 + 单元测试
│       ├── ai/              # 多模态 LLM / 本地中文语义饮食拆解器
│       ├── db/              # SQLite 持久化 + 28 天拟真代谢演示数据
│       └── routes/          # REST API
└── frontend/                # React 19 + Vite + TypeScript + Tailwind CSS v4 + Recharts
    └── src/
        └── components/      # QuickLogBar, AdherenceBanner, MetabolicCharts, CheckInModal...
```

---

## 快速启动

环境要求：**Node.js >= 22.5**（推荐 Node 24+，原生支持 `node:sqlite`，零 C++ 编译依赖）。

```bash
# 1. 安装前后端依赖
npm run install:all

# 2. (可选) 复制环境变量，如需接入多模态 LLM 可填入 OPENAI_API_KEY
cp .env.example backend/.env

# 3. 运行确定性 TDEE 算法单元测试
npm test

# 4. 启动后端 (3002) 与前端 (5179)
npm run dev:backend
npm run dev:frontend
```

启动后访问：`http://localhost:5179`

---

## 端口说明

- 前端开发服务：`http://localhost:5179`
- 后端 API 服务：`http://localhost:3002/api`
