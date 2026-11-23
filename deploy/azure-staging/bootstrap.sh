#!/usr/bin/env bash
set -euo pipefail
umask 022

test "$(id -u)" = 0
test "$(uname -m)" = x86_64
root=/opt/kyu-staging
install -d -m 0755 "$root" /srv/kyu
install -d -m 0700 /etc/kyu

for account in kyu-kyu kyu-coursebridge kyu-n8n; do
  getent passwd "$account" >/dev/null || useradd --system --user-group \
    --shell /usr/sbin/nologin --home-dir /nonexistent "$account"
done

if ! test -x "$root/node/bin/node"; then
  scratch=$(mktemp -d)
  trap 'rm -f -- "$scratch/SHASUMS256.txt" "$scratch"/node-v22.*-linux-x64.tar.xz; rmdir -- "$scratch"' EXIT
  cd "$scratch"
  upstream=https://nodejs.org/dist/latest-v22.x
  curl --proto '=https' --tlsv1.2 -fsS --retry 2 --max-time 45 "$upstream/SHASUMS256.txt" -o SHASUMS256.txt
  package=$(awk '$2 ~ /^node-v22\.[0-9]+\.[0-9]+-linux-x64\.tar\.xz$/ {print $2}' SHASUMS256.txt)
  [[ "$package" =~ ^node-v22\.[0-9]+\.[0-9]+-linux-x64\.tar\.xz$ ]]
  curl --proto '=https' --tlsv1.2 -fsS --retry 2 --max-time 120 "$upstream/$package" -o "$package"
  awk -v package="$package" '$2 == package' SHASUMS256.txt | sha256sum -c -
  install -d -m 0755 "$root/node"
  tar -xJf "$package" --strip-components=1 -C "$root/node"
fi

"$root/node/bin/node" --version
if ! command -v ffmpeg >/dev/null; then
  DEBIAN_FRONTEND=noninteractive apt-get -o DPkg::Lock::Timeout=90 update -qq
  DEBIAN_FRONTEND=noninteractive apt-get -o DPkg::Lock::Timeout=90 install -y --no-install-recommends ffmpeg
fi
ffmpeg -version | sed -n '1p'
