#!/usr/bin/env bash
# 查看连接器后端 ctr 日志（146 / 151）
# 用法: bash scripts/logs-ctr.sh
set -euo pipefail

echo "============================================"
echo "  查看后端日志 (docker logs -f ctr)"
echo "============================================"
echo
echo "选择目标机："
echo "  1) 172.16.22.146  (saas-ctr-146)"
echo "  2) 172.16.22.151  (saas-ctr-151)"
echo
read -r -p "请输入 1 或 2（回车默认 1）: " ENV_CHOICE
ENV_CHOICE="${ENV_CHOICE:-1}"

case "$ENV_CHOICE" in
  1)
    ENV="146"
    SSH_HOST="saas-ctr-test"
    EXPECT_HOST="host-172-16-22-146"
    ;;
  2)
    ENV="151"
    SSH_HOST="saas-ctr-151"
    EXPECT_HOST="host-172-16-22-151"
    ;;
  *)
    echo "无效选择，已取消"
    exit 1
    ;;
esac

echo
read -r -p "请输入日志行数（回车默认 100）: " LINES
LINES="${LINES:-100}"
if ! [[ "$LINES" =~ ^[1-9][0-9]*$ ]]; then
  echo "行数无效，请输入正整数"
  exit 1
fi

echo
echo "目标: ${ENV} (${SSH_HOST} / 172.16.22.${ENV})"
echo "命令: docker logs -f ctr -n ${LINES}"
echo

echo "==> SSH 免密检查"
HOST_NAME="$(ssh -o BatchMode=yes -o ConnectTimeout=8 "$SSH_HOST" hostname)"
if [[ "$HOST_NAME" != "$EXPECT_HOST" ]]; then
  echo "错误: 期望主机名 ${EXPECT_HOST}，实际 ${HOST_NAME}"
  echo "请检查 ~/.ssh/config 中 ${SSH_HOST}，或执行 ssh-copy-id"
  exit 1
fi
echo "OK: ${HOST_NAME}"
echo
echo "跟随日志中，Ctrl+C 结束…"
echo

ssh -t "$SSH_HOST" "docker logs -f ctr -n ${LINES}"
