#!/usr/bin/env bash
# Extracts every external URL from the site's source and reports non-OK responses.
#
# Dead links in teaching material cost more than missing ones — a student who
# hits a 404 stops trusting the rest of the page. Run this before teaching from
# the site, not just before shipping it.
#
#   ./scripts/check-links.sh
#
# Written for macOS bash 3.2, so no mapfile and no associative arrays.
set -uo pipefail

ROOT="${1:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
LIST=$(mktemp)

grep -rhoE 'https://[^ )>"'"'"'`,]+' "$ROOT/src" \
  | sed 's/[.,;:]$//' \
  | grep -vE 'example\.com|\.example/|localhost|schemastore\.org|YOUR_TOKEN|acme|\$\{|\*' \
  | grep -vE 'mcp\.(sentry|stripe|slack|notion|asana|atlassian)|api\.githubcopilot\.com' \
  | grep -vE '^https://(<|$)|</code' \
  | sort -u > "$LIST"

total=$(wc -l < "$LIST" | tr -d ' ')
echo "Checking $total unique external URLs..."

fail=0
while IFS= read -r u; do
  [ -z "$u" ] && continue
  code=$(curl -sS -o /dev/null -w '%{http_code}' -L --max-time 20 \
    -A 'Mozilla/5.0 (compatible; link-check)' "$u" 2>/dev/null || echo 000)
  case "$code" in
    # 401/403/405/429/999 mean the host answered but refused or throttled a bot,
    # which tells us the URL resolves. Only silence and 4xx/5xx-not-found matter.
    200|301|302|303|307|308|401|403|405|429|999) ;;
    *) echo "  [$code] $u"; fail=$((fail + 1)) ;;
  esac
done < "$LIST"

rm -f "$LIST"
echo "---"
if [ "$fail" -eq 0 ]; then
  echo "All links resolve."
else
  echo "$fail link(s) need attention."
  exit 1
fi
