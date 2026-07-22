<p align="center">
  <img src="public/favicon.svg" width="80" alt="CanWord Logo" />
</p>

<h1 align="center">CanWord</h1>

<p align="center">一个轻量、离线可用的 CET-4 背单词 Android 应用</p>

---

## 技术栈

| 层级 | 技术 | 说明 |
|:---|:---|:---|
| **框架** | [React 18](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) | 函数组件 + Hooks，严格类型约束 |
| **构建** | [Vite 6](https://vitejs.dev/) | 极速 HMR 开发体验，生产构建 |
| **样式** | [Tailwind CSS 3](https://tailwindcss.com/) | Utility-first CSS，响应式布局 |
| **路由** | [React Router DOM v7](https://reactrouter.com/) | 声明式路由，嵌套 Layout |
| **状态管理** | [Zustand 5](https://zustand.docs.pmnd.rs/) | 轻量级全局状态，localStorage 持久化 |
| **图标** | [Lucide React](https://lucide.dev/) | 现代 SVG 图标库 |
| **跨平台** | [Capacitor 7](https://capacitorjs.com/) | Web 到 Android 原生桥接 |
| **原生 TTS** | Android TextToSpeech API | 系统级语音合成，离线可用 |
| **备用 TTS** | Microsoft Edge TTS | 在线高质量语音（备选方案） |
| **数据存储** | localStorage + JSON | 词库、学习记录本地持久化 |
| **原生功能** | Capacitor App Plugin | 返回键处理、应用生命周期 |

## 架构

```
┌─────────────────────────────────────┐
│            React SPA                │
│  ┌──────────┐  ┌──────────────────┐ │
│  │  Routes   │  │  Zustand Store   │ │
│  │  Dashboard│  │  words / settings│ │
│  │  Learn    │  │  dictionaries    │ │
│  │  WrongBook│  │  stats           │ │
│  │  Settings │  └──────────────────┘ │
│  └──────────┘          │             │
│       │                │             │
│  ┌────┴────────────────┴────────┐   │
│  │      Components              │   │
│  │  Layout / ProgressRing       │   │
│  │  CalendarHeatmap / StatsCards│   │
│  │  SentenceMode / FillBlank    │   │
│  └─────────────────────────────┘   │
│                  │                  │
└──────────────────┼──────────────────┘
                   │ Capacitor Bridge
┌──────────────────┼──────────────────┐
│           Android Native            │
│  MainActivity (TTS / Clipboard)     │
│  SplashScreen / Adaptive Icon       │
└─────────────────────────────────────┘
```

## 功能

- **CET-4 核心词汇** — 内置 807 个词条，含音标、释义、例句
- **两种学习模式** — 句子填空模式 + 完形填空模式
- **智能选词** — 基于艾宾浩斯记忆曲线的复习调度
- **生词本** — 长按收藏错词，集中复习
- **词典管理** — 支持自定义导入/导出 JSON 词库
- **学习统计** — 打卡日历热力图、进度环、连续学习天数
- **原生 TTS** — Android 系统语音合成，离线可用
- **数据导出** — 学习记录 JSON 导出，跨设备迁移

## 快速开始

```bash
# 安装依赖
npm install

# 开发模式（浏览器）
npm run dev

# 构建 + 同步 Android
npm run build && npx cap sync android

# 打包 APK
cd android && ./gradlew assembleDebug
```

> APK 构建需要 JDK 21 和 Android SDK。

## 项目结构

```
├── src/
│   ├── components/     # UI 组件
│   ├── pages/          # 路由页面
│   ├── hooks/          # 自定义 Hooks
│   ├── store/          # Zustand 状态管理
│   ├── types/          # TypeScript 类型
│   └── utils/          # 工具函数
├── public/
│   └── cet4-core.json  # CET-4 核心词库
├── android/            # Android 原生项目
└── scripts/            # 词库处理脚本
```

## License

MIT
