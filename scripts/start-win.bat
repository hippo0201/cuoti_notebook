@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

cd /d "%~dp0.."
set "ROOT_DIR=%CD%"
set "MODE=prod"
set "LAN_MODE=0"
set "PORT=3000"

:parse_args
if "%~1"=="" goto after_args
if /i "%~1"=="dev" (
  set "MODE=dev"
  shift
  goto parse_args
)
if /i "%~1"=="--dev" (
  set "MODE=dev"
  shift
  goto parse_args
)
if /i "%~1"=="--prod" (
  set "MODE=prod"
  shift
  goto parse_args
)
if /i "%~1"=="--lan" (
  set "LAN_MODE=1"
  shift
  goto parse_args
)
if /i "%~1"=="-p" goto parse_port
if /i "%~1"=="--port" goto parse_port
if /i "%~1"=="-h" goto show_help
if /i "%~1"=="--help" goto show_help
echo ❌ 未知参数: %~1
goto show_help_err

:parse_port
if "%~2"=="" (
  echo ❌ 参数 %~1 需要指定端口号
  goto show_help_err
)
set "PORT=%~2"
shift
shift
goto parse_args

:show_help
echo 用法: scripts\start-win.bat [选项]
echo.
echo 选项:
echo   --prod          以生产模式启动（默认，非 debug 模式）
echo   dev, --dev      开启 debug / 开发模式（支持热更新）
echo   --lan           绑定 0.0.0.0，允许同一局域网下的手机/平板访问
echo   -p, --port PORT 指定服务端口（默认 3000）
echo   -h, --help      显示本帮助信息
exit /b 0

:show_help_err
echo 用法: scripts\start-win.bat [--prod^|dev^|--dev] [--lan] [-p PORT]
pause
exit /b 1

:after_args
set /a PORT_NUM=PORT 2>nul
if not "!PORT_NUM!"=="!PORT!" (
  echo ❌ 无效端口号: !PORT!（应为 1-65535 之间的整数）
  pause
  exit /b 1
)
if !PORT_NUM! LSS 1 (
  echo ❌ 无效端口号: !PORT!（应为 1-65535 之间的整数）
  pause
  exit /b 1
)
if !PORT_NUM! GTR 65535 (
  echo ❌ 无效端口号: !PORT!（应为 1-65535 之间的整数）
  pause
  exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
  echo ❌ 未检测到 Node.js，请先双击运行 scripts\install-win.bat
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo ❌ 未检测到 npm，请先双击运行 scripts\install-win.bat
  pause
  exit /b 1
)

for /f "delims=" %%i in ('node -v 2^>nul') do set "NODE_RAW=%%i"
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

if !MAJOR_NUM! LSS 22 (
  echo ❌ 当前 Node.js 版本为 !NODE_RAW!，要求 ^>= v22.5.0。
  pause
  exit /b 1
)
if !MAJOR_NUM! EQU 22 if !MINOR_NUM! LSS 5 (
  echo ❌ 当前 Node.js 版本为 !NODE_RAW!，要求 ^>= v22.5.0。
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo ❌ 未找到 node_modules，请先双击运行 scripts\install-win.bat
  pause
  exit /b 1
)

set "HOST=0.0.0.0"

set "LAN_IP="
for /f "tokens=2 delims=:" %%a in ('ipconfig 2^>nul ^| findstr /i "IPv4"') do (
  set "CANDIDATE=%%a"
  set "CANDIDATE=!CANDIDATE: =!"
  if defined CANDIDATE (
    if not "!CANDIDATE:~0,4!"=="127." if not "!CANDIDATE:~0,8!"=="169.254." (
      if not defined LAN_IP set "LAN_IP=!CANDIDATE!"
    )
  )
)

if "!MODE!"=="dev" (
  set "NEXT_CMD=dev"
  set "MODE_LABEL=开发模式 (dev)"
) else (
  set "NEXT_CMD=start"
  set "MODE_LABEL=生产模式 (start)"
)

echo ==========================================
echo   错题收集器 (cuoti-notebook) 启动中...
echo ==========================================
echo 运行模式: !MODE_LABEL!
if defined LAN_IP (
  echo 访问地址: http://!LAN_IP!:!PORT!
) else (
  echo 监听地址: 0.0.0.0:!PORT!（可用 ipconfig 查看本机 IPv4 地址）
)

if "!MODE!"=="prod" if not exist ".next\BUILD_ID" (
  echo.
  echo ℹ️  未检测到生产构建产物 ^(.next\BUILD_ID^)，正在自动执行 npm run build...
  call npm run build
  if errorlevel 1 (
    echo ❌ npm run build 失败，请检查上方错误信息。
    pause
    exit /b 1
  )
)

echo.
echo 按 Ctrl+C 可停止本地服务。
echo.

if "!MODE!"=="prod" (
  set "DEBUG="
  set "NODE_ENV=production"
)

call npx next !NEXT_CMD! -H !HOST! -p !PORT!
set "EXIT_CODE=%ERRORLEVEL%"

if not "%EXIT_CODE%"=="0" (
  echo.
  echo ❌ 服务异常退出（错误码: %EXIT_CODE%）。
  pause
)

exit /b %EXIT_CODE%
