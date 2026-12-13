#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${ROOT_DIR}"

RUN_DIR="${ROOT_DIR}/data/run"
PID_FILE="${RUN_DIR}/server.pid"
LOG_FILE="${RUN_DIR}/server.log"
META_FILE="${RUN_DIR}/server.meta"
NEXT_BIN="${ROOT_DIR}/node_modules/.bin/next"

ACTION="start"
ACTION_SET=false
MODE="prod"
LAN_MODE=false
PORT="3000"
FOREGROUND=false

print_usage() {
  cat <<'EOF'
用法: bash scripts/start-mac.sh [操作] [选项]

操作（默认 start）:
  start           后台启动本地服务（若已在运行则提示）
  stop            停止正在运行的本地服务
  restart         重启本地服务（先 stop 再 start）
  status          查看当前本地服务运行状态

选项:
  --prod          以生产模式启动（默认，非 debug 模式）
  dev, --dev      开启 debug / 开发模式（支持热更新）
  --lan           绑定 0.0.0.0，允许同一局域网下的手机/平板访问
  -p, --port PORT 指定服务端口（默认 3000）
  --fg            在前台运行（按 Ctrl+C 停止），不写入后台 PID
  -h, --help      显示本帮助信息

示例:
  bash scripts/start-mac.sh start
  bash scripts/start-mac.sh start dev -p 3000
  bash scripts/start-mac.sh restart
  bash scripts/start-mac.sh stop
  bash scripts/start-mac.sh status
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    start|stop|restart|status)
      if [[ "${ACTION_SET}" == "true" ]]; then
        echo "❌ 不能同时指定多个操作: ${ACTION} 和 $1"
        exit 1
      fi
      ACTION="$1"
      ACTION_SET=true
      shift
      ;;
    dev|--dev)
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
    --fg)
      FOREGROUND=true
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

read_pid() {
  if [[ -f "${PID_FILE}" ]]; then
    tr -d '[:space:]' < "${PID_FILE}" 2>/dev/null || true
  fi
}

is_running() {
  local pid
  pid="$(read_pid)"
  if [[ -n "${pid}" && "${pid}" =~ ^[0-9]+$ ]] && kill -0 "${pid}" 2>/dev/null; then
    return 0
  fi
  return 1
}

cleanup_stale_pid() {
  rm -f "${PID_FILE}" "${META_FILE}"
}

check_env() {
  if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
    echo "❌ 未检测到 Node.js 或 npm，请先运行安装脚本：bash scripts/install-mac.sh"
    exit 1
  fi

  local node_raw node_clean node_major node_minor
  node_raw="$(node -v)"
  node_clean="${node_raw#v}"
  node_clean="${node_clean%%-*}"
  IFS='.' read -r node_major node_minor _ <<< "${node_clean}"
  node_major="${node_major:-0}"
  node_minor="${node_minor:-0}"

  if ! [[ "${node_major}" =~ ^[0-9]+$ && "${node_minor}" =~ ^[0-9]+$ ]] || (( node_major < 22 || (node_major == 22 && node_minor < 5) )); then
    echo "❌ 当前 Node.js 版本为 ${node_raw}，要求 >= v22.5.0。"
    exit 1
  fi

  if [[ ! -x "${NEXT_BIN}" ]]; then
    echo "❌ 未找到依赖 (node_modules/.bin/next)，请先运行安装脚本：bash scripts/install-mac.sh"
    exit 1
  fi
}

detect_lan_ip() {
  local ip=""
  ip="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"
  if [[ -z "${ip}" ]]; then
    ip="$(ifconfig 2>/dev/null | awk '/^[a-z0-9]+:/{iface=$1} /inet / && iface !~ /^(lo|utun)/ && $2 != "127.0.0.1" && $2 !~ /^169\.254\./ {print $2; exit}')"
  fi
  echo "${ip}"
}

print_access_urls() {
  local lan_ip
  lan_ip="$(detect_lan_ip)"
  echo "运行模式: $([[ "${MODE}" == "dev" ]] && echo "开发模式 (dev)" || echo "生产模式 (start)")"
  if [[ -n "${lan_ip}" ]]; then
    echo "访问地址: http://${lan_ip}:${PORT}"
  else
    echo "监听地址: 0.0.0.0:${PORT}（未检测到局域网 IP，可用 ifconfig 查看）"
  fi
}

do_stop() {
  if ! is_running; then
    cleanup_stale_pid
    echo "ℹ️  本地服务当前未在运行。"
    return 0
  fi

  local pid
  pid="$(read_pid)"
  echo "正在停止本地服务 (PID: ${pid})..."

  pkill -P "${pid}" 2>/dev/null || true
  kill "${pid}" 2>/dev/null || true

  local waited=0
  while (( waited < 10 )); do
    if ! kill -0 "${pid}" 2>/dev/null; then
      break
    fi
    sleep 0.5
    waited=$((waited + 1))
  done

  if kill -0 "${pid}" 2>/dev/null; then
    echo "⚠️  进程未在 5 秒内退出，正在强制结束 (PID: ${pid})..."
    pkill -9 -P "${pid}" 2>/dev/null || true
    kill -9 "${pid}" 2>/dev/null || true
  fi

  cleanup_stale_pid
  echo "✅ 本地服务已停止。"
}

do_start() {
  if is_running; then
    local pid
    pid="$(read_pid)"
    echo "ℹ️  本地服务已在运行中 (PID: ${pid})。"
    if [[ -f "${META_FILE}" ]]; then
      cat "${META_FILE}"
    fi
    echo "如需重启请运行: bash scripts/start-mac.sh restart"
    echo "如需停止请运行: bash scripts/start-mac.sh stop"
    return 0
  fi

  cleanup_stale_pid
  check_env

  local host="0.0.0.0" next_cmd lan_ip
  lan_ip="$(detect_lan_ip)"
  if [[ "${MODE}" == "dev" ]]; then
    next_cmd="dev"
  else
    next_cmd="start"
  fi

  if [[ "${MODE}" == "prod" && ! -f "${ROOT_DIR}/.next/BUILD_ID" ]]; then
    echo "ℹ️  未检测到生产构建产物 (.next/BUILD_ID)，正在自动执行 npm run build..."
    npm run build
    echo ""
  fi

  echo "=========================================="
  echo "  错题收集器 (cuoti-notebook) 启动中..."
  echo "=========================================="
  print_access_urls

  if [[ "${MODE}" == "prod" ]]; then
    unset DEBUG || true
    export NODE_ENV="production"
  fi

  if [[ "${FOREGROUND}" == "true" ]]; then
    echo ""
    echo "按 Ctrl+C 可停止本地服务。"
    echo ""
    exec "${NEXT_BIN}" "${next_cmd}" -H "${host}" -p "${PORT}"
  fi

  mkdir -p "${RUN_DIR}"
  nohup "${NEXT_BIN}" "${next_cmd}" -H "${host}" -p "${PORT}" >> "${LOG_FILE}" 2>&1 < /dev/null &
  local pid=$!
  echo "${pid}" > "${PID_FILE}"

  local checks=0
  while (( checks < 6 )); do
    if ! kill -0 "${pid}" 2>/dev/null; then
      cleanup_stale_pid
      echo ""
      echo "❌ 本地服务启动失败，最近日志："
      tail -n 20 "${LOG_FILE}" 2>/dev/null || true
      exit 1
    fi
    sleep 0.5
    checks=$((checks + 1))
  done

  {
    if [[ -n "${lan_ip}" ]]; then
      echo "模式: ${MODE} | 访问地址: http://${lan_ip}:${PORT}"
    else
      echo "模式: ${MODE} | 监听地址: 0.0.0.0:${PORT}"
    fi
  } > "${META_FILE}"

  echo "后台 PID: ${pid}"
  echo "日志文件: ${LOG_FILE}"
  echo ""
  echo "✅ 本地服务已启动！常用管理命令："
  echo "  • 查看状态: bash scripts/start-mac.sh status"
  echo "  • 重启服务: bash scripts/start-mac.sh restart"
  echo "  • 停止服务: bash scripts/start-mac.sh stop"
}

do_status() {
  if is_running; then
    local pid
    pid="$(read_pid)"
    echo "✅ 本地服务正在运行 (PID: ${pid})"
    if [[ -f "${META_FILE}" ]]; then
      cat "${META_FILE}"
    fi
    echo "日志文件: ${LOG_FILE}"
  else
    cleanup_stale_pid
    echo "⏹️  本地服务当前未在运行。"
  fi
}

case "${ACTION}" in
  start)
    do_start
    ;;
  stop)
    do_stop
    ;;
  restart)
    do_stop
    do_start
    ;;
  status)
    do_status
    ;;
esac
