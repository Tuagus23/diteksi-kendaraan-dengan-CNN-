param([switch]$BaselineOnly)

$ErrorActionPreference = 'Stop'
$state = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Lajur'
$runner = Join-Path $state 'retraining-venv/Scripts/python.exe'
if (-not (Test-Path -LiteralPath $runner)) {
    throw 'Python untuk pelatihan Lajur belum tersedia.'
}

$lock = [Threading.Mutex]::new($false, 'Local\LajurApprovedPhotoRetraining')
$hasLock = $false
try {
    try { $hasLock = $lock.WaitOne(0) }
    catch [Threading.AbandonedMutexException] { $hasLock = $true }
    if (-not $hasLock) {
        Write-Output 'Pekerjaan pelatihan Lajur sedang berjalan.'
        exit 0
    }

    $arguments = @()
    if ($BaselineOnly) {
        $arguments += '--baseline-only'
    } else {
        $credentialFile = Join-Path $state 'retraining.credentials.json'
        if (-not (Test-Path -LiteralPath $credentialFile)) {
            throw 'Kredensial lokal Neon dan Blob untuk pelatihan belum tersedia.'
        }
        $credentials = Get-Content -LiteralPath $credentialFile -Raw | ConvertFrom-Json
        foreach ($name in @('DATABASE_URL', 'BLOB_READ_WRITE_TOKEN')) {
            $protected = ConvertTo-SecureString $credentials.$name
            $plain = ([pscredential]::new('Lajur', $protected)).GetNetworkCredential().Password
            [Environment]::SetEnvironmentVariable($name, $plain, 'Process')
        }
    }

    & $runner (Join-Path $PSScriptRoot 'retrain_approved.py') @arguments
    exit $LASTEXITCODE
} finally {
    foreach ($name in @('DATABASE_URL', 'BLOB_READ_WRITE_TOKEN')) {
        [Environment]::SetEnvironmentVariable($name, $null, 'Process')
    }
    if ($hasLock) { $lock.ReleaseMutex() }
    $lock.Dispose()
}
