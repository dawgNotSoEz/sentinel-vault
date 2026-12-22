function Read-VaultKey([string]$Name) {
    $raw = [IO.File]::ReadAllBytes((Join-Path $PSScriptRoot "$Name.key"))
    $clear = [Security.Cryptography.ProtectedData]::Unprotect($raw,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
    return [Text.Encoding]::UTF8.GetString($clear)
}
