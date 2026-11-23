#!/usr/bin/env bash
# Run as root on the staging VM after the standalone builds have finished.
set -euo pipefail
umask 077

incoming=${KYU_INCOMING:?Set KYU_INCOMING to the private incoming directory}
release=${KYU_RELEASE:?Set KYU_RELEASE to the reviewed release identifier}
[[ "$release" =~ ^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,79}$ ]]
[[ "$incoming" = /* && -d "$incoming" && ! -L "$incoming" ]]
test "$(id -u)" = 0
test -x /opt/kyu-staging/node/bin/node
for env in kyu coursebridge n8n; do
  test -f "$incoming/private/$env.env"
  test ! -L "$incoming/private/$env.env"
  install -m 0600 -o root -g root "$incoming/private/$env.env" "/etc/kyu/$env.env"
done

install_app() {
  local app=$1 source=$2 unit="kyu-app@$1.service"
  local base="/srv/kyu/$app" dest="/srv/kyu/$app/releases/$release"
  test -s "$source/server.js"
  if find "$source" -type f -name '.env*' -print -quit | grep -q .; then
    echo "Refusing environment file in $app release" >&2
    return 1
  fi
  install -d -m 0750 -g "kyu-$app" "$base" "$base/releases"
  if ! test -s "$dest/server.js"; then
    local staged
    staged=$(mktemp -d "$base/releases/.incoming.XXXXXXXX")
    cp -a "$source/." "$staged/"
    chown -hR "root:kyu-$app" "$staged"
    chmod -R g+rX,o-rwx "$staged"
    chmod 0750 "$staged"
    mv -T "$staged" "$dest"
  fi
  ln -sfn "releases/$release" "$base/current.new"
  mv -Tf "$base/current.new" "$base/current"
  systemctl enable "$unit"
  systemctl restart "$unit"
}

install -d -m 0755 /etc/systemd/system/kyu-app@.service.d /etc/systemd/system/kyu-n8n.service.d
install -m 0644 "$incoming/source/deploy/final-core/kyu-app@.service" /etc/systemd/system/
install -m 0644 "$incoming/source/deploy/final-core/kyu-n8n.service" /etc/systemd/system/
cat >/etc/systemd/system/kyu-app@.service.d/azure-staging.conf <<'UNIT'
[Service]
ExecStart=
ExecStart=/usr/bin/env NODE_ENV=production HOSTNAME=127.0.0.1 NEXT_TELEMETRY_DISABLED=1 /opt/kyu-staging/node/bin/node server.js
ProtectHome=yes
ProtectSystem=strict
UNIT
cat >/etc/systemd/system/kyu-n8n.service.d/azure-staging.conf <<'UNIT'
[Service]
ExecStart=
ExecStart=/usr/bin/env N8N_HOST=127.0.0.1 N8N_LISTEN_ADDRESS=127.0.0.1 N8N_PORT=5678 N8N_USER_FOLDER=/var/lib/kyu-n8n /opt/kyu-staging/node/bin/node /srv/kyu/n8n/node_modules/n8n/bin/n8n start
Environment=WEBHOOK_URL=http://127.0.0.1:5678/ HOME=/var/lib/kyu-n8n PATH=/opt/kyu-staging/node/bin:/usr/local/bin:/usr/bin N8N_BLOCK_ENV_ACCESS_IN_NODE=true
ProtectHome=yes
ProtectSystem=strict
UNIT
systemd-analyze verify /etc/systemd/system/kyu-app@.service /etc/systemd/system/kyu-n8n.service
systemctl daemon-reload
case "${KYU_ACTIVATE_APPS:-both}" in
  both)
    install_app kyu "$incoming/source/.next/standalone"
    install_app coursebridge "$incoming/source/coursebridge/.next/standalone"
    ;;
  kyu) install_app kyu "$incoming/source/.next/standalone" ;;
  coursebridge) install_app coursebridge "$incoming/source/coursebridge/.next/standalone" ;;
  *) echo 'Select both, kyu, or coursebridge' >&2; exit 1 ;;
esac

if [[ "${KYU_IMPORT_N8N:-0}" != 1 ]]; then
  echo 'Kyu and CourseBridge activated'
  exit 0
fi

n8nbin=/srv/kyu/n8n/node_modules/n8n/bin/n8n
test -s "$incoming/n8n-runtime/node_modules/n8n/bin/n8n"
if ! test -s "$n8nbin"; then
  install -d -m 0750 -g kyu-n8n /srv/kyu/n8n
  cp -a "$incoming/n8n-runtime/." /srv/kyu/n8n/
  chown -hR root:kyu-n8n /srv/kyu/n8n
  chmod -R g+rX,o-rwx /srv/kyu/n8n
fi

install -d -m 0700 -o kyu-n8n -g kyu-n8n /var/lib/kyu-n8n
marker=/var/lib/kyu-n8n/.kyu-workflow-imported
if ! test -e "$marker"; then
  systemctl stop kyu-n8n.service
  data=$(mktemp -d /var/lib/kyu-n8n/.import.XXXXXXXX)
  trap 'rm -f -- "$data/credentials.json" "$data/workflow.json"; rmdir -- "$data"' EXIT
  chown kyu-n8n:kyu-n8n "$data"
  for file in credentials.json workflow.json; do
    test ! -L "$incoming/private/$file"
    install -o kyu-n8n -g kyu-n8n -m 0600 "$incoming/private/$file" "$data/$file"
  done
  n8n_cli() {
    systemd-run --quiet --wait --pipe --collect -p User=kyu-n8n -p Group=kyu-n8n \
      -p EnvironmentFile=/etc/kyu/n8n.env --setenv=HOME=/var/lib/kyu-n8n \
      --setenv=N8N_USER_FOLDER=/var/lib/kyu-n8n /opt/kyu-staging/node/bin/node "$n8nbin" "$@"
  }
  n8n_cli import:credentials --input="$data/credentials.json"
  n8n_cli import:workflow --input="$data/workflow.json"
  workflowId=$(python3 -c 'import json,sys; rows=json.load(open(sys.argv[1])); assert len(rows)==1; print(rows[0]["id"])' "$data/workflow.json")
  [[ "$workflowId" =~ ^[A-Za-z0-9]+$ ]]
  n8n_cli publish:workflow --id="$workflowId"
  touch "$marker"
fi
systemctl enable kyu-n8n.service
systemctl restart kyu-n8n.service
echo 'Kyu, CourseBridge and n8n activated'
