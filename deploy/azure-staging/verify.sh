#!/usr/bin/env bash
set -euo pipefail

for unit in kyu-app@kyu.service kyu-app@coursebridge.service kyu-n8n.service; do
  systemctl is-active "$unit"
done

for port in 3445 3555 5678; do
  ss -H -lnt "sport = :$port" | awk -v expected="127.0.0.1:$port" '
    $4 == expected { matching++ }
    $4 != expected { unexpected++ }
    END { exit (matching == 1 && unexpected == 0 ? 0 : 1) }
  '
  printf 'Loopback listener verified on port %s\n' "$port"
done

curl -fsS --max-time 8 http://127.0.0.1:3445/api/health
printf '\n'
curl -fsS --max-time 8 http://127.0.0.1:3555/api/health
printf '\n'
curl -fsS --max-time 8 http://127.0.0.1:5678/healthz/readiness
printf '\n'

reject_unauthorized() {
  local actual
  actual=$(curl -sS --max-time 8 -o /dev/null -w '%{http_code}' \
    -H 'Content-Type: application/json' --data '{}' "$1")
  case "$actual" in
    401|403) printf 'Unauthorized request rejected (%s)\n' "$actual" ;;
    *) printf 'Expected auth rejection, received %s\n' "$actual" >&2; return 1 ;;
  esac
}

reject_unauthorized http://127.0.0.1:3445/api/ai/chat
reject_unauthorized http://127.0.0.1:5678/webhook/kyu-study-local
reject_unauthorized http://127.0.0.1:5678/webhook/kyu-nvidia-local

free -m
df -h /srv/kyu
