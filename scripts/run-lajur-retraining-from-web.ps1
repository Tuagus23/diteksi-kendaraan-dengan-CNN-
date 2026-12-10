param([Parameter(Mandatory)][string]$LaunchUri)

$ErrorActionPreference = 'Stop'
if ($LaunchUri -cnotmatch '^lajur-retrain://start/[a-f0-9-]{36}/[0-9]{10}/[a-f0-9]{64}/?$') {
    exit 1
}
$root = Split-Path -Parent $PSScriptRoot
$local = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Lajur'
$log = Join-Path $root 'artifacts/retraining/web-worker.log'
[void][IO.Directory]::CreateDirectory((Split-Path -Parent $log))

try {
    $credentials = Get-Content -LiteralPath (Join-Path $local 'retraining.credentials.json') -Raw | ConvertFrom-Json
    foreach ($name in @('DATABASE_URL', 'BLOB_READ_WRITE_TOKEN')) {
        $secret = ConvertTo-SecureString $credentials.$name
        [Environment]::SetEnvironmentVariable($name, ([pscredential]::new('Lajur', $secret)).GetNetworkCredential().Password, 'Process')
    }
    $key = Get-Content -LiteralPath (Join-Path $local 'web-admin.key') -Raw | ConvertTo-SecureString
    $env:LAJUR_RETRAIN_ADMIN_KEY = ([pscredential]::new('Lajur', $key)).GetNetworkCredential().Password
    & node (Join-Path $root 'web/scripts/run-retraining-ticket.mjs') $LaunchUri $root (Join-Path $PSHOME 'pwsh.exe') *>> $log
    exit $LASTEXITCODE
} catch {
    'Gagal membuka kredensial lokal atau menjalankan launcher.' | Add-Content -LiteralPath $log
    exit 1
} finally {
    foreach ($name in @('DATABASE_URL', 'BLOB_READ_WRITE_TOKEN', 'LAJUR_RETRAIN_ADMIN_KEY')) {
        [Environment]::SetEnvironmentVariable($name, $null, 'Process')
    }
}
