function Get-DemoProcess {
    param($Record)
    $process = Get-Process -Id $Record.id -ErrorAction SilentlyContinue
    if ($process -and $process.StartTime.ToUniversalTime().Ticks -eq [long]$Record.startTicks) { return $process }
}

function Stop-DemoProcess {
    param($Record)
    $process = Get-DemoProcess $Record
    if ($process) {
        taskkill.exe /PID $process.Id /T /F | Out-Null
        if ($LASTEXITCODE -ne 0 -and (Get-DemoProcess $Record)) { throw "Could not stop owned process $($process.Id)." }
    }
}

function Get-DemoPort {
    param([int]$Preferred)
    foreach ($port in $Preferred..($Preferred + 30)) {
        $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $port)
        try { $listener.Start(); return $port }
        catch [System.Net.Sockets.SocketException] { continue }
        finally { $listener.Stop() }
    }
    throw "No available port near $Preferred."
}

function Wait-DemoHttp {
    param([string]$Url, $Process)
    $deadline = (Get-Date).AddSeconds(35)
    do {
        if ($Process.HasExited) { throw "Service exited: $Url" }
        try {
            $reply = Invoke-WebRequest -UseBasicParsing -Uri $Url -TimeoutSec 3
            if ($reply.StatusCode -eq 200) { return $reply }
        } catch {
            Start-Sleep -Milliseconds 300
        }
    } while ((Get-Date) -lt $deadline)
    throw "Service did not respond: $Url"
}
