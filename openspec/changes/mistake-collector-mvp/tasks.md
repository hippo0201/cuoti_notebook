# Tasks

## 1. 项目脚手架与本地 SQLite 数据层

- [x] 1.1 初始化 Next.js（App Router + TypeScript + Tailwind CSS）项目结构与 `.gitignore`（忽略 `data/`、`node_modules/`、`.next/` 及 `.env.local`），并确认 `npm run build` 或 `npx tsc --noEmit` 可正常执行。
- [x] 1.2 实现 `src/lib/db.ts` 数据访问层：基于 `node:sqlite` (`DatabaseSync`) 初始化 `data/cuoti.db`，启用 WAL 模式与外键约束，建表 `users`、`sessions`、`subjects`、`mistakes` 及必要索引，并编写单元测试验证表结构创建、外键约束和索引存在性。
- [x] 1.3 提供 `.env.example`（包含可选的 `OCR_API_BASE_URL`、`OCR_API_KEY`、`OCR_MODEL` 说明）及本地存储工具 `src/lib/storage.ts`（管理 `data/uploads/<userId>/` 目录创建、写入与路径穿越防护），并编写路径安全校验单元测试。

## 2. 用户账号体系与多账号隔离

- [x] 2.1 实现密码哈希与校验模块（`crypto.scryptSync` + 随机盐 + `crypto.timingSafeEqual`）及服务端会话管理模块（SHA-256 Token 摘要存库、`HttpOnly; SameSite=Lax` Cookie 读写、`requireUser()` 鉴权辅助），并编写单元测试验证密码校验、会话过期与失效逻辑。
- [x] 2.2 实现注册、登录、登出与当前用户查询 API（`POST /api/auth/register`、`POST /api/auth/login`、`POST /api/auth/logout`、`GET /api/auth/me`），在注册事务中同步初始化默认学科，并编写接口测试验证重复用户名拦截（`409`）、错误密码提示（`401`）及登出失效。
- [x] 2.3 实现 `/login`、`/register` 页面及全局路由/API 未登录拦截逻辑，确保未登录访问受保护页面自动重定向至 `/login`，受保护 API 返回 `401 Unauthorized`，并在本地浏览器实测登录注册跳转流程通过。

## 3. 学科管理功能

- [x] 3.1 实现学科服务与 API（`GET /api/subjects`、`POST /api/subjects`、`PATCH /api/subjects/[id]`、`PUT /api/subjects/reorder`、`DELETE /api/subjects/[id]`），校验 `user_id` 归属、防重复命名、保护 `未分类` 不可重命名/删除，并在删除自定义学科时原子事务迁移错题至 `未分类`；编写自动化测试覆盖以上边界与跨用户隔离。
- [x] 3.2 构建 `/subjects` 学科管理页面与共享导航栏（桌面侧边/顶部导航 + 移动端底部导航）：支持查看学科列表与各学科错题计数、新增学科、重命名、上移/下移排序及带二次确认的删除提示，在页面实测交互与刷新持久化一致。

## 4. 拍错题、OCR 自动切题与交互式切题工作台

- [x] 4.1 实现服务端可插拔 OCR 切题适配层与 `POST /api/ocr/segment` 接口：支持调用兼容 OpenAI Vision/OCR 接口返回归一化 `[0, 1]` 题目边界框与可选识别文本；未配置环境变量、超时或异常时返回 `mode: 'fallback-manual'` 非阻塞降级响应，并编写模拟响应与降级分支单元测试。
- [x] 4.2 实现前端图片加载与方向归一化工具（`createImageBitmap(..., { imageOrientation: 'from-image' })` 及兼容性回退）与 Canvas 裁剪导出工具，编写单元测试/页面校验确认归一化坐标与裁出矩形像素范围不越界。
- [x] 4.3 实现 `/capture` 拍错题与切题工作台页面：支持移动端相机拍照/相册选图及桌面端点击/拖拽上传，在图片画布上渲染可拖拽移动与边角缩放微调的题目框；支持**选错题**（勾选/取消/全选）、**加错题**（在原图上拖拽新建漏框题目）、**减错题**（移除误框题目），以及选择目标学科并调用批量保存接口入库。
- [x] 4.4 实现批量错题保存与鉴权图片读取接口（`POST /api/mistakes/batch`、`GET /api/images/[id]`）：校验归属学科存在且属于当前用户，按 `data/uploads/<userId>/<mistakeId>.jpg` 落盘，且图片接口严格校验会话与资源归属（他人访问返回 `403`/`404`）；编写跨用户图片隔离与批量入库集成测试。

## 5. 错题管理与高清看错题

- [x] 5.1 实现错题管理 API（`GET /api/mistakes`、`POST /api/mistakes`、`GET /api/mistakes/[id]`、`PATCH /api/mistakes/[id]`、`DELETE /api/mistakes/[id]`）：支持按学科筛选、关键词搜索（匹配 `ocr_text` 与 `note`）、时间排序、单题手动新增、编辑信息与删除记录同步清理本地图片文件；编写接口测试验证筛选、编辑与图片文件删除逻辑。
- [x] 5.2 实现 `/`（或 `/mistakes`）错题管理主页面：展示响应式的错题卡片/列表、学科标签筛选栏、搜索与排序控件、空状态引导及“手动加错题”弹窗（单题图片上传 + 选学科 + 备注），验证移动端与桌面端布局适配良好。
- [x] 5.3 实现 `/mistakes/[id]` 看错题详情页：支持高清错题图放大/还原查看、查看与编辑归属学科/OCR 识别文本/错因备注、确认删除错题，以及基于当前筛选条件的“上一题 / 下一题”快速切换（首尾题禁用对应按钮），并验证切换与编辑持久化。

## 6. 全链路集成验收

- [x] 6.1 运行完整类型检查、生产构建与测试套件（`npx tsc --noEmit`、`npm run build` 及全量测试），确保全部通过且无控制台严重报错。
- [x] 6.2 在本地启动应用完成跨账号端到端验证：使用账号 A 注册登录后完成「拍错题/上传 → OCR 或降级手动切题 → 选/加/减错题 → 归属学科入库 → 错题筛选与看错题缩放切换 → 删除自定义学科迁移至未分类 → 退出登录」，随后用账号 B 登录确认无法看到或直接请求账号 A 的任何错题数据与图片 URL。
