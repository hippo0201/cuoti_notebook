#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${ROOT_DIR}"

MODE="prod"
LAN_MODE=false
PORT="3000"

print_usage() {
  cat <<'EOF'
用法: bash scripts/start-mac.sh [选项]

选项:
  --prod          以生产模式启动（默认）
  --dev           以开发模式启动（支持热更新）
  --lan           绑定 0.0.0.0，允许同一局域网下的手机/平板访问
  -p, --port PORT 指定服务端口（默认 3000）
  -h, --help      显示本帮助信息
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dev)
      MODE="dev"
      shift
      ;;
    --prod)
      MODE="prod"
      shift
      ;;
    --lan)
      LAN_MODE=true
      shift
      ;;
    -p|--port)
      if [[ $# -lt 2 || -z "${2:-}" ]]; then
        echo "❌ 参数 $1 需要指定端口号"
        exit 1
      fi
      PORT="$2"
      shift 2
      ;;
    -h|--help)
      print_usage
      exit 0
      ;;
    *)
      echo "❌ 未知参数: $1"
      print_usage
      exit 1
      ;;
  esac
done

if ! [[ "${PORT}" =~ ^[0-9]+$ ]] || (( PORT < 1 || PORT > 65535 )); then
  echo "❌ 无效端口号: ${PORT}（应为 1-65535 之间的整数）"
  exit 1
fi

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "❌ 未检测到 Node.js 或 npm，请先运行安装脚本：bash scripts/install-mac.sh"
  exit 1
fi

NODE_RAW_VERSION="$(node -v)"
NODE_CLEAN="${NODE_RAW_VERSION#v}"
NODE_CLEAN="${NODE_CLEAN%%-*}"
IFS='.' read -r NODE_MAJOR NODE_MINOR _ <<< "${NODE_CLEAN}"
NODE_MAJOR="${NODE_MAJOR:-0}"
NODE_MINOR="${NODE_MINOR:-0}"

if ! [[ "${NODE_MAJOR}" =~ ^[0-9]+$ && "${NODE_MINOR}" =~ ^[0-9]+$ ]] || (( NODE_MAJOR < 22 || (NODE_MAJOR == 22 && NODE_MINOR < 5) )); then
  echo "❌ 当前 Node.js 版本为 ${NODE_RAW_VERSION}，要求 >= v22.5.0。"
  exit 1
fi

if [[ ! -d "${ROOT_DIR}/node_modules" ]]; then
  echo "❌ 未找到 node_modules，请先运行安装脚本：bash scripts/install-mac.sh"
  exit 1
fi

if [[ "${LAN_MODE}" == "true" ]]; then
  HOST="0.0.0.0"
else
  HOST="127.0.0.1"
fi

echo "=========================================="
echo "  错题收集器 (cuoti-notebook) 启动中..."
echo "=========================================="
echo "运行模式: $([[ "${MODE}" == "dev" ]] && echo "开发模式 (dev)" || echo "生产模式 (start)")"
echo "本地地址: http://localhost:${PORT}"

if [[ "${LAN_MODE}" == "true" ]]; then
  LAN_IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"
  if [[ -n "${LAN_IP}" ]]; then
    echo "局域网地址: http://${LAN_IP}:${PORT}"
  else
    echo "局域网监听: 0.0.0.0:${PORT}（可用 ipconfig getifaddr en0 查看本机 IP）"
  fi
fi

if [[ "${MODE}" == "prod" && ! -f "${ROOT_DIR}/.next/BUILD_ID" ]]; then
  echo ""
  echo "ℹ️  未检测到生产构建产物 (.next/BUILD_ID)，正在自动执行 npm run build..."
  npm run build
fi

echo ""
echo "按 Ctrl+C 可停止本地服务。"
echo ""

if [[ "${MODE}" == "dev" ]]; then
  exec npx next dev -H "${HOST}" -p "${PORT}"
else
  exec npx next start -H "${HOST}" -p "${PORT}"
fi
