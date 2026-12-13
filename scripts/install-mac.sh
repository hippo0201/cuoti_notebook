#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${ROOT_DIR}"

SKIP_BUILD=false
for arg in "$@"; do
  case "$arg" in
    --skip-build)
      SKIP_BUILD=true
      ;;
    -h|--help)
      echo "用法: bash scripts/install-mac.sh [--skip-build]"
      echo "  --skip-build  仅安装依赖并初始化配置，跳过生产构建 (npm run build)"
      exit 0
      ;;
    *)
      echo "未知参数: $arg"
      echo "用法: bash scripts/install-mac.sh [--skip-build]"
      exit 1
      ;;
  esac
done

echo "=========================================="
echo "  错题收集器 (cuoti-notebook) macOS 安装脚本"
echo "=========================================="
echo "项目目录: ${ROOT_DIR}"
echo ""

print_node_help() {
  echo ""
  echo "请先安装 Node.js >= 22.5.0（应用依赖内置 node:sqlite 模块）："
  echo "  方式 1（Homebrew）: brew install node@22"
  echo "  方式 2（nvm）     : nvm install 22 && nvm use 22"
  echo "  方式 3（官网安装包）: https://nodejs.org/"
  echo ""
  echo "安装完成后请重新打开终端，再运行本脚本。"
}

if ! command -v node >/dev/null 2>&1; then
  echo "❌ 未检测到 Node.js。"
  print_node_help
  exit 1
fi

NODE_RAW_VERSION="$(node -v)"
NODE_CLEAN="${NODE_RAW_VERSION#v}"
NODE_CLEAN="${NODE_CLEAN%%-*}"
IFS='.' read -r NODE_MAJOR NODE_MINOR NODE_PATCH <<< "${NODE_CLEAN}"
NODE_MAJOR="${NODE_MAJOR:-0}"
NODE_MINOR="${NODE_MINOR:-0}"
NODE_PATCH="${NODE_PATCH:-0}"

if ! [[ "${NODE_MAJOR}" =~ ^[0-9]+$ && "${NODE_MINOR}" =~ ^[0-9]+$ ]]; then
  echo "❌ 无法解析 Node.js 版本: ${NODE_RAW_VERSION}"
  exit 1
fi

if (( NODE_MAJOR < 22 || (NODE_MAJOR == 22 && NODE_MINOR < 5) )); then
  echo "❌ 当前 Node.js 版本为 ${NODE_RAW_VERSION}，要求 >= v22.5.0。"
  print_node_help
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "❌ 未检测到 npm，请重新安装 Node.js >= 22.5.0。"
  exit 1
fi

echo "✅ Node.js 版本检查通过: ${NODE_RAW_VERSION} (npm $(npm -v))"
echo ""

echo "[1/4] 正在安装项目依赖 (npm install)..."
npm install
echo ""

echo "[2/4] 检查环境变量配置文件 (.env.local)..."
if [[ -f ".env.local" ]]; then
  echo "ℹ️  已存在 .env.local，保留现有配置。"
elif [[ -f ".env.example" ]]; then
  cp ".env.example" ".env.local"
  echo "✅ 已从 .env.example 复制生成 .env.local（可选填阿里云/百度 OCR 密钥）。"
else
  echo "⚠️  未找到 .env.example，跳过创建 .env.local。"
fi
echo ""

echo "[3/4] 初始化本地数据目录 (data/uploads)..."
mkdir -p "data/uploads"
echo "✅ 数据目录已就绪: ${ROOT_DIR}/data/uploads"
echo ""

if [[ "${SKIP_BUILD}" == "true" ]]; then
  echo "[4/4] 已指定 --skip-build，跳过生产构建。"
else
  echo "[4/4] 正在构建生产版本 (npm run build)..."
  npm run build
fi

echo ""
echo "=========================================="
echo "  ✅ 安装完成！"
echo "=========================================="
echo "后续启动方式："
echo "  • 开发模式: npm run dev"
if [[ "${SKIP_BUILD}" == "true" ]]; then
  echo "  • 生产模式: npm run build && npm run start"
else
  echo "  • 生产模式: npm run start"
fi
echo "  • 局域网访问: npx next start -H 0.0.0.0 -p 3000"
echo ""
echo "启动后请在浏览器打开: http://localhost:3000"
echo "如需启用云端 OCR / AI 去手写，请编辑 .env.local 后重启服务。"
