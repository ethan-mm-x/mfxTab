#!/usr/bin/env bash
# 连接器测试环境部署（对齐 ~/.cursor/skills/{146,151}_deploy）
# 用法: bash scripts/deploy-ctr.sh <fe|be>
# 运行后交互选择：目标机 146/151，镜像 TAG 0730/1030/自定义
set -euo pipefail

SIDE="${1:-}"

FE_REPO="/Users/mengfanxu/ltcompony/plat-web-connectors"
BE_REPO="/Users/mengfanxu/ltcompony/expos-admin"
REMOTE_DIR="/data/saas_ctr_0730"
COMPOSE_FILE="docker-compose-app.yaml"

usage() {
  echo "用法: $0 <fe|be>"
  echo "  fe  前端 plat-web-connectors → ctr_fe"
  echo "  be  后端 expos-admin → ctr"
  echo "运行后会再选目标机与镜像 TAG"
  exit 1
}

[[ "$SIDE" == "fe" || "$SIDE" == "be" ]] || usage

if [[ "$SIDE" == "fe" ]]; then
  LABEL="前端"
  LOCAL_REPO="$FE_REPO"
  LOCAL_TAR="$FE_REPO/ctr_fe.tar"
  REMOTE_TAR_DIR="$REMOTE_DIR/ctr-images/x86/fe"
  REMOTE_TAR_NAME="ctr_fe.tar"
  SERVICE="ctr_fe"
  IMAGE_GREP="connector/ctr-fe"
  IMAGE_REPO="harbor.dap.local/connector/ctr-fe"
else
  LABEL="后端"
  LOCAL_REPO="$BE_REPO"
  LOCAL_TAR="$BE_REPO/ctr.tar"
  REMOTE_TAR_DIR="$REMOTE_DIR/ctr-images/x86/connector"
  REMOTE_TAR_NAME="ctr.tar"
  SERVICE="ctr"
  IMAGE_GREP="connector/connector"
  IMAGE_REPO="harbor.dap.local/connector/connector"
fi

echo "============================================"
echo "  侧别: ${LABEL} (${SERVICE})"
echo "  仓库: ${LOCAL_REPO}"
echo "============================================"
echo
echo "选择部署目标："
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
echo "目标: ${ENV} (${SSH_HOST} / 172.16.22.${ENV})"
echo

echo "==> [1/6] SSH 免密检查"
HOST_NAME="$(ssh -o BatchMode=yes -o ConnectTimeout=8 "$SSH_HOST" hostname)"
if [[ "$HOST_NAME" != "$EXPECT_HOST" ]]; then
  echo "错误: 期望主机名 ${EXPECT_HOST}，实际 ${HOST_NAME}"
  echo "请检查 ~/.ssh/config 中 ${SSH_HOST}，或执行 ssh-copy-id"
  exit 1
fi
echo "OK: ${HOST_NAME}"
echo

echo "==> [2/6] 读取远端 compose 当前 TAG（仅作参考）"
COMPOSE_LINE="$(
  ssh "$SSH_HOST" \
    "grep -E \"image: .*${IMAGE_GREP}:\" ${REMOTE_DIR}/${COMPOSE_FILE}" \
    | head -n 1
)"
CURRENT_TAG=""
if [[ -n "$COMPOSE_LINE" ]]; then
  CURRENT_TAG="${COMPOSE_LINE##*:}"
  CURRENT_TAG="$(echo "$CURRENT_TAG" | tr -d '[:space:]"')"
  echo "compose: ${COMPOSE_LINE}"
  echo "当前 TAG: ${CURRENT_TAG:-?}"
else
  echo "警告: 远端 compose 未找到 ${IMAGE_GREP} 镜像行，稍后写入新行可能失败"
fi
echo

echo "选择镜像 TAG（只填冒号后面那一段）："
echo "  镜像前缀固定为 ${IMAGE_REPO}:<TAG>"
echo "  1) 20260730  (0730)"
echo "  2) 20261030  (1030)"
echo "  3) 自己填写（例如 20270130）"
if [[ -n "$CURRENT_TAG" ]]; then
  echo "  （远端当前为 ${IMAGE_REPO}:${CURRENT_TAG}）"
fi
echo
read -r -p "请输入 1 / 2 / 3: " TAG_CHOICE

case "$TAG_CHOICE" in
  1)
    TAG="20260730"
    ;;
  2)
    TAG="20261030"
    ;;
  3)
    read -r -p "请输入 TAG（只要最后一段，如 20270130）: " TAG
    TAG="$(echo "$TAG" | tr -d '[:space:]')"
    # 误贴了完整镜像名时，只取最后一个冒号后的片段
    if [[ "$TAG" == *:* ]]; then
      TAG="${TAG##*:}"
    fi
    if [[ -z "$TAG" ]]; then
      echo "TAG 为空，已取消"
      exit 1
    fi
    ;;
  *)
    echo "无效选择，已取消"
    exit 1
    ;;
esac

echo
echo "将使用镜像: ${IMAGE_REPO}:${TAG}"
echo

BRANCH="$(git -C "$LOCAL_REPO" rev-parse --abbrev-ref HEAD 2>/dev/null || echo "?")"
echo "将执行: 本地构建 → rsync → docker rm/load → 同步 compose TAG → compose up"
echo "  环境: ${ENV} / ${SSH_HOST}"
echo "  分支: ${BRANCH}"
echo "  TAG:  ${TAG}"
echo "  产物: ${LOCAL_TAR}"
echo "  远端: ${SSH_HOST}:${REMOTE_TAR_DIR}/${REMOTE_TAR_NAME}"
if [[ -n "$CURRENT_TAG" && "$CURRENT_TAG" != "$TAG" ]]; then
  echo "  注意: 远端 compose 将从 ${CURRENT_TAG} 改为 ${TAG}"
fi
echo
read -r -p "确认继续？[Y/n] " CONFIRM
CONFIRM="${CONFIRM:-Y}"
[[ "$CONFIRM" == "y" || "$CONFIRM" == "Y" ]] || {
  echo "已取消"
  exit 0
}
echo

echo "==> [3/6] 本地构建 (${LABEL})"
if [[ "$SIDE" == "fe" ]]; then
  cd "$FE_REPO"
  printf '1\nY\n' | TARGET_IMAGE_TAG="$TAG" bash build_total.sh
else
  cd "$BE_REPO"
  printf '1\ny\n' | TARGET_IMAGE_TAG="$TAG" \
    bash expos-admin-bootstraps/expos-admin-bootstrap-ctrs/script/local_build_docker_image.sh
fi

if [[ ! -f "$LOCAL_TAR" ]]; then
  echo "错误: 构建后未找到产物 ${LOCAL_TAR}"
  exit 1
fi
ls -lh "$LOCAL_TAR"
echo

echo "==> [4/6] rsync 上传"
rsync -avP "$LOCAL_TAR" "${SSH_HOST}:${REMOTE_TAR_DIR}/"
echo

echo "==> [5/6] 远端加载镜像"
ssh "$SSH_HOST" \
  "docker rm -f ${SERVICE}; docker load -i ${REMOTE_TAR_DIR}/${REMOTE_TAR_NAME}"
echo

echo "==> [6/6] 同步 compose TAG 并重启 ${SERVICE}"
# 只改匹配该镜像仓库的 image 行，避免误伤其它服务
ssh "$SSH_HOST" "python3 - <<'PY'
from pathlib import Path
path = Path('${REMOTE_DIR}/${COMPOSE_FILE}')
text = path.read_text()
needle = '${IMAGE_REPO}:'
new_line_suffix = '${IMAGE_REPO}:${TAG}'
out = []
changed = 0
for line in text.splitlines(True):
    stripped = line.lstrip()
    if stripped.startswith('image:') and needle in line:
        indent = line[: len(line) - len(stripped)]
        line = f'{indent}image: {new_line_suffix}\\n'
        changed += 1
    out.append(line)
if changed != 1:
    raise SystemExit(f'expected 1 image line for {needle}, got {changed}')
path.write_text(''.join(out))
print(f'compose updated: {new_line_suffix}')
PY"

ssh "$SSH_HOST" \
  "cd ${REMOTE_DIR} && docker-compose -f ${COMPOSE_FILE} up -d ${SERVICE}"
echo

echo "==> 验证"
if [[ "$SIDE" == "be" ]]; then
  ssh "$SSH_HOST" "docker logs --tail 100 ${SERVICE}" || true
else
  ssh "$SSH_HOST" "docker ps | grep ${SERVICE} || true; docker logs --tail 50 ${SERVICE} || true"
fi

echo
echo "完成: ${LABEL} → ${ENV} (${SSH_HOST} / ${SERVICE} / ${TAG})"
read -r -p "按回车结束…" _
