@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

cd /d "%~dp0.."
set "ROOT_DIR=%CD%"
set "SKIP_BUILD=0"

:parse_args
if "%~1"=="" goto after_args
if /i "%~1"=="--skip-build" (
  set "SKIP_BUILD=1"
  shift
  goto parse_args
)
if /i "%~1"=="-h" goto show_help
if /i "%~1"=="--help" goto show_help
echo ❌ 未知参数: %~1
echo 用法: scripts\install-win.bat [--skip-build]
pause
exit /b 1

:show_help
echo 用法: scripts\install-win.bat [--skip-build]
echo   --skip-build  仅安装依赖并初始化配置，跳过生产构建 (npm run build)
exit /b 0

:after_args
echo ==========================================
echo   错题收集器 (cuoti-notebook) Windows 安装脚本
echo ==========================================
echo 项目目录: %ROOT_DIR%
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo ❌ 未检测到 Node.js。
  goto show_node_help
)

where npm >nul 2>&1
if errorlevel 1 (
  echo ❌ 未检测到 npm，请重新安装 Node.js ^>= 22.5.0。
  goto show_node_help
)

for /f "delims=" %%i in ('node -v 2^>nul') do set "NODE_RAW=%%i"
if not defined NODE_RAW (
  echo ❌ 无法获取 Node.js 版本。
  goto show_node_help
)

set "NODE_VER=%NODE_RAW:v=%"
for /f "tokens=1 delims=-" %%x in ("!NODE_VER!") do set "NODE_VER=%%x"
for /f "tokens=1,2 delims=." %%a in ("!NODE_VER!") do (
  set "NODE_MAJOR=%%a"
  set "NODE_MINOR=%%b"
)
if not defined NODE_MAJOR set "NODE_MAJOR=0"
if not defined NODE_MINOR set "NODE_MINOR=0"

set /a MAJOR_NUM=NODE_MAJOR 2>nul
set /a MINOR_NUM=NODE_MINOR 2>nul

if !MAJOR_NUM! LSS 22 goto version_too_old
if !MAJOR_NUM! EQU 22 if !MINOR_NUM! LSS 5 goto version_too_old

for /f "delims=" %%i in ('call npm -v 2^>nul') do set "NPM_VER=%%i"
echo ✅ Node.js 版本检查通过: !NODE_RAW! ^(npm !NPM_VER!^)
echo.

echo [1/4] 正在安装项目依赖 ^(npm install^)...
call npm install
if errorlevel 1 (
  echo ❌ npm install 失败，请检查网络连接后重试。
  pause
  exit /b 1
)
echo.

echo [2/4] 检查环境变量配置文件 ^(.env.local^)...
if exist ".env.local" (
  echo ℹ️  已存在 .env.local，保留现有配置。
) else if exist ".env.example" (
  copy /y ".env.example" ".env.local" >nul
  echo ✅ 已从 .env.example 复制生成 .env.local（可选填阿里云/百度 OCR 密钥）。
) else (
  echo ⚠️  未找到 .env.example，跳过创建 .env.local。
)
echo.

echo [3/4] 初始化本地数据目录 ^(data\uploads^)...
if not exist "data\uploads" mkdir "data\uploads"
echo ✅ 数据目录已就绪: %ROOT_DIR%\data\uploads
echo.

if "!SKIP_BUILD!"=="1" (
  echo [4/4] 已指定 --skip-build，跳过生产构建。
) else (
  echo [4/4] 正在构建生产版本 ^(npm run build^)...
  call npm run build
  if errorlevel 1 (
    echo ❌ npm run build 失败，请检查上方错误信息。
    pause
    exit /b 1
  )
)

echo.
echo ==========================================
echo   ✅ 安装完成！
echo ==========================================
echo 后续启动方式：
echo   • 一键启动: 双击 scripts\start-win.bat
echo   • 开发模式: scripts\start-win.bat --dev
echo   • 局域网访问: scripts\start-win.bat --lan
echo.
echo 启动后请在浏览器打开: http://localhost:3000
echo 如需启用云端 OCR / AI 去手写，请编辑 .env.local 后重启服务。
echo.
pause
exit /b 0

:version_too_old
echo ❌ 当前 Node.js 版本为 !NODE_RAW!，要求 ^>= v22.5.0。

:show_node_help
echo.
echo 请先安装 Node.js ^>= 22.5.0（应用依赖内置 node:sqlite 模块）：
echo   方式 1（winget）    : winget install OpenJS.NodeJS.LTS
echo   方式 2（官网安装包）: https://nodejs.org/ （下载 .msi 安装）
echo.
echo 注意：安装完成后请关闭并重新打开终端窗口，再运行本脚本。
echo.
pause
exit /b 1
