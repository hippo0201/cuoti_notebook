param(
  [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$RootDir = Split-Path -Parent $PSScriptRoot
Set-Location $RootDir

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "  错题收集器 (cuoti-notebook) Windows 安装脚本" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "项目目录: $RootDir"
Write-Host ""

function Show-NodeInstallHelp {
  Write-Host ""
  Write-Host "请先安装 Node.js >= 22.5.0（应用依赖内置 node:sqlite 模块）：" -ForegroundColor Yellow
  Write-Host "  方式 1（winget）    : winget install OpenJS.NodeJS.LTS"
  Write-Host "  方式 2（官网安装包）: https://nodejs.org/ （下载 .msi 安装）"
  Write-Host ""
  Write-Host "注意：安装完成后请关闭并重新打开 PowerShell / CMD 终端，再运行本脚本。" -ForegroundColor Yellow
}

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  Write-Host "❌ 未检测到 Node.js。" -ForegroundColor Red
  Show-NodeInstallHelp
  exit 1
}

$nodeRawVersion = (& node -v).Trim()
$cleanVersion = ($nodeRawVersion -replace '^v', '') -replace '-.*$', ''

try {
  $parsedVersion = [version]$cleanVersion
} catch {
  Write-Host "❌ 无法解析 Node.js 版本: $nodeRawVersion" -ForegroundColor Red
  exit 1
}

if ($parsedVersion -lt [version]"22.5.0") {
  Write-Host "❌ 当前 Node.js 版本为 $nodeRawVersion，要求 >= v22.5.0。" -ForegroundColor Red
  Show-NodeInstallHelp
  exit 1
}

$npmCmd = Get-Command npm -ErrorAction SilentlyContinue
if (-not $npmCmd) {
  Write-Host "❌ 未检测到 npm，请重新安装 Node.js >= 22.5.0。" -ForegroundColor Red
  exit 1
}

$npmVersion = (& npm -v).Trim()
Write-Host "✅ Node.js 版本检查通过: $nodeRawVersion (npm $npmVersion)" -ForegroundColor Green
Write-Host ""

Write-Host "[1/4] 正在安装项目依赖 (npm install)..." -ForegroundColor Cyan
& npm install
if ($LASTEXITCODE -ne 0) {
  Write-Host "❌ npm install 失败，退出码: $LASTEXITCODE" -ForegroundColor Red
  exit $LASTEXITCODE
}
Write-Host ""

Write-Host "[2/4] 检查环境变量配置文件 (.env.local)..." -ForegroundColor Cyan
if (Test-Path ".env.local") {
  Write-Host "ℹ️  已存在 .env.local，保留现有配置。"
} elseif (Test-Path ".env.example") {
  Copy-Item ".env.example" ".env.local"
  Write-Host "✅ 已从 .env.example 复制生成 .env.local（可选填阿里云/百度 OCR 密钥）。" -ForegroundColor Green
} else {
  Write-Host "⚠️  未找到 .env.example，跳过创建 .env.local。" -ForegroundColor Yellow
}
Write-Host ""

Write-Host "[3/4] 初始化本地数据目录 (data\uploads)..." -ForegroundColor Cyan
$uploadDir = Join-Path $RootDir "data\uploads"
New-Item -ItemType Directory -Force -Path $uploadDir | Out-Null
Write-Host "✅ 数据目录已就绪: $uploadDir" -ForegroundColor Green
Write-Host ""

if ($SkipBuild) {
  Write-Host "[4/4] 已指定 -SkipBuild，跳过生产构建。" -ForegroundColor Yellow
} else {
  Write-Host "[4/4] 正在构建生产版本 (npm run build)..." -ForegroundColor Cyan
  & npm run build
  if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ npm run build 失败，退出码: $LASTEXITCODE" -ForegroundColor Red
    exit $LASTEXITCODE
  }
}

Write-Host ""
Write-Host "==========================================" -ForegroundColor Green
Write-Host "  ✅ 安装完成！" -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Green
Write-Host "后续启动方式："
Write-Host "  • 开发模式: npm run dev"
if ($SkipBuild) {
  Write-Host "  • 生产模式: npm run build ; npm run start"
} else {
  Write-Host "  • 生产模式: npm run start"
}
Write-Host "  • 局域网访问: npx next start -H 0.0.0.0 -p 3000"
Write-Host ""
Write-Host "启动后请在浏览器打开: http://localhost:3000"
Write-Host "如需启用云端 OCR / AI 去手写，请编辑 .env.local 后重启服务。"
