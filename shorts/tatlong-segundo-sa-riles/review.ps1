# Run from the repository root. This command only renders the Stop 3 set views.
param([switch]$PackageOnly)
$ErrorActionPreference = 'Stop'
$base = Join-Path $PWD 'out/riles'
$frames = Join-Path $base 'stop3'
$delivery = Join-Path $base 'review'
New-Item -ItemType Directory -Force -Path $frames,$delivery | Out-Null
$labels = 'Mang Ben','Harang','Tawiran','Tren 721','Sa kabilang panig','Stroller','Tindahan','Riles','Gulong'
$files = @()
for($i=0;$i -lt $labels.Count;$i++){
  $path = Join-Path $frames "$i.png"
  if(!$PackageOnly){
    & .\node_modules\.bin\remotion.cmd still "$PSScriptRoot/index.ts" RilesStop3 $path "--frame=$i" --scale=0.5 --gl=angle --concurrency=1 --timeout=120000 --log=verbose > "$frames/$i.log" 2>&1
    if($LASTEXITCODE){throw "Render failed for $i"}
  }
  $log = Get-Content -Raw "$frames/$i.log"
  if($log -notmatch 'SET CHECK' -or $log -match '\[FAIL\]|THREE.WebGLProgram: Shader Error|SwiftShader Device'){throw "Inspect $frames/$i.log"}
  $letters = 'ABCDEFGHI'
  $name = $letters[$i].ToString() + '-' + $labels[$i].Replace(' ','-') + '.png'
  Copy-Item -LiteralPath $path -Destination "$delivery/$name"
  $files += "$delivery/$name"
}
& .\.venv\Scripts\python.exe checkers/look_check.py $frames --out "$base/qa" --fps 1
if($LASTEXITCODE){throw 'Still QA failed'}
Add-Type -AssemblyName System.Drawing
$board = [Drawing.Bitmap]::new(1176,2250)
$g=[Drawing.Graphics]::FromImage($board)
$g.Clear([Drawing.Color]::FromArgb(25,21,28))
$g.InterpolationMode='HighQualityBicubic'
$g.TextRenderingHint='AntiAliasGridFit'
$paper=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(255,235,203))
$gold=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(255,169,72))
$title=[Drawing.Font]::new('Segoe UI',30,[Drawing.FontStyle]::Bold)
$small=[Drawing.Font]::new('Segoe UI',13,[Drawing.FontStyle]::Bold)
$g.DrawString('SIKAP STORIES     /     STOP 03                                    SET REVIEW      +      540 x 960',$small,$gold,32,19)
$g.DrawString('Tatlong Segundo sa Riles',$title,$paper,30,46)
for($i=0;$i -lt $files.Count;$i++){
  $x=[int](32+376*($i%3))
  $y=[int](119+704*[math]::Floor($i/3))
  $img=[Drawing.Image]::FromFile($files[$i])
  if($img.Width -ne 540 -or $img.Height -ne 960){throw "Bad dimensions for $i"}
  $g.DrawImage($img,$x,$y,360,640)
  $img.Dispose()
  $g.DrawString($letters[$i].ToString(),$small,$gold,$x,($y+650))
  $g.DrawString($labels[$i],$small,$paper,($x+32),($y+650))
}
$board.Save("$base/Stop-3.png",[Drawing.Imaging.ImageFormat]::Png)
foreach($item in @($g,$board,$gold,$paper,$small,$title)){$item.Dispose()}
Compress-Archive -LiteralPath $files -DestinationPath "$base/Tatlong-Segundo-Stop-3.zip" -Force
