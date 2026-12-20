# 何侑沅的发射中心 · 错题收集器（cuoti-notebook）

一个以 **「像素小岛 + 卫星发射基地」** 为入口的个人作品主页与应用平台：首页无需登录、零外部位图，全部由 **纯字符矩阵 + 调色板** 在 HTML5 Canvas 实时绘制；每完成一个 App 就发射一颗卫星上天，现已在轨运行 **#001 错题号（错题收集器）** 与 **#002 小盒子号（小盒子 AI 学习工作台）**。

> - 安装与部署配置请查看：[安装与部署说明（INSTALL.md）](./INSTALL.md)
> - 错题收集器操作指南请查看：[产品使用说明书（PRODUCT_MANUAL.md）](./PRODUCT_MANUAL.md)

![何侑沅的发射中心首页预览](./docs/screenshots/launch-center-home.png)

---

## 核心特性

### 1. 「何侑沅的发射中心」纯像素首页（`/`）
- **100% 字符矩阵 + 色板像素美术**：岛屿建筑、人物、在轨卫星、桌宠、顶部图标与 Favicon 全部由代码中的字符矩阵和调色板渲染（`image-rendering: pixelated`），不依赖任何 AI 生图或外部位图。
- **自然昼夜与开普勒轨道物理**：按本地时间自动切换白天/黑夜（也可手动切换）；卫星按开普勒近快远慢规律、3D 景深缩放与微倾角自然绕行，悬停平缓减速，窄屏手机全程不裁切。
- **小岛互动建筑**：
  - **我的小屋**：第一人称自我介绍弹窗；
  - **工坊**：查看正在开发或待发射的新作品；
  - **发射记录板**：集中展示全部卫星缩略图、发射日期与在轨天数，点击直达对应任务档案；
  - **发射塔**：点击点火发射一颗临时试验卫星入轨绕行。
- **原创像素小河马桌宠**：支持小岛草地自主巡逻、点击欢呼冒泡、拖拽移动并记忆位置、发射火箭联动欢呼、夜晚或闲置打盹 `Zz`，以及顶部像素图标一键隐藏/唤出。
- **纯像素图标 HUD**：右上角采用紧凑像素图标（登录名徽章、在轨卫星数角标、桌宠开关、昼夜切换），悬停或键盘聚焦显示像素文字提示，完整适配桌面端与手机竖屏。

### 2. 在轨卫星 #001 错题号（`/mistakes`）
- **拍照与智能切题**：上传试卷照片（最大 15MB），优先调用阿里云试卷切题识别题目区域，未配置时自动无缝回退至内置本地切题算法。
- **AI 去手写还原**：可选接入百度智能云文档去手写接口，一键擦除手写答案与批改痕迹，并支持「对比原图 / 查看去手写」切换。
- **自由框选与批量入库**：支持拖拽画框、快速插框、移动与四角缩放、补充题干关键词与备注后批量保存到指定学科。
- **学科管理、高清复盘与多规格组卷**：6 个默认学科 + 自定义排序与安全删除、100%/150%/200% 缩放与灯箱看原图、支持 `A4 试卷`、`B5 错题本`、`热敏机 80mm / 58mm` 排版打印与 PDF 导出。
- **零外部数据库依赖**：基于 Node.js 原生 `node:sqlite`（WAL 模式）与本地磁盘目录保存，多账号严格隔离。

### 3. 在轨卫星 #002 小盒子号（`/xiaobox/index.html`）
- 森林探险风单文件离线学习工作台（像素桌宠 Logo + 同步课堂 / 课文听读 / 错题本 / 双语互动故事乐园）。
- 因单文件体积超过 GitHub 100MB 限制已加入 `.gitignore`，请从 GitHub Release（`0.2.0`）附件下载 `xiaobox-ai-0.2.0.zip`，解压其中的 `index.html` 放入 `public/xiaobox/index.html` 即可挂载到发射中心，也可直接双击离线打开。

---

## 技术栈

- **框架与语言**：Next.js 15（App Router）、React 19、TypeScript、Tailwind CSS 4
- **像素渲染**：HTML5 Canvas 2D + 字符矩阵/调色板引擎 + Fusion Pixel 字体
- **数据存储**：Node.js 原生 `node:sqlite` + 本地文件系统
- **OCR 集成（可选）**：阿里云试卷切题识别（`@alicloud/ocr-api20210707`）、百度智能云文档去手写
- **自动化测试**：Vitest

---

## 快速开始

> 完整的环境依赖、环境变量详解、局域网部署与备份迁移方案，请参见 [安装与部署说明（INSTALL.md）](./INSTALL.md)。

### 1. 环境要求

- **Node.js `>= 22.5.0`**（必需，用于原生 `node:sqlite` 模块）
- **npm**

### 2. 一键安装（推荐）

- **macOS**：`bash scripts/install-mac.sh`
- **Windows**：双击 `scripts\install-win.bat`（或在命令行运行）

### 3. 手动安装与配置

```bash
npm install
# macOS: cp .env.example .env.local
# Windows PowerShell: Copy-Item .env.example .env.local
```

| 环境变量 | 是否必填 | 默认值 | 用途说明 |
| --- | --- | --- | --- |
| `ALIYUN_ACCESS_KEY_ID` | 可选 | 空 | 阿里云文字识别（试卷切题识别）AccessKey ID |
| `ALIYUN_ACCESS_KEY_SECRET` | 可选 | 空 | 阿里云 AccessKey Secret |
| `ALIYUN_OCR_ENDPOINT` | 可选 | `ocr-api.cn-hangzhou.aliyuncs.com` | 阿里云 OCR 服务接入点 |
| `BAIDU_OCR_API_KEY` | 可选 | 空 | 百度智能云 OCR 应用 API Key（AI 去手写） |
| `BAIDU_OCR_SECRET_KEY` | 可选 | 空 | 百度智能云 OCR 应用 Secret Key |
| `BAIDU_OCR_HANDWRITING_VERSION` | 可选 | `v1` | 百度去手写版本：`v1` 或 `v2` |
| `CUOTI_DB_PATH` | 可选 | `./data/cuoti.db` | 自定义本地 SQLite 数据库文件路径 |
| `CUOTI_UPLOAD_DIR` | 可选 | `./data/uploads` | 自定义裁剪图片本地存储根目录 |

### 4. 启动本地服务

- **macOS 一键启停**：`bash scripts/start-mac.sh start|stop|restart|status`（支持 `--dev` 调试模式、`--lan` 局域网展示 IP、`-p 3000` 指定端口、`--fg` 前台运行）
- **Windows 一键启动**：双击 `scripts\start-win.bat`（支持 `--dev`、`--lan`、`-p 3000`）

或手动执行 npm 命令：

```bash
npm run dev      # 开发模式
npm run build    # 生产构建
npm run start    # 启动生产服务
```

---

## 常用脚本

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动本地开发服务器 |
| `npm run build` | 构建生产版本 |
| `npm run start` | 启动生产服务器 |
| `npm run typecheck` | 运行 TypeScript 类型检查（`tsc --noEmit`） |
| `npm test` | 运行 Vitest 单元测试 |

---

## 如何发射一颗新卫星

1. 在 `src/lib/launch-center/sprites/satellites.ts` 的 `SAT_SPRITES` 中添加新卫星的字符矩阵（可用 `palettes.ts` 的 `SAT_PALETTE` 自由配色）；
2. 在 `src/lib/launch-center/config.ts` 的 `LAUNCH_CENTER.apps` 数组中追加一条配置并指定 `stage: "orbit"`；
3. 运行 `npm test` 自动校验字符矩阵维度、色板键名与全屏/手机轨道安全边界。

---

## 目录结构

```text
cuoti_notebook/
├── .env.example                 # 环境变量配置模板
├── INSTALL.md                   # 安装与部署说明（macOS / Windows）
├── PRODUCT_MANUAL.md            # 错题收集器产品使用说明书
├── docs/                        # 预览截图等文档资源
│   └── screenshots/
│       └── launch-center-home.png
├── package.json
├── public/
│   └── launch-center/           # 发射中心静态资源（零位图）
│       ├── favicon.svg          # 字符矩阵导出的像素图标
│       └── fonts/               # Fusion Pixel 中文像素字体
├── scripts/                     # 一键安装与启停脚本
│   ├── install-mac.sh
│   ├── install-win.bat
│   ├── start-mac.sh
│   └── start-win.bat
├── data/                        # 本地运行数据目录（自动生成，已忽略）
│   ├── cuoti.db                 # SQLite 数据库
│   └── uploads/                 # 按用户 ID 隔离存储的错题图片
└── src/
    ├── app/                     # Next.js App Router 路由与 API
    │   ├── page.tsx             # 首页：何侑沅的发射中心（/）
    │   ├── layout.tsx           # 根布局与像素 Favicon
    │   ├── (auth)/              # 登录（/login）与注册（/register）
    │   ├── (app)/               # 错题本（/mistakes）、拍错题（/capture）、管学科（/subjects）、组卷（/paper）
    │   └── api/                 # auth、mistakes、subjects、ocr、images 接口
    ├── components/              # 按业务域划分的 UI 组件包
    │   ├── launch-center/       # 发射中心像素 UI 包（首页、弹窗、像素桌宠、Canvas 精灵渲染器、index.ts）
    │   └── cuoti/               # 错题本 UI 包（外壳、登录表单、切题工作台、看板、复盘详情、组卷器、学科管理、index.ts）
    └── lib/                     # 按领域划分的核心逻辑与引擎包
        ├── launch-center/       # 发射中心领域包（index.ts）
        │   ├── config.ts        # 作品清单与在轨日期工具
        │   ├── engine.ts        # HTML5 Canvas 场景与开普勒轨道物理引擎
        │   ├── pet-behavior.ts  # 桌宠边界、坐标持久化、巡逻路径与台词纯逻辑
        │   └── sprites/         # 纯字符矩阵 + 调色板像素美术包（palettes / island / satellites / pet / icons / renderer）
        ├── cuoti/               # 错题本核心服务包（db / auth / mistakes / subjects / storage / index.ts）
        ├── ocr/                 # 切题与去手写算法包（aliyun-ocr / baidu-ocr / local-segment / crop-utils / index.ts）
        └── __tests__/           # 与领域一一对应的 Vitest 单元测试包（launch-center / cuoti / ocr）
```
