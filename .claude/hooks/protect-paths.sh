#!/usr/bin/env bash
# PreToolUse hook — refuse edits to files that must not change by accident.
#
# Teaching points for the class:
#   * Hook input arrives as JSON on stdin, not as arguments.
#   * Exit code 2 is the ONLY code that blocks the tool call. Exit 1 is treated
#     as a non-blocking error and the edit goes through anyway.
#   * stderr on exit 2 is fed back to Claude, so write the message for the model:
#     say what to do instead, not just "denied".
set -euo pipefail

payload="$(cat)"
path="$(printf '%s' "$payload" | jq -r '.tool_input.file_path // .tool_input.path // empty')"

[[ -z "$path" ]] && exit 0

case "$path" in
  *.env|*.env.*|*/package-lock.json|*/node_modules/*)
    echo "Refusing to edit $path. Lockfiles and env files are managed outside Claude Code — ask a human, or run the package manager instead of hand-editing." >&2
    exit 2
    ;;
esac

exit 0
