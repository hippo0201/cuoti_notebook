# 错题收集器（cuoti-notebook）

一款支持本地部署、数据完全私有的个人错题本与智能组卷 Web 应用。支持拍照/传图智能切题、AI 去手写还原、自由框选微调、按学科归档检索、高清复盘看题以及多规格组卷打印与 PDF 导出。

> - 安装与部署配置请查看：[安装与部署说明（INSTALL.md）](./INSTALL.md)
> - 功能与操作指南请查看：[产品使用说明书（PRODUCT_MANUAL.md）](./PRODUCT_MANUAL.md)

---

## 核心功能

- **拍照与智能切题**：上传试卷照片（支持 JPG、PNG、WebP、GIF、BMP、AVIF、HEIC，最大 15MB），优先调用阿里云试卷切题识别题目区域，未配置时自动无缝回退至内置本地切题算法。
- **AI 去手写还原**：可选接入百度智能云文档去手写接口，一键擦除手写答案与批改痕迹，并支持「对比原图 / 查看去手写」随时切换。
- **自由框选与批量入库**：支持拖拽画框（加错题）、快速插框、移动与四角缩放、一键选/减错题，补充题干关键词与备注后批量保存至指定学科。
- **学科管理与错题检索**：注册自动初始化 6 个默认学科（含默认保护的「未分类」），支持自定义新增、重命名、排序与安全删除（下属错题自动迁入「未分类」），支持按学科筛选、关键词搜索与时间排序。
- **高清复盘看题**：错题详情页支持 100% / 150% / 200% 缩放、全屏灯箱看原图、「上一题 / 下一题」连续翻阅以及编辑题干与错因分析。
- **多规格组卷打印 / 导出 PDF**：支持从错题本批量选题或详情页单题打印，适配 `A4 试卷`、`B5 错题本`、`热敏机 80mm`、`热敏机 58mm`，支持单/双栏排版、自定义题目间距与标题。
- **零外部数据库依赖**：基于 Node.js 原生内置 `node:sqlite` 与本地磁盘目录保存数据，多账号严格隔离，开箱即用。

---

## 技术栈

- **前端框架**：Next.js 15、React 19、Tailwind CSS 4、Lucide Icons
- **开发语言**：TypeScript
- **数据存储**：Node.js 原生 `node:sqlite`（WAL 模式）+ 本地文件系统
- **OCR 集成（可选）**：阿里云试卷切题识别（`@alicloud/ocr-api20210707`）、百度智能云文档去手写
- **测试工具**：Vitest

---

## 快速开始

> 完整的环境依赖、环境变量详解、局域网部署与备份迁移方案，请参见 [安装与部署说明（INSTALL.md）](./INSTALL.md)。

### 1. 环境要求

- **Node.js `>= 22.5.0`**（必需，用于原生 `node:sqlite` 模块）
- **npm**

### 2. 一键安装（推荐）

- **macOS**：`bash scripts/install-mac.sh`
- **Windows**：双击 `scripts\install-win.bat`（或在命令行运行 `scripts\install-win.bat`）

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

> 修改 `.env.local` 后请重启服务使其生效。

### 4. 启动本地服务

- **macOS 一键启停**：`bash scripts/start-mac.sh start|stop|restart|status`（支持 `--dev` 开发模式、`--lan` 局域网访问、`-p 3000` 指定端口、`--fg` 前台运行）
- **Windows 一键启动**：双击 `scripts\start-win.bat`（支持 `--dev`、`--lan`、`-p 3000`）

或手动执行 npm 命令：

```bash
# 开发模式（访问 http://localhost:3000）
npm run dev

# 或生产构建并启动
npm run build
npm run start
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

## 目录结构

```text
cuoti_notebook/
├── .env.example           # 环境变量配置模板
├── INSTALL.md             # 安装与部署说明（含 macOS / Windows 区分指南）
├── PRODUCT_MANUAL.md      # 产品使用说明书（功能介绍与操作指南）
├── package.json
├── scripts/               # 一键安装与启动脚本
│   ├── install-mac.sh     # macOS 安装脚本
│   ├── install-win.bat    # Windows 安装脚本（双击或命令行运行）
│   ├── start-mac.sh       # macOS 本地服务启动脚本
│   └── start-win.bat      # Windows 本地服务启动脚本（双击或命令行运行）
├── data/                  # 本地运行数据目录（自动生成）
│   ├── cuoti.db           # SQLite 数据库
│   └── uploads/           # 按用户 ID 隔离存储的错题图片
└── src/
    ├── app/               # Next.js App Router 页面与 API 路由
    │   ├── (auth)/        # 登录（/login）与注册（/register）
    │   ├── (app)/         # 错题本（/mistakes）、拍错题（/capture）、管学科（/subjects）、组卷（/paper）
    │   └── api/           # auth、mistakes、subjects、ocr、images 接口
    ├── components/        # 页面交互组件（切题工作台、错题看板、详情复盘、组卷器等）
    └── lib/               # 数据库、认证、本地存储、本地/云端切题与测试
```
