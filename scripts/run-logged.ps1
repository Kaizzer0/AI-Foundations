param(
    [Parameter(Mandatory)][string]$Log,
    [Parameter(Mandatory)][string]$Executable,
    [string[]]$Arguments = @(),
    [string]$Directory = '.'
)
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$location = (Resolve-Path (Join-Path $root $Directory)).Path
$prefix = $root + [IO.Path]::DirectorySeparatorChar
if ($location -ne $root -and -not $location.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)) { throw 'Directory is outside the project' }
$target = [IO.Path]::GetFullPath((Join-Path $root $Log))
if (-not $target.StartsWith((Join-Path $root 'logs') + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Log must be inside logs/' }
$stamp = [DateTimeOffset]::UtcNow.ToOffset([TimeSpan]::FromHours(7)).ToString('yyyyMMdd-HHmmss-fff')
$target = Join-Path (Split-Path $target) "$stamp-$(Split-Path -Leaf $target)"
New-Item -ItemType Directory -Force -Path (Split-Path $target) | Out-Null
$encoding = [Text.UTF8Encoding]::new($false)
$stream = [IO.StreamWriter]::new($target, $false, $encoding)
$stream.AutoFlush = $true
$priorEncoding = [Console]::OutputEncoding
[Console]::OutputEncoding = $encoding
$code = 1
Push-Location -LiteralPath $location
try {
    $ErrorActionPreference = 'Continue'
    & $Executable @Arguments 2>&1 | ForEach-Object {
        $stream.WriteLine($_.ToString())
        Write-Host $_
    }
    $code = $LASTEXITCODE
} finally {
    $stream.Dispose()
    [Console]::OutputEncoding = $priorEncoding
    Pop-Location
    [IO.File]::AppendAllText((Join-Path $root 'logs/COMMAND_HISTORY.log'), "$stamp ICT | $location | $Executable $($Arguments -join ' ') | $code | $target" + [Environment]::NewLine, $encoding)
}
exit $code
