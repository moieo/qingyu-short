#!/bin/bash
# 导入晴雨短网址 Docker 镜像
# 用法: bash load.sh

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
IMAGE_FILE="$SCRIPT_DIR/qingyu-short.tar"

if [ ! -f "$IMAGE_FILE" ]; then
  echo "错误: 未找到镜像文件 $IMAGE_FILE"
  echo "请确保 qingyu-short.tar 存在于 docker/ 目录中"
  exit 1
fi

echo "正在导入镜像 $IMAGE_FILE ..."
IMAGE_ID=$(podman load -i "$IMAGE_FILE" | awk -F: '{print $NF}' | tr -d ' ')
podman tag "$IMAGE_ID" qingyu-shorturl:latest

echo ""
echo "镜像导入完成!"
echo "  镜像名称: qingyu-shorturl:latest"
echo "  镜像 ID:  $IMAGE_ID"
echo ""
echo "使用方式:"
echo "  cd docker && podman-compose up -d"
echo "  或: podman run -d -p 3000:3000 qingyu-shorturl:latest"
