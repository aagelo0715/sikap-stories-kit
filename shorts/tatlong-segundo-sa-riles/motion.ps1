# Run from the repo root. The only supported delivery here is a 540 x 960 review copy.
param([switch]$PackageOnly)
$ErrorActionPreference='Stop'
$env:Path="$PWD\.venv\Scripts;$PWD\node_modules\@remotion\compositor-win32-x64-msvc;$env:Path"
$d='shorts/tatlong-segundo-sa-riles'
$o='out/riles/rev2'
function Assert-RilesSuccess([string]$Stage) {
  if ($LASTEXITCODE -ne 0) { throw "$Stage failed with exit code $LASTEXITCODE" }
}
if ((Get-Content -Raw "$d/shots_lock.json" | ConvertFrom-Json).shots.locked -contains $true) { throw 'Preserve locked clips and version the next preview.' }
New-Item -ItemType Directory -Force -Path $o | Out-Null
if (!$PackageOnly) {
  & .\node_modules\.bin\remotion.cmd render "$d/index.ts" TatlongSegundoSaRiles "$o/motion" --sequence --image-format=png --frames=0-1926 --scale=0.5 --gl=angle --concurrency=1 --timeout=120000 --overwrite > "$o/motion.log" 2>&1
  Assert-RilesSuccess 'Render'
}
foreach($task in 'checks','staging','continuity') {
  & .\node_modules\.bin\esbuild.cmd "$d/$task.ts" --bundle --platform=node "--outfile=$o/$task.cjs" --log-level=error
  Assert-RilesSuccess 'Build'
  node "$o/$task.cjs" > "$o/$task.log"
  Assert-RilesSuccess $task
}
ffmpeg -y -v error -framerate 30 -i "$o/motion/element-%04d.png" -c:v libx264 -crf 15 -preset veryfast -pix_fmt yuv420p -movflags +faststart "$o/clean.mp4"
Assert-RilesSuccess 'Clean encode'
python "$d/sound_preview.py"
Assert-RilesSuccess 'Mix'
python "$d/preview.py" --assemble --split
Assert-RilesSuccess 'Captioned encode'
node "$o/checks.cjs" --cache > "$o/geometry.log"
Assert-RilesSuccess 'Film evaluation'
python "$d/verify.py"
Assert-RilesSuccess 'Decode'
python checkers/look_check.py "$o/motion" --out "$o/look" --fps 30 > "$o/look.log" 2>&1
Get-Content "$o/look.log" -Tail 1
python checkers/flaw_scan.py "$o/clean.mp4" "$o/temporal" --meta "$o/flaw_meta.json" --print 12 > "$o/temporal.log" 2>&1
Get-Content "$o/temporal.log" -Tail 1
if($LASTEXITCODE -ne 0){Write-Warning 'Temporal scan failed. Review out/riles/rev2/temporal before any lock.'}
