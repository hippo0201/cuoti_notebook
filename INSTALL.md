# 错题收集器（cuoti-notebook）安装与部署说明

> 版本：v0.1.0  
> 功能使用操作指南请见：[产品使用说明书（PRODUCT_MANUAL.md）](./PRODUCT_MANUAL.md)

---

## 1. 环境要求

| 组件 | 要求 | 说明 |
| --- | --- | --- |
| **Node.js** | `>= 22.5.0`（必需） | 应用依赖 Node.js 原生内置模块 `node:sqlite`，低于此版本无法正常运行 |
| **npm** | 随 Node.js 附带 | 用于安装依赖与执行构建、启动脚本 |
| **浏览器** | 现代浏览器 | 推荐使用 Chrome、Edge、Safari 或 Firefox 最新版本（桌面端与移动端均已适配） |

> macOS 与 Windows 的依赖工具安装、环境变量复制命令、脚本运行方式与局域网配置存在差异，请按对应系统章节操作。

---

## 2. macOS 安装指南

### 2.1 一键安装脚本（推荐）

在项目根目录（`cuoti_notebook`）打开「终端（Terminal）」，运行 macOS 安装脚本：

```bash
bash scripts/install-mac.sh
# 或先赋予执行权限后直接运行：
./scripts/install-mac.sh
```

脚本会自动完成以下操作：
1. 检查 `node` 版本是否满足 `>= 22.5.0`（不满足时给出安装指引）。
2. 执行 `npm install` 安装依赖。
3. 若尚无 `.env.local`，自动从 `.env.example` 复制生成。
4. 创建本地图片存储目录 `data/uploads`。
5. 执行 `npm run build` 完成生产构建（如需跳过构建仅做开发初始化，可加参数：`bash scripts/install-mac.sh --skip-build`）。

### 2.2 macOS 手动安装步骤

1. **安装 Node.js >= 22.5.0**
   - 方式 A（Homebrew）：
     ```bash
     brew install node@22
     ```
   - 方式 B（nvm）：
     ```bash
     nvm install 22 && nvm use 22
     ```
   - 方式 C（官网安装包）：前往 [Node.js 官网](https://nodejs.org/) 下载 macOS `.pkg` 安装包并安装。
   - 验证版本：
     ```bash
     node -v
     ```
2. **安装依赖并初始化配置**
   ```bash
   npm install
   cp .env.example .env.local
   ```
3. **启动与管理服务**
   - **一键启停脚本**（默认后台运行，若尚未构建会自动先执行 `npm run build`）：
     ```bash
     # 后台启动（默认生产模式 http://localhost:3000，等价于不带 start 参数）
     bash scripts/start-mac.sh start

     # 停止 / 重启 / 查看运行状态
     bash scripts/start-mac.sh stop
     bash scripts/start-mac.sh restart
     bash scripts/start-mac.sh status

     # 开发模式启动、局域网访问或指定端口（加 --fg 可改为前台运行）
     bash scripts/start-mac.sh start --dev --lan -p 3000
     ```
   - **手动命令启动**：
     ```bash
     # 开发模式（访问 http://localhost:3000）
     npm run dev

     # 或生产模式
     npm run build
     npm run start
     ```
4. **macOS 局域网手机访问**
   - 启动监听所有网卡：
     ```bash
     npx next start -H 0.0.0.0 -p 3000
     ```
   - 查看本机局域网 IP：
     ```bash
     ipconfig getifaddr en0
     ```
   - 若首次弹窗提示“是否允许 Node 接收传入网络连接”，请点击「允许」。

---

## 3. Windows 安装指南

### 3.1 一键安装脚本（推荐）

- **方式 A（最简单，双击运行）**：在文件资源管理器中进入 `scripts` 文件夹，直接双击 **`install-win.bat`**。
- **方式 B（命令行运行）**：在项目根目录打开命令提示符（CMD）或终端运行：
  ```bat
  scripts\install-win.bat
  ```
  如果仅做开发环境准备、跳过生产构建，可加 `--skip-build` 参数：
  ```bat
  scripts\install-win.bat --skip-build
  ```

脚本会自动完成：`node >= 22.5.0` 检查 → `npm install` → 自动复制 `.env.example` 为 `.env.local` → 创建 `data\uploads` 目录 → 执行 `npm run build`。

### 3.2 Windows 手动安装步骤

1. **安装 Node.js >= 22.5.0**
   - 方式 A（winget，Windows 10/11 内置）：
     ```powershell
     winget install OpenJS.NodeJS.LTS
     ```
   - 方式 B（官网安装包）：前往 [Node.js 官网](https://nodejs.org/) 下载 Windows `.msi`（x64 / ARM64）安装程序并运行。
   - **重要**：安装完成后**务必关闭并重新打开** PowerShell 或命令提示符（CMD），再执行版本检查：
     ```powershell
     node -v
     ```
2. **安装依赖并初始化配置**
   - 在 **PowerShell** 中执行：
     ```powershell
     npm install
     Copy-Item .env.example .env.local
     ```
   - 或在 **CMD（命令提示符）** 中执行：
     ```bat
     npm install
     copy .env.example .env.local
     ```
3. **启动服务**
   - **一键启动脚本**（双击 `scripts\start-win.bat`，或在终端运行；若尚未构建会自动先执行 `npm run build`）：
     ```bat
     REM 生产模式启动（默认 http://localhost:3000）
     scripts\start-win.bat

     REM 开发模式启动
     scripts\start-win.bat --dev

     REM 局域网访问（绑定 0.0.0.0）或指定端口
     scripts\start-win.bat --lan -p 3000
     ```
   - **手动命令启动**：
     ```powershell
     # 开发模式（访问 http://localhost:3000）
     npm run dev

     # 或生产模式
     npm run build
     npm run start
     ```
4. **Windows 局域网手机访问**
   - 启动监听所有网卡：
     ```powershell
     npx next start -H 0.0.0.0 -p 3000
     ```
   - 查看本机局域网 IP（查看输出中的 `IPv4 地址`）：
     ```powershell
     ipconfig
     ```
   - 若弹出 **Windows Defender 防火墙** 提示，请勾选「专用网络」并点击「允许访问」（或手动放行 TCP `3000` 端口）。

---

## 4. 环境变量配置（可选）

项目内置本地切题算法以及本地数据库/图片存储，**不配置任何云端密钥即可完整运行核心功能**。如需启用云端「阿里云试卷切题识别」或「百度 AI 去手写」，请编辑项目根目录的 `.env.local`：

| 环境变量 | 是否必填 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `ALIYUN_ACCESS_KEY_ID` | 可选 | 空 | 阿里云文字识别（教育场景-试卷切题识别 `RecognizeEduPaperCut`）AccessKey ID；未配置时自动回退使用内置本地切题 |
| `ALIYUN_ACCESS_KEY_SECRET` | 可选 | 空 | 阿里云 AccessKey Secret |
| `ALIYUN_OCR_ENDPOINT` | 可选 | `ocr-api.cn-hangzhou.aliyuncs.com` | 阿里云 OCR 服务接入点地址 |
| `BAIDU_OCR_API_KEY` | 可选 | 空 | 百度智能云 OCR 应用 API Key（用于「AI 去手写」） |
| `BAIDU_OCR_SECRET_KEY` | 可选 | 空 | 百度智能云 OCR 应用 Secret Key |
| `BAIDU_OCR_HANDWRITING_VERSION` | 可选 | `v1` | 百度去手写接口版本：`v1`（`remove_handwriting`）或 `v2`（`remove_handwriting_v2`） |
| `CUOTI_DB_PATH` | 可选 | `./data/cuoti.db` | 自定义本地 SQLite 数据库文件路径 |
| `CUOTI_UPLOAD_DIR` | 可选 | `./data/uploads` | 自定义错题裁剪图片本地存储根目录 |

> **提示**：修改 `.env.local` 后，需要**重启服务**才能生效。

---

## 5. 校验与测试（可选）

```bash
npm run typecheck   # TypeScript 类型检查
npm test            # 运行 Vitest 单元测试
```

---

## 6. 数据存储与备份迁移

应用默认将全部业务数据保存在项目根目录下的 `data` 目录中（可通过 `CUOTI_DB_PATH` 和 `CUOTI_UPLOAD_DIR` 自定义）：

```text
data/
├── cuoti.db          # SQLite 数据库（用户账号、会话、学科及错题文本信息）
└── uploads/
    └── <userId>/
        └── <mistakeId>.jpg   # 按用户 ID 隔离存储的错题裁剪图片
```

### 备份与迁移步骤
1. 备份前建议先停止正在运行的服务，确保 SQLite WAL 日志完整落盘。
2. 将整个 `data` 目录（含 `cuoti.db`、同级 `-wal`/`-shm` 文件（如有）以及 `uploads` 目录）整体打包复制即可完成全量备份或跨机器（包括 macOS ↔ Windows）迁移。

---

## 7. 安装与部署常见问题

**Q1：启动时报错提示找不到 `node:sqlite` 模块怎么办？**  
A：请检查 Node.js 版本。`node:sqlite` 要求 **Node.js `>= 22.5.0`**，升级 Node.js 后重新运行安装脚本或 `npm install` 即可。

**Q2：Windows 下双击 `install-win.bat` 或 `start-win.bat` 弹出 Windows 安全中心提示怎么办？**  
A：如果提示“Windows 已保护你的电脑”，点击「更多信息」→「仍要运行」即可；或直接在命令提示符（CMD）中运行 `scripts\install-win.bat`。

**Q3：macOS 下提示 `Permission denied: ./scripts/install-mac.sh` 怎么办？**  
A：使用 `bash scripts/install-mac.sh` 运行，或先执行 `chmod +x scripts/install-mac.sh` 赋予执行权限。

**Q4：没有配置阿里云或百度云 OCR 密钥，系统能否启动和正常使用？**  
A：可以。不配置密钥时，注册登录、拍照上传、内置本地智能切题、手动框选/微调、学科管理、搜索复盘及组卷打印/导出 PDF 均可正常使用；仅云端「阿里云试卷切题」与「AI 去手写」功能需要配置对应密钥。

**Q5：已经填入了 `.env.local` 里的密钥，为什么界面上仍提示未配置？**  
A：环境变量仅在服务启动时加载，修改 `.env.local` 后请停止并重新启动 `npm run dev` 或 `npm run start`。

**Q6：手机端通过局域网访问时，无法直接拉起相机怎么办？**  
A：部分移动浏览器在非 HTTPS 的局域网 `http://` 地址下会限制直接调用摄像头；此时可配置 HTTPS 反向代理，或直接点击上传区域从手机相册选择刚拍好的照片（支持 JPG/PNG/WebP/HEIC 等格式）。
