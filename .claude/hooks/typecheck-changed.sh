#!/usr/bin/env bash
# PostToolUse hook — typecheck after any edit to a TypeScript file.
#
# Teaching points:
#   * PostToolUse runs after the tool succeeded, so this cannot prevent the edit.
#     What it does is put the compiler's opinion in front of Claude immediately,
#     which is usually enough for it to fix the mistake in the same turn.
#   * Exit 2 here feeds stderr back to Claude as something to act on.
#   * Keep it fast. A hook that adds 30s to every edit will get disabled.
set -uo pipefail

payload="$(cat)"
path="$(printf '%s' "$payload" | jq -r '.tool_input.file_path // empty')"

case "$path" in
  *.ts|*.tsx) ;;
  *) exit 0 ;;
esac

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

if ! out="$(npx tsc --noEmit 2>&1)"; then
  echo "tsc failed after editing $path:" >&2
  printf '%s\n' "$out" | head -40 >&2
  exit 2
fi

exit 0
