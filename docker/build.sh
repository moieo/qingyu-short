#!/bin/bash
# 构建晴雨短网址 Docker 镜像并导出为 qingyu-short.tar
# 用法: bash build.sh
# 前置条件: podman 或 docker

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
OUTPUT_FILE="$SCRIPT_DIR/qingyu-short.tar"
DOCKERFILE="$SCRIPT_DIR/Dockerfile"

# 检查 Dockerfile
if [ ! -f "$DOCKERFILE" ]; then
  echo "错误: 未找到 $DOCKERFILE"
  exit 1
fi

# 检测容器工具
CMD=""
if command -v podman &>/dev/null; then
  CMD="podman"
elif command -v docker &>/dev/null; then
  CMD="docker"
else
  echo "错误: 请先安装 podman 或 docker"
  exit 1
fi

echo "========================================="
echo "  晴雨短网址 - Docker 镜像构建"
echo "========================================="
echo "  工具:     $CMD"
echo "  镜像:     qingyu-shorturl:latest"
echo "  输出:     $OUTPUT_FILE"
echo "========================================="
echo ""

# 构建镜像
cd "$PROJECT_DIR"
$CMD build -t qingyu-shorturl:latest -f "$DOCKERFILE" .

# 导出镜像
echo ""
echo "导出镜像到 $OUTPUT_FILE ..."
$CMD save -o "$OUTPUT_FILE" qingyu-shorturl:latest
echo "导出完成"

# 显示结果
SIZE=$(du -h "$OUTPUT_FILE" | cut -f1)
echo ""
echo "========================================="
echo "  构建成功"
echo "  镜像文件: $OUTPUT_FILE"
echo "  文件大小: $SIZE"
echo "========================================="
echo ""
echo "导入到其他机器:"
echo "  cd docker && bash load.sh"
echo ""
echo "启动 (PostgreSQL):"
echo "  cd docker && podman-compose up -d"
echo ""
echo "启动 (SQLite):"
echo "  cd docker && podman-compose -f sqlite-compose.yml up -d"
