# FocusPlan (聚焦计划)

**FocusPlan** 是一款帮助用户制定和执行计划的移动端应用。它结合了任务管理、日历视图和进度追踪，帮助你保持专注，高效达成目标。

## ✨ 功能特性

- **计划管理**：支持一次性、每日、每周、每月等多种重复模式。
- **智能日历**：自动生成每日任务清单，支持月视图概览。
- **任务追踪**：直观的进度统计，便捷的手势操作（侧滑完成）。
- **本地优先**：使用 SQLite 本地存储，数据安全且离线可用。

## ️ 技术栈

- **框架**: [React Native](https://reactnative.dev/) / [Expo](https://expo.dev/)
- **语言**: TypeScript
- **存储**: expo-sqlite
- **UI**: @rneui/themed (React Native Elements)
- **导航**: React Navigation

## � 快速开始

### 1. 环境准备

确保你的开发环境已安装：
- [Node.js](https://nodejs.org/) (推荐 LTS 版本)
- [Git](https://git-scm.com/)
- [Expo Go](https://expo.dev/client) (在手机上安装) 或 Android/iOS 模拟器

### 2. 获取代码

如果你是单独下载的此项目，请跳过此步。如果是克隆的整个仓库：

```bash
cd FocusPlan
```

### 3. 安装依赖

```bash
npm install
```

### 4. 运行项目

启动开发服务器：

```bash
npm start
# 或者
npx expo start
```

- **真机调试**：使用 Expo Go App 扫描终端显示的二维码。
- **模拟器调试**：按 `a` 启动 Android 模拟器，或按 `i` 启动 iOS 模拟器（需 macOS）。

### 5. 构建 (可选)

本项目配置了 EAS Build。

- **构建 Android APK**:
  ```bash
  npm run build:android:apk
  ```

- **构建 iOS (需开发者账号)**:
  ```bash
  npm run build:ios:internal
  ```

## 📂 目录结构

```
FocusPlan/
├── assets/            # 静态资源（图标、图片）
├── src/
│   ├── components/    # 通用 UI 组件
│   ├── constants/     # 常量配置（主题、颜色）
│   ├── models/        # TypeScript 类型定义
│   ├── navigation/    # 路由导航配置
│   ├── screens/       # 页面文件
│   ├── services/      # 业务逻辑服务（数据库、任务生成）
│   └── utils/         # 工具函数
├── App.tsx            # 应用入口
└── app.json           # Expo 配置
```

## 📄 许可证

MIT License
