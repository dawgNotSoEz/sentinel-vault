param([switch]$NoBrowser)
$ErrorActionPreference="Stop"
Add-Type -AssemblyName System.Security
Set-Location -LiteralPath $PSScriptRoot
$url = "http://127.0.0.1:3217"
function Test-VaultServer {
    try {
        $health = Invoke-RestMethod "$url/api/v1/health" -TimeoutSec 2
        return $health.service -eq "Sentinel Vault"
    } catch { return $false }
}
if (!(Test-VaultServer)) {
    & .\pg\bin\pg_ctl.exe -D data status | Out-Null
    if ($LASTEXITCODE -ne 0) {
        & .\pg\bin\pg_ctl.exe -D data -l postgres.log start
        if ($LASTEXITCODE -ne 0) { throw "PostgreSQL failed to start." }
    }
    . .\keys.ps1
    $backend = Get-Content .\backend.txt -Encoding UTF8
    $env:DATABASE_URL="postgresql+psycopg://vault_app:$(Read-VaultKey service)@127.0.0.1:55441/sentinel_vault"
    $env:JWT_SECRET_KEY=Read-VaultKey jwt
    $env:MASTER_KEY_HEX=Read-VaultKey master
    $env:APP_ENV="development"
    $env:FRONTEND_URL=$url
    $env:ALLOW_REGISTRATION="true"
    $python = Join-Path $backend ".venv\Scripts\python.exe"
    $proc = Start-Process -FilePath $python -ArgumentList ('"' + $PSScriptRoot + '\serve.py"') -WorkingDirectory $backend -WindowStyle Hidden -PassThru -RedirectStandardError "$PSScriptRoot\server.log"
    Remove-Item Env:DATABASE_URL,Env:JWT_SECRET_KEY,Env:MASTER_KEY_HEX
    for($i=0;$i -lt 12;$i++){
        if(Test-VaultServer){break}
        if($proc.HasExited){throw "Server failed to start. Check server.log."}
        Start-Sleep -Milliseconds 500
    }
    if (!(Test-VaultServer)){throw "Server unavailable."}
}
if (!$NoBrowser){Start-Process $url}
