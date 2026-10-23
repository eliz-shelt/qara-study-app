#!/usr/bin/env sh
# Download a project-local Node.js into .tools/node (not the system).
set -eu

TOOLS_DIR="$(CDPATH= cd -- "$(dirname "$0")" && pwd)"
REPO_ROOT="$(CDPATH= cd -- "$TOOLS_DIR/.." && pwd)"
NODE_VERSION_FILE="$REPO_ROOT/.node-version"

if [ -z "${NODE_VERSION:-}" ] && [ -f "$NODE_VERSION_FILE" ]; then
  IFS= read -r NODE_VERSION < "$NODE_VERSION_FILE" || true
  NODE_VERSION="$(printf '%s' "$NODE_VERSION" | tr -d '[:space:]')"
fi

NODE_VERSION="${NODE_VERSION:-24.22.1}"
case "$NODE_VERSION" in
  v*) ;;
  *) NODE_VERSION="v${NODE_VERSION}" ;;
esac
DEST="$TOOLS_DIR/node"

if [ -x "$DEST/bin/node" ]; then
  echo "Node already installed at $DEST ($("$DEST/bin/node" -v))"
  exit 0
fi

os="$(uname -s)"
arch="$(uname -m)"
case "$os" in
  Darwin) platform="darwin" ;;
  Linux) platform="linux" ;;
  *)
    echo "Unsupported OS: $os" >&2
    exit 1
    ;;
esac
case "$arch" in
  arm64 | aarch64) cpu="arm64" ;;
  x86_64) cpu="x64" ;;
  *)
    echo "Unsupported architecture: $arch" >&2
    exit 1
    ;;
esac

tarball="node-${NODE_VERSION}-${platform}-${cpu}.tar.gz"
url="https://nodejs.org/dist/${NODE_VERSION}/${tarball}"
tmp="${TMPDIR:-/tmp}/${tarball}"

echo "Downloading $url"
curl -fsSL "$url" -o "$tmp"
rm -rf "$DEST"
mkdir -p "$TOOLS_DIR"
tar -xzf "$tmp" -C "$TOOLS_DIR"
mv "$TOOLS_DIR/node-${NODE_VERSION}-${platform}-${cpu}" "$DEST"
rm -f "$tmp"

echo "Installed $("$DEST/bin/node" -v) to $DEST"
echo "Activate with: source .tools/activate.sh"
