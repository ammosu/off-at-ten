# Aggregate diagnostics for colour and focus. Pixel data stays on the machine.
param([string]$Tag="current",[string]$Base=".work/studies")
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Drawing;
public class SurveyImage {
  public static string Measure(string path) {
    using(Bitmap original = new Bitmap(path))
    using(Bitmap im = new Bitmap(original,216,384)) {
      double r=0,g=0,b=0,m=0,d=0,clip=0,edge=0,hi=0;
      double n=215*383;
      for(int y=1;y<384;y++) {
        Color last = im.GetPixel(0,y);
        for(int x=1;x<216;x++){
          Color c=im.GetPixel(x,y);
          r+=c.R;g+=c.G;b+=c.B;
          double l=c.R*.25+c.G*.62+c.B*.13;
          m+=l;d+=l*l;
          edge+=Math.Abs(l-(last.R*.25+last.G*.62+last.B*.13));
          if(c.R>=251||c.B>=251||c.G>=251)clip+=1;
          if(l>=210)hi+=1;
          last=c;
        }
      }
      return String.Format("{0,3:F0} {1,3:F0} {2,3:F0}  {3,3:F0} {4,4:F1} {5,4:F1} {6,4:F1}",r/n,g/n,b/n,Math.Sqrt(d/n-m*m/n/n),edge/n,100*clip/n,100*hi/n);
    }
  }
}
"@
Write-Host "time    R   G   B   SD edge clip high       R   G   B   SD edge clip high"
foreach($image in (Get-ChildItem -LiteralPath (Join-Path $Base $Tag) -Filter "f_*.png")) {
  $ref = Resolve-Path ("reference/frames/"+$image.BaseName+".jpg")
  $a = [SurveyImage]::Measure($ref.Path)
  $b = [SurveyImage]::Measure($image.FullName)
  $t=([int]$image.BaseName.Substring(2)-1)*.5
  Write-Host ("{0,4}  {1}     {2}" -f $t,$a,$b)
}
