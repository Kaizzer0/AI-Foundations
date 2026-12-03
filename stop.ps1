$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath $PSScriptRoot).Path
. (Join-Path $root 'scripts/runtime.ps1')
Push-Location -LiteralPath $root
try {
    if ((Get-Location).Path -ne $root) { throw 'Unexpected working directory' }
    $statePath = Join-Path $root 'logs/backend/servers.json'
    if (-not (Test-Path -LiteralPath $statePath)) { Write-Host 'No demo services are recorded.'; return }
    $state = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
    foreach ($record in $state.processes) { Stop-DemoProcess $record }
    Remove-Item -LiteralPath $statePath
    Write-Host 'Demo services stopped.'
} finally {
    Pop-Location
}
