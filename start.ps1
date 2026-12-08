$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath $PSScriptRoot).Path
. (Join-Path $root 'scripts/runtime.ps1')
Push-Location -LiteralPath $root
$created = @()
$priorTemp = $env:TEMP
$priorTmp = $env:TMP
try {
    if ((Get-Location).Path -ne $root) { throw 'Unexpected working directory' }
    $stateDir = Join-Path $root 'logs/backend'
    New-Item -ItemType Directory -Force -Path $stateDir,logs/backend,logs/frontend | Out-Null
    $statePath = Join-Path $stateDir 'servers.json'
    if (Test-Path -LiteralPath $statePath) {
        $old = Get-Content -Raw -LiteralPath $statePath | ConvertFrom-Json
        $active = @($old.processes | Where-Object { Get-DemoProcess $_ })
        $loopback = '^http://127\.0\.0\.1:\d+$'
        if ($old.backend -match $loopback -and $old.frontend -match $loopback) {
            try {
                $backendHealth = Invoke-RestMethod -Uri "$($old.backend)/api/health" -TimeoutSec 5
                $frontendHealth = Invoke-RestMethod -Uri "$($old.frontend)/api/health" -TimeoutSec 5
                $page = Invoke-WebRequest -UseBasicParsing -Uri $old.frontend -TimeoutSec 5
                $modules = @('food', 'route', 'logic')
                $invalidModules = @($modules | Where-Object {
                    $backendHealth.$_.ready -isnot [bool] -or $frontendHealth.$_.ready -isnot [bool]
                })
                if ($backendHealth.status -eq 'ok' -and $frontendHealth.status -eq 'ok' -and
                    $page.Content -match '<title>[^<]*CT223H</title>' -and $invalidModules.Count -eq 0) {
                    Write-Host "Website: $($old.frontend)  Backend: $($old.backend)"
                    return
                }
            } catch {
                Write-Warning 'Could not verify the recorded demo endpoints.'
            }
        }
        if ($active.Count -gt 0) { Write-Warning 'Restarting the recorded demo services.' }
        $active | ForEach-Object { Stop-DemoProcess $_ }
    }
    $py = Join-Path $root '.venv/Scripts/python.exe'
    $node = (Get-Command node.exe).Source
    if (-not (Test-Path -LiteralPath $py) -or -not (Test-Path -LiteralPath 'frontend/node_modules/vite/bin/vite.js')) {
        throw 'Run .\setup.ps1 before starting the demo.'
    }
    if (-not (Test-Path -LiteralPath 'frontend/dist/index.html')) {
        & (Join-Path $root 'scripts/run-logged.ps1') -Log logs/frontend/build.log -Executable npm.cmd -Arguments @('run','build') -Directory frontend
        if ($LASTEXITCODE) { throw 'Frontend build failed.' }
    }
    $required = @('projects/route-planning/submission.py','projects/route-planning/data/stanford.pbf','projects/logic/logic.py','backend/logic_service.py')
    foreach ($file in $required) {
        if (-not (Test-Path -LiteralPath $file)) { throw "Local course resource missing: $file. See docs/DATA_SOURCES.md." }
    }
    $apiPort = Get-DemoPort 8000
    $webPort = Get-DemoPort 5173
    $apiUrl = "http://127.0.0.1:$apiPort"
    $webUrl = "http://127.0.0.1:$webPort"
    $stamp = [DateTimeOffset]::UtcNow.ToOffset([TimeSpan]::FromHours(7)).ToString('yyyyMMdd-HHmmss-fff')
    $env:DEMO_API_ORIGIN = $apiUrl
    $env:PYTHONUTF8 = '1'
    $temp = Join-Path $stateDir 'tmp'
    New-Item -ItemType Directory -Force $temp | Out-Null
    $env:TEMP = $temp
    $env:TMP = $temp
    $backend = Start-Process -FilePath $py -ArgumentList @('-m','uvicorn','backend.main:app','--host','127.0.0.1','--port',"$apiPort",'--limit-concurrency','24') -WorkingDirectory $root -WindowStyle Hidden -PassThru -RedirectStandardOutput "$root/logs/backend/$stamp-stdout.log" -RedirectStandardError "$root/logs/backend/$stamp-stderr.log"
    $created += @{ id = $backend.Id; startTicks = $backend.StartTime.ToUniversalTime().Ticks; service = 'uvicorn' }
    $health = Wait-DemoHttp "$apiUrl/api/health" $backend
    $frontend = Start-Process -FilePath $node -ArgumentList @('node_modules/vite/bin/vite.js','preview','--configLoader','runner','--port',"$webPort") -WorkingDirectory (Join-Path $root 'frontend') -WindowStyle Hidden -PassThru -RedirectStandardOutput "$root/logs/frontend/$stamp-stdout.log" -RedirectStandardError "$root/logs/frontend/$stamp-stderr.log"
    $created += @{ id = $frontend.Id; startTicks = $frontend.StartTime.ToUniversalTime().Ticks; service = 'vite' }
    $null = Wait-DemoHttp $webUrl $frontend
    $state = @{ frontend = $webUrl; backend = $apiUrl; processes = $created }
    [IO.File]::WriteAllText($statePath, ($state | ConvertTo-Json -Depth 5), [Text.UTF8Encoding]::new($false))
    [IO.File]::AppendAllText((Join-Path $root 'logs/COMMAND_HISTORY.log'), "$stamp ICT | $root | start.ps1 | 0 | $statePath" + [Environment]::NewLine, [Text.UTF8Encoding]::new($false))
    Write-Host "Website: $webUrl"
    Write-Host "Backend: $apiUrl"
    Write-Host ([Text.Encoding]::UTF8.GetString($health.RawContentStream.ToArray()))
} catch {
    $created | ForEach-Object { Stop-DemoProcess $_ }
    throw
} finally {
    $env:TEMP = $priorTemp
    $env:TMP = $priorTmp
    Pop-Location
}
