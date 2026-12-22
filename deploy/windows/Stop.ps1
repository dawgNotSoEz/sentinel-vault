Set-Location -LiteralPath $PSScriptRoot
if(Test-Path server.pid){
    New-Item -ItemType File -Path stop.request -Force | Out-Null
    for($i=0;$i -lt 30 -and (Test-Path server.pid);$i++){Start-Sleep -Milliseconds 500}
    if(Test-Path server.pid){throw "Server did not shut down. PostgreSQL is still running."}
}
& .\pg\bin\pg_ctl.exe -D data stop -m fast
