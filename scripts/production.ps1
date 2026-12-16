# Dot-source from PowerShell to set up this session for production.
$productionRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $productionRoot
$env:Path = "$productionRoot\.venv\Scripts;$productionRoot\node_modules\.bin;$env:Path"
$library = Join-Path (Split-Path -Parent $productionRoot) 'sfx_library'
if (Test-Path -LiteralPath "$library\index.json") { $env:SFX_LIB = $library }
# Webpack reserves the exclamation mark in some sandbox temp paths.
if ($env:TEMP -like '*!*' -or $env:TMP -like '*!*') {
    $env:TEMP = (New-Item -ItemType Directory -Force -Path "$productionRoot\out\tmp").FullName
    $env:TMP = $env:TEMP
}
