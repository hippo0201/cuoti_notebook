@echo off
chcp 65001 >nul
setlocal

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install-win.ps1" %*
set "EXIT_CODE=%ERRORLEVEL%"

if not "%EXIT_CODE%"=="0" (
  echo.
  echo 安装未完成（错误码: %EXIT_CODE%），请根据上方提示检查 Node.js 版本或网络后重试。
)

echo.
pause
exit /b %EXIT_CODE%
