# Compare two batches from scooter-views.mjs. Contact sheets stay in .work.
param([string]$First='1813_scooter_before',[string]$Next)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
function New-ScooterComparison([string]$Name,[string[]]$Views,[int]$Width,[int]$Height){
  $bitmap=New-Object Drawing.Bitmap ($Width*2),($Height*$Views.Count)
  $graphics=[Drawing.Graphics]::FromImage($bitmap)
  $graphics.InterpolationMode='HighQualityBicubic'
  $crop=@{t46=315;t47=260;t48=328;t49=348;t50=395}
  for($i=0;$i -lt $Views.Count;$i++){
    $view=$Views[$i]
    $column=0
    foreach($prefix in @($First,$Next)){
      $file=(Resolve-Path -LiteralPath "out/timeline/${prefix}_${view}.png").Path
      $image=[Drawing.Image]::FromFile($file)
      $target=New-Object Drawing.Rectangle ($column*$Width),($i*$Height),$Width,$Height
      if($crop.ContainsKey($view)){
        $source=New-Object Drawing.Rectangle 0,($crop[$view]),720,$Height
      }else{
        $source=New-Object Drawing.Rectangle 0,0,$image.Width,$image.Height
      }
      $graphics.DrawImage($image,$target,$source,[Drawing.GraphicsUnit]::Pixel)
      $image.Dispose()
      $column++
    }
  }
  $bitmap.Save("$pwd/.work/scooters-$Name.jpg",[Drawing.Imaging.ImageFormat]::Jpeg)
  $graphics.Dispose()
  $bitmap.Dispose()
}
New-ScooterComparison 'replay' @('t46','t47','t48','t49','t50') 720 326
New-ScooterComparison 'row' @('front','compact','along','above') 704 440
New-ScooterComparison 'detail' @('side','rear','rider') 816 510
