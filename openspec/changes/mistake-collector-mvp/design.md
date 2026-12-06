# Design

## Context

本项目是一个从零构建的错题收集器 MVP（详见 `proposal.md` 与 `specs/`）。需要同时满足：
- **跨端使用**：手机端直接调用相机拍照/相册选图，桌面端点击或拖拽上传试卷图片；
- **人机协同切题**：优先通过 OCR 自动框选整页试卷中的各道题目，随后在交互式工作台完成“手动微调、选错题、加错题、减错题”；
- **本地单机持久化与多账号隔离**：基于本地 SQLite 存储结构化数据，并支持账号注册/登录与严格的 `user_id` 数据和图片访问隔离。

当前运行环境已安装 Node.js `v26.14.0`，具备原生内置的 `node:sqlite` 与 `node:crypto` 模块。

## Goals / Non-Goals

**Goals:**
- 使用单一全栈框架交付前后端与持久化层，降低本地部署、开发与调试复杂度；
- 保证零 C++ 原生编译依赖风险（优先使用 Node.js 26 内置 `node:sqlite` 与 `node:crypto`），克隆后可快速启动；
- 确保即使用户尚未申请或配置外部 OCR API Key，拍错题、手动框选切题、选/加/减错题、学科管理与看错题全流程依然完整可用；
- 实现严格的服务端会话校验与文件级访问鉴权，杜绝越权查看他人错题与图片。

**Non-Goals:**
- 第一版暂不做 AI 自动解析解题步骤、自动批改或相似题推荐；
- 第一版暂不接入第三方对象存储（OSS/S3）或云端数据库；
- 第一版暂不做 PDF 导出、错题组卷打印或班级/老师端协同分享。

## Decisions

### 1. 应用架构：Next.js（App Router）+ TypeScript + Tailwind CSS 全栈单体
- **选择理由**：一套代码同时承载响应式 Web UI（手机端底部导航/触摸优化、桌面端多列布局）与服务端 Route Handlers API，天然支持同源 Cookie 会话与本地文件系统读写，无需维护独立后端网关和 CORS 配置。
- **替代方案**：React SPA + 独立 Express/Fastify 后端。因需要维护两套工程、双端口代理与部署脚本，在本地 SQLite MVP 场景下收益低于 Next.js 全栈单体。

### 2. 本地数据库：`node:sqlite`（`DatabaseSync`）+ WAL 模式
- **选择理由**：当前环境为 Node.js `v26.14.0`，内置 `node:sqlite` 模块开箱即用，避免 `better-sqlite3` 在不同 macOS/Node 版本下的原生 C++ 编译失败问题；开启 `PRAGMA journal_mode = WAL;` 与 `PRAGMA foreign_keys = ON;` 保证并发读写安全与外键约束。
- **数据模型设计**（存储路径：`data/cuoti.db`）：
  - `users`：`id TEXT PRIMARY KEY`, `username TEXT UNIQUE NOT NULL`, `password_hash TEXT NOT NULL`, `password_salt TEXT NOT NULL`, `created_at INTEGER NOT NULL`
  - `sessions`：`id TEXT PRIMARY KEY`, `user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE`, `token_hash TEXT UNIQUE NOT NULL`, `expires_at INTEGER NOT NULL`, `created_at INTEGER NOT NULL`
  - `subjects`：`id TEXT PRIMARY KEY`, `user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE`, `name TEXT NOT NULL`, `is_default INTEGER NOT NULL DEFAULT 0`, `sort_order INTEGER NOT NULL DEFAULT 0`, `created_at INTEGER NOT NULL`；唯一索引 `(user_id, name)`
  - `mistakes`：`id TEXT PRIMARY KEY`, `user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE`, `subject_id TEXT NOT NULL REFERENCES subjects(id)`, `image_path TEXT NOT NULL`, `ocr_text TEXT NOT NULL DEFAULT ''`, `note TEXT NOT NULL DEFAULT ''`, `source_type TEXT NOT NULL DEFAULT 'crop'`, `created_at INTEGER NOT NULL`, `updated_at INTEGER NOT NULL`；复合索引 `(user_id, subject_id, created_at DESC)`
- **替代方案**：Prisma + SQLite 或 `better-sqlite3`。ORM 在此 4 表规模下会引入额外代码生成步骤；原生 `node:sqlite` 配合轻量封装层更透明可控。

### 3. 认证与多账号隔离：`crypto.scryptSync` + `HttpOnly` 会话 Cookie
- **选择理由**：
  - 注册/登录密码使用每用户独立随机盐 + `crypto.scryptSync` 哈希存储，校验使用 `crypto.timingSafeEqual` 防止时序攻击；
  - 服务端生成高熵随机 Token，仅将 SHA-256 摘要存入 `sessions` 表，原文通过 `HttpOnly; SameSite=Lax; Path=/` Cookie 下发（支持 7 天滚动过期）；
  - 服务端封装 `requireUser()` 鉴权辅助函数，所有受保护 API、页面 Server Component 与图片接口均以 `session.userId` 作为查询/更新/删除的强制过滤条件（`WHERE id = ? AND user_id = ?`），绝不信任前端传入的 `userId`。
- **替代方案**：无状态 JWT。JWT 在主动登出或会话失效场景需要额外黑名单，服务端会话表在本地 SQLite 下开销极低且支持即时吊销。

### 4. 默认学科初始化与删除迁移机制
- **选择理由**：
  - 用户注册事务中同步写入 6 个初始学科：`未分类`（`is_default = 1`, `sort_order = 0`）以及 `数学`、`语文`、`英语`、`物理`、`化学`（`is_default = 0`, `sort_order = 1..5`）；
  - `未分类` 受系统保护，禁止删除或重命名；
  - 删除其他自定义学科时，在 SQLite `BEGIN IMMEDIATE ... COMMIT` 事务内先执行 `UPDATE mistakes SET subject_id = <未分类ID>, updated_at = ? WHERE subject_id = ? AND user_id = ?`，再删除目标学科，保证错题永不变成悬空记录。

### 5. 切题方案：服务端可插拔 OCR 自动框选 + 降级手动框选 + 前端 Canvas 所见即所得裁剪
- **选择理由**：
  - **自动框选（`POST /api/ocr/segment`）**：定义统一的 `OcrProvider` 接口，接收前端压缩后的整页图片，返回标准化的题目框数组 `{ id, x, y, width, height, text?, confidence? }`（坐标使用 `[0, 1]` 归一化比例，屏蔽不同屏幕缩放和图片分辨率差异）。默认适配器支持通过环境变量（如 `OCR_API_BASE_URL`、`OCR_API_KEY`、`OCR_MODEL`）调用兼容 OpenAI Vision/多模态 OCR 的接口输出 JSON 题目边界框。
  - **优雅降级**：若未配置 OCR 环境变量、网络超时或响应解析失败，接口返回 `{ mode: 'fallback-manual', boxes: [], message: '...' }`（HTTP 200 非阻断提示），前端工作台无缝进入手动框选模式，用户可直接绘制、调整框选。
  - **前端 Canvas 裁剪**：用户在切题工作台完成「选错题（勾选）/ 加错题（新增框）/ 减错题（移除框）/ 拖拽微调」后，前端使用 HTML5 Canvas 按最终确认的归一化坐标直接从已修正方向（EXIF orientation）的原图裁出各道题目的高清晰度 JPEG（同时限制最长边不超过 1800px 以平衡清晰度与磁盘占用），与对应 `ocrText`、`subjectId`、`note` 一起通过 `multipart/form-data` 提交至 `POST /api/mistakes/batch`。
- **替代方案**：上传整张大图到服务端再用 `sharp` 裁剪。引入 `sharp` 需要平台原生二进制包，且前端已有 Canvas 可实现零延迟预览与所见即所得裁剪，同时减少服务端 CPU 与大文件传输压力。

### 6. 本地图片安全存储与鉴权访问
- **选择理由**：
  - 裁剪后的单题图片不放在 `public/` 下（`public/` 会导致任何人知道文件名即可免登录直连读取），而是保存在项目根目录受保护的 `data/uploads/<userId>/<mistakeId>.jpg`；
  - 统一通过 `GET /api/images/[mistakeId]` 输出图片流：先校验当前登录会话，再查询 `mistakes` 确认 `user_id === session.userId`，并校验物理路径在 `data/uploads/<userId>/` 目录内防止路径穿越，然后返回 `image/jpeg` 与私有缓存头（`Cache-Control: private, max-age=3600`）。

### 7. 核心页面与 API 路由规划
- **页面路由**：
  - `/login`、`/register`：登录与注册页
  - `/`（默认跳转到 `/mistakes` 或登录后直接展示错题本）：错题管理主列表（学科标签筛选、搜索、排序、手动加错题入口）
  - `/capture`：拍错题与切题工作台（拍照/上传、OCR 自动框选、微调、选/加/减错题、选学科批量入库）
  - `/mistakes/[id]`：看错题详情页（高清大图缩放、OCR 文本、错因备注、编辑、删除、上一题/下一题切换）
  - `/subjects`：管学科页面（新增、重命名、排序、删除与错题数量统计）
- **API 路由**：
  - `POST /api/auth/register`、`POST /api/auth/login`、`POST /api/auth/logout`、`GET /api/auth/me`
  - `GET /api/subjects`、`POST /api/subjects`、`PATCH /api/subjects/[id]`、`PUT /api/subjects/reorder`、`DELETE /api/subjects/[id]`
  - `POST /api/ocr/segment`
  - `GET /api/mistakes`、`POST /api/mistakes`、`POST /api/mistakes/batch`、`GET /api/mistakes/[id]`、`PATCH /api/mistakes/[id]`、`DELETE /api/mistakes/[id]`
  - `GET /api/images/[id]`

## Risks / Trade-offs

- **[`node:sqlite` 实验性警告或未来 Node 版本差异]** → Node.js 26 已内置支持 `node:sqlite`，我们将所有数据库操作收敛在单一 `src/lib/db.ts` 数据访问层中，不向业务代码泄露 SQLite 驱动细节，并在 `package.json` `engines` 中声明最低 Node 版本。
- **[不同多模态 OCR 模型返回坐标精度波动]** → 统一要求归一化 `[0, 1]` 坐标并在服务端做严格边界校验与异常框过滤；所有框均可在工作台手动拖拽/缩放微调，且支持一键加框、减框和降级手动框选兜底。
- **[移动端竖拍照片 EXIF 旋转导致裁剪错位]** → 在前端加载上传图片时统一使用 `createImageBitmap(file, { imageOrientation: 'from-image' })`（及兼容回退）先归一化绘制到源 Canvas，再进行展示、OCR 请求与裁剪，确保所见坐标与实际裁出图像方向完全一致。
- **[删除错题或删除账号时的孤立图片文件]** → 删除错题 API 在删除数据库记录后同步执行 `fs.unlink` 清理对应图片文件（忽略已不存在的 `ENOENT`），确保磁盘空间不泄漏。
