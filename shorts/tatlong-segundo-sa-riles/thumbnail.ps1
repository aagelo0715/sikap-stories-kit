# From the workspace root. -TextOnly reuses the clean PNG with no WebGL scene.
param([switch]$TextOnly,[string]$Line1='3 SEGUNDO',[string]$Line2='NA LANG!')
$ErrorActionPreference='Stop'
$d='shorts/tatlong-segundo-sa-riles'
$t='out/thumbnail-qa'
$plate='out/thumbnail_clean_1080x1920.png'
$dest='out/thumbnail_vertical_1080x1920.png'
$cli='.\node_modules\.bin\remotion.cmd'
New-Item -ItemType Directory -Force -Path "$t/plate" | Out-Null
if(!$TextOnly){
  '{"clean":true}' | Set-Content -LiteralPath "$t/clean.json" -Encoding ascii
  & $cli still "$d/index.ts" TatlongSegundoThumbnail $plate --props="$t/clean.json" --gl=angle --concurrency=1 --timeout=120000 --log=verbose --overwrite > "$t/clean.log" 2>&1
  if($LASTEXITCODE){throw "Clean render failed. See $t/clean.log"}
}
Copy-Item -LiteralPath $plate -Destination "$t/plate/rescue.png" -Force
try{
  $props=@{plate='rescue.png';line1=$Line1;line2=$Line2;clean=$false} | ConvertTo-Json
  [IO.File]::WriteAllText("$PWD/$t/title.json",$props,[Text.UTF8Encoding]::new($false))
  & $cli still "$d/index.ts" TatlongSegundoThumbnail $dest --props="$t/title.json" --public-dir="$t/plate" --gl=angle --concurrency=1 --timeout=120000 --log=verbose --overwrite > "$t/title.log" 2>&1
  if($LASTEXITCODE){throw "Title render failed. See $t/title.log"}
  if(Select-String -Path "$t/title.log" -Pattern 'POSTER GATE' -Quiet){throw 'Unexpected 3D scene in title pass'}
}finally{
  Remove-Item -LiteralPath "$t/plate/rescue.png" -Force
}
foreach($name in 'clean','vertical'){
  $folder="$t/$name"
  New-Item -ItemType Directory -Force -Path "$folder/input" | Out-Null
  Copy-Item -LiteralPath "out/thumbnail_${name}_1080x1920.png" -Destination "$folder/input/f_0000.png" -Force
  try{
    & .\.venv\Scripts\python.exe checkers/look_check.py "$folder/input" --fps 1 --out $folder --max-white 0.35 --max-black 0.03
    if($LASTEXITCODE){throw "Look check failed for $name"}
  }finally{
    Remove-Item -LiteralPath "$folder/input/f_0000.png" -Force
  }
}
& .\.venv\Scripts\python.exe checkers/thumbnail_check.py
if($LASTEXITCODE){throw "Review thumbnail-qa/result.json and look reports"}
