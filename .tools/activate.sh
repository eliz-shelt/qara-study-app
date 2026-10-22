#!/usr/bin/env sh
# Usage: source .tools/activate.sh
# Puts this repo's Node and npm on PATH for the current shell only.

if [ -n "${ZSH_VERSION:-}" ]; then
  _qara_tools_dir="$(CDPATH= cd -- "$(dirname "${(%):-%N}")" && pwd)"
elif [ -n "${BASH_VERSION:-}" ]; then
  _qara_tools_dir="$(CDPATH= cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
else
  echo "Source this file from bash or zsh." >&2
  return 1 2>/dev/null || exit 1
fi

if [ ! -x "$_qara_tools_dir/node/bin/node" ]; then
  echo "Node is not installed in this repo. Run: .tools/setup-node.sh" >&2
  unset _qara_tools_dir
  return 1 2>/dev/null || exit 1
fi

# Drop a previous activation so PATH does not grow on repeated source.
if [ -n "${QARA_NODE_BIN:-}" ]; then
  PATH="$(printf '%s' "$PATH" | sed -e "s#${QARA_NODE_BIN}:##g" -e "s#:${QARA_NODE_BIN}##g")"
fi

export QARA_NODE_BIN="$_qara_tools_dir/node/bin"
export PATH="$QARA_NODE_BIN:$PATH"
unset _qara_tools_dir

echo "Using Node $(node -v) from $QARA_NODE_BIN"
