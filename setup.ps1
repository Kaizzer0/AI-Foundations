param([switch]$Cuda, [switch]$SkipTorch)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath $PSScriptRoot).Path
Push-Location -LiteralPath $root
try {
    if ((Get-Location).Path -ne $root) { throw 'Unexpected working directory' }
    $env:PIP_CACHE_DIR = Join-Path $root '.pip-cache'
    $env:npm_config_cache = Join-Path $root '.npm-cache'
    $env:PYTHONUTF8 = '1'
    $log = Join-Path $root 'scripts/run-logged.ps1'
    $py = Join-Path $root '.venv/Scripts/python.exe'
    if (-not (Test-Path -LiteralPath $py)) {
        $projectPython = Join-Path $root '.runtime/python312/tools/python.exe'
        $basePython = if (Test-Path -LiteralPath $projectPython) { $projectPython } else { (Get-Command python.exe).Source }
        & $basePython -c "import sys; assert sys.platform == 'win32' and sys.version_info[:2] == (3,12), 'Use native Windows Python 3.12'"
        if ($LASTEXITCODE) { throw 'A native Windows Python 3.12 installation is required.' }
        & $log -Log logs/installation/venv.log -Executable $basePython -Arguments @('-m','venv','.venv')
        if ($LASTEXITCODE) { throw 'Failed to create Python environment.' }
    }
    & $py -c "import fastapi, uvicorn, osmium, pandas, plotly, PIL, httpx, pytest" 2>$null
    if ($LASTEXITCODE) {
        & $log -Log logs/installation/setup-pip.log -Executable $py -Arguments @('-m','pip','install','-r','backend/requirements.txt')
        if ($LASTEXITCODE) { throw 'Python dependency installation failed.' }
    }
    if (-not $SkipTorch) {
        & $py -c "import torch, torchvision; assert torch.__version__.split('+')[0] == '2.8.0' and torchvision.__version__.split('+')[0] == '0.23.0'" 2>$null
        if ($LASTEXITCODE) {
            $index = if ($Cuda) { 'cu126' } else { 'cpu' }
            & $log -Log logs/installation/setup-torch.log -Executable $py -Arguments @('-m','pip','install','torch==2.8.0','torchvision==0.23.0','--index-url',"https://download.pytorch.org/whl/$index")
            if ($LASTEXITCODE) { throw 'PyTorch installation failed.' }
        }
    }
    if (-not (Test-Path -LiteralPath 'frontend/node_modules/vite/bin/vite.js')) {
        & $log -Log logs/installation/setup-npm.log -Executable npm.cmd -Arguments @('ci','--no-audit','--no-fund') -Directory frontend
        if ($LASTEXITCODE) { throw 'Frontend dependency installation failed.' }
    }
    if ((Test-Path -LiteralPath 'reports/Bao_cao_tong_ket_AI.docx') -and -not (Test-Path -LiteralPath 'assets/sample-images/samples.json')) {
        & $log -Log logs/installation/report-assets.log -Executable $py -Arguments @('scripts/inspect_report.py')
        if ($LASTEXITCODE) { throw 'Report image extraction failed.' }
        & $log -Log logs/food-classification/crops.log -Executable $py -Arguments @('projects/food-classification/crop_samples.py')
        if ($LASTEXITCODE) { throw 'Sample crop generation failed.' }
    }
    if (-not (Test-Path -LiteralPath 'frontend/dist/index.html')) {
        & $log -Log logs/frontend/build.log -Executable npm.cmd -Arguments @('run','build') -Directory frontend
        if ($LASTEXITCODE) { throw 'Frontend build failed.' }
    }
    Write-Host 'Dependencies are ready. Run .\start.ps1 in the project.'
} finally {
    Pop-Location
}
