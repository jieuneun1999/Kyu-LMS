$ErrorActionPreference = 'Stop'
$cli = Join-Path $env:APPDATA 'npm/node_modules/n8n/bin/n8n'
if (-not (Test-Path -LiteralPath $cli)) { throw 'The existing local n8n installation was not found.' }
$existing = Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
    Where-Object { $_.CommandLine -and $_.CommandLine.Replace('\', '/').Contains($cli.Replace('\', '/')) }
$listener = Get-NetTCPConnection -State Listen -LocalPort 5678 -ErrorAction SilentlyContinue
if ($listener | Where-Object { $_.LocalAddress -notin @('127.0.0.1', '::1') }) {
    throw 'Port 5678 is listening outside loopback. Verify the existing n8n process and restart it safely before local acceptance.'
}
if ($existing -or $listener) {
    Write-Output 'n8n is already running or starting. Check http://127.0.0.1:5678/healthz/readiness before retrying.'
    exit 0
}
$logs = Join-Path $PSScriptRoot '../docs/evidence/local/m-ai/gemini'
New-Item -ItemType Directory -Path $logs -Force | Out-Null
$previousPreference = $env:NODEJS_PREFER_IPV4
$previousListenAddress = $env:N8N_LISTEN_ADDRESS
try {
    # n8n disables address-family fallback; this host cannot reach NVIDIA over IPv6.
    $env:NODEJS_PREFER_IPV4 = 'true'
    $env:N8N_LISTEN_ADDRESS = '127.0.0.1'
    $worker = Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList ('"{0}"' -f $cli),'start' -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $logs 'n8n.stdout.log') -RedirectStandardError (Join-Path $logs 'n8n.stderr.log')
    Write-Output "Started n8n with IPv4 preference, PID $($worker.Id). Wait for readiness; startup can take several minutes."
} finally {
    $env:NODEJS_PREFER_IPV4 = $previousPreference
    $env:N8N_LISTEN_ADDRESS = $previousListenAddress
}
