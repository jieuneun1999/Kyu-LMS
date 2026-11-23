#!/usr/bin/env bash
# Run as an unprivileged operator on the 4 GiB staging VM.
set -euo pipefail
umask 077

incoming=${KYU_INCOMING:?Set KYU_INCOMING to the private incoming directory}
test -d "$incoming/source"
test -r "$incoming/public-build.env"
exec 9>"$incoming/build.lock"
flock -n 9
export PATH="/opt/kyu-staging/node/bin:$incoming/tooling/node_modules/.bin:$PATH"
export CI=true NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=1750

npm install --prefix "$incoming/tooling" --no-audit --no-fund --save-exact pnpm@12.16.1
node --version
pnpm --version

# The inputs are public build-time values prepared by the release operator.
set -a
. "$incoming/public-build.env"
set +a

for app in "$incoming/source" "$incoming/source/coursebridge"; do
  cd "$app"
  # Limit compiler workers without changing the application runtime.
  if ! grep -Fq 'experimental: { cpus: 1, webpackMemoryOptimizations: true },' next.config.ts; then
    sed -i '/^const nextConfig: NextConfig = {/a\  experimental: { cpus: 1, webpackMemoryOptimizations: true },' next.config.ts
  fi
  if ! test -e pnpm-workspace.yaml; then
    cat > pnpm-workspace.yaml <<'POLICY'
allowBuilds:
  '@embedded-postgres/linux-x64': false
  esbuild: false
  unrs-resolver: false
  workerd: false
POLICY
  fi
  pnpm install --frozen-lockfile --network-concurrency=6 --child-concurrency=1
  pnpm run build
  trace=.next/standalone
  runtime=$trace
  if ! test -s "$trace/server.js"; then
    name=${app##*/}
    runtime=$trace/$name
    test -s "$runtime/server.js"
    ln -s "$name/server.js" "$trace/server.js"
    if test -d "$runtime/supabase"; then ln -s "$name/supabase" "$trace/supabase"; fi
  fi
  cp -a .next/static "$runtime/.next/"
  if test -d public; then cp -a public "$runtime/"; fi
  if find "$trace" -name '.env*' -print -quit | grep -q .; then
    echo 'Standalone release contains an environment file' >&2
    exit 1
  fi
  printf '%s BUILD_OK\n' "${app##*/}"
done

printf 'APP_BUILDS_READY\n'
npm install --prefix "$incoming/n8n-runtime" --no-audit --no-fund --omit=dev --save-exact n8n@2.22.6
printf 'RUNTIMES_READY\n'
