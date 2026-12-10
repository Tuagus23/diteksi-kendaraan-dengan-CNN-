$ErrorActionPreference = 'Stop'
$state = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Lajur'
$secret = Get-Content -LiteralPath (Join-Path $state 'web-admin.key') -Raw | ConvertTo-SecureString
$key = ([pscredential]::new('Lajur', $secret)).GetNetworkCredential().Password
Set-Clipboard -Value $key
Start-Process 'https://lajur-deteksi-kendaraan.vercel.app/eksperimen#latih-ulang'
