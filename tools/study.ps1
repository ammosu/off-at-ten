# Portrait comparisons, free-view contact sheets and a permanent milestone strip.
# .\tools\study.ps1 -Set compare -Tag stone -Production
# .\tools\study.ps1 -Set contact -Tag stone
# .\tools\study.ps1 -Set timeline -Tag stone -Production
param(
  [ValidateSet("compare", "contact", "timeline", "landings", "all")][string]$Set="compare",
  [ValidatePattern("^[a-zA-Z0-9_-]+$")][string]$Tag="current",
  [double[]]$Times=@(0,1,2.5,3.5,5.5,7,8,9,11,12,14.5,17.5,21,23.5,24.5,25.5,26.5,27.5,28.5,30.5,32,35,37.5,38.5,40.5,44,45,46,48,49.5),
  [switch]$Production,
  [ValidateSet(3,10)][int]$Origin=10,
  [ValidateRange(0,2)][int]$Quality=2,
  [ValidateRange(9,1080)][int]$Width=405,
  [switch]$Keep,
  [switch]$SheetsOnly
)
$ErrorActionPreference="Stop"
Add-Type -AssemblyName System.Drawing
$stamp=Get-Date -Format HHmm
$url=if($Production){"/dist/index.html"} else {"/index.html"}
$folder=if($Keep){"out/studies/$Tag"}else{".work/studies/$Tag"}
New-Item -Force -ItemType Directory -Path $folder | Out-Null
$utf8=New-Object System.Text.UTF8Encoding($false)
function Invoke-RenderJob($job) {
  $request = ".work/study-$Tag.json"
  [IO.File]::WriteAllText((Join-Path $PWD $request),($job | ConvertTo-Json -Depth 8 -Compress),$utf8)
  $raw=node tools/render.mjs --job $request
  $exitCode=$LASTEXITCODE
  $result=$raw | ConvertFrom-Json
  [IO.File]::WriteAllText((Join-Path $PWD "$folder/$mode-log.json"),($raw -join [Environment]::NewLine),$utf8)
  $shaderFailed=$result.console -match '\[error\]|GL_INVALID|INVALID_OPERATION'
  if($exitCode -or !$result.ok -or $result.errors.Count -or $result.failedRequests.Count -or $shaderFailed) {
    $raw
    throw "See host output"
  }
  if($result.console.Count) { $result.console | ConvertTo-Json -Depth 8 }
  Write-Host "$mode $Tag, $($result.shots.Count) frames. Host $($result.ms) ms. Errors $($result.errors.Count). See $folder/$mode-log.json"
}
function Add-Photo($g,$path,$x,$y,$w,$h) {
  $i=[Drawing.Image]::FromFile((Join-Path $PWD $path))
  $g.DrawImage($i,$x,$y,$w,$h)
  $i.Dispose()
}
function Write-Sheet($records, $isFree, $part) {
  $w=if($isFree){480}else{234}
  $h=if($isFree){270}else{416}
  $cols=if($isFree){2}else{3}
  $rows=if($isFree){[int]([math]::Ceiling($records.Count/$cols))}else{2}
  $stride=if($isFree){$w+6}else{2*$w+6}
  $sheet=New-Object Drawing.Bitmap ($stride*$cols),(($h+26)*$rows)
  $g=[Drawing.Graphics]::FromImage($sheet)
  $g.Clear([Drawing.Color]::FromArgb(17,19,23))
  $g.InterpolationMode='HighQualityBicubic'
  $font=New-Object Drawing.Font 'Consolas',10
  for($i=0;$i -lt $records.Count;$i++) {
    $x=($i%$cols)*$stride
    $y=[int]([Math]::Floor($i/$cols)*($h+26))
    $r=$records[$i]
    if(!$isFree) { Add-Photo $g $r.ref $x $y $w $h }
    $dest=if($isFree){$x}else{$x+$w}
    Add-Photo $g $r.file $dest $y $w $h
    $g.DrawString($r.label,$font,[Drawing.Brushes]::White,$x,($y+$h+3))
  }
  # Comparison sheets containing references stay in .work only.
  $dest=if($mode -eq "landings"){"$folder/landings-$part.png"}elseif($isFree){"$folder/contact.png"}else{".work/$Tag-$part.jpg"}
  if($isFree){$sheet.Save((Join-Path $PWD $dest),[Drawing.Imaging.ImageFormat]::Png)}
  else{$sheet.Save((Join-Path $PWD $dest),[Drawing.Imaging.ImageFormat]::Jpeg)}
  $g.Dispose(); $sheet.Dispose(); $font.Dispose()
  Write-Host $dest
}

$modes=if($Set -eq "all"){@("compare","timeline","contact")}else{@($Set)}
foreach ($mode in $modes) {
  $free=$mode -eq "contact" -or $mode -eq "landings"
  $records=@()
  $size=@($Width,[int][math]::Round($Width*16/9))
  if($free) {
    $size=@(800,450)
    $views=@(
      @("corridor",10,0,"1.98,1.52,1.04,110,-8,0"),
      @("behind",10,0,"-1.4,1.44,.28,180,-6,0"),
      @("ceiling",10,0,".02,1.17,-1.04,180,83,0"),
      @("mirror",10,1,".21,1.42,-1.38,78,3,0"),
      @("lobby",1,1,"2.46,1.52,.8,146,-7,0"),
      @("back",1,1,"-1.9,1.47,9.1,0,2,0"),
      @("sidewalk",1,0,"2.56,1.47,7,114,-8,0"),
      @("basement",-2,1,"1.68,1.48,2.44,42,-6,0")
    )
    if($mode -eq "landings"){
      $views=@()
      foreach($level in @(12,11,10,9,8,7,6,5,4,3,2,1,-1,-2)){
        $name=if($level -gt 0){"F$level"}else{"B$(-$level)"}
        $views+=,@("$name-exit",$level,1,".09,1.416,-.426,162,-6,0,73")
        $views+=,@("$name-hall",$level,1,"1.574,1.512,2.024,72,-8,0,72")
      }
    }
    foreach($v in $views) {
      $records+=@{file="$folder/$($v[0]).png"; label=$v[0]; code="game.debug.view({floor:$($v[1]),door:$($v[2]),cam:[$($v[3])],time:47})"}
    }
  } else {
    $list=if($mode -eq "timeline"){@(0,9,23.5,35,48)}else{$Times}
    if($mode -eq "timeline"){$size=@(540,960)}
    foreach($time in $list) {
      $number="{0:000}" -f [int]($time*2+1)
      $dest="$folder/f_$number.png"
      if($mode -eq "timeline") {
        $dest="out/timeline/$($stamp)_$($Tag)_f$number.png"
        if(Test-Path -LiteralPath $dest){ throw "Timeline already recorded" }
      }
      $records+=@{file=$dest;ref="reference/frames/f_$number.jpg";label="$time s    original / render    f_$number";code="game.debug.seek($time)"}
    }
  }
  $steps=@(@{waitFor="window.game && window.game.ready"})
  foreach($r in $records) { $steps+=@(@{eval=$r.code},@{shot=$r.file}) }
  if(!$SheetsOnly) {
    Invoke-RenderJob @{url="$($url)?replay=1&origin=$Origin&freeze=1&hud=0&q=$Quality&fill=1"; size=$size; steps=$steps; timeoutMs=180000}
  }
  if($mode -eq "landings"){
    for($i=0;$i -lt $records.Count;$i+=8) {
      Write-Sheet $records[$i..([math]::Min($records.Count-1,$i+7))] $true ([int]($i/8))
    }
  }
  elseif($free){ Write-Sheet $records $true 0 }
  elseif ($mode -eq "compare") {
    for($i=0;$i -lt $records.Count;$i+=6) {
      Write-Sheet $records[$i..([math]::Min($records.Count-1,$i+5))] $false ([int]($i/6))
    }
  } else { Write-Host "Saved timeline $stamp" }
}
