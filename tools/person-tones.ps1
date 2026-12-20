# Read the matched photographs made by tools/person-views.mjs.
# Each rectangle uses inclusive left/top and exclusive right/bottom.
# Y is display luma, on the same 0..255 scale as the encoded RGB channels.
param(
    [Parameter(Mandatory=$true)][ValidatePattern('^[a-zA-Z0-9_-]+$')][string]$Tag,
    [ValidatePattern('^[a-zA-Z0-9_-]+$')][string]$DetailTag=$Tag
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

function Measure-VisitorPatches($series, $who, $view, $patches) {
    $file = Join-Path $PSScriptRoot "../out/timeline/${series}_${who}_${view}.png"
    $picture = [System.Drawing.Bitmap]::new($file)
    try {
        foreach ($entry in $patches.GetEnumerator()) {
            $x0, $y0, $x1, $y1 = $entry.Value
            $r = $g = $b = 0
            for ($y = $y0; $y -lt $y1; $y++) {
                for ($x = $x0; $x -lt $x1; $x++) {
                    $pixel = $picture.GetPixel($x, $y)
                    $r += $pixel.R
                    $g += $pixel.G
                    $b += $pixel.B
                }
            }
            $count = ($x1 - $x0) * ($y1 - $y0)
            [PSCustomObject]@{
                View = $view
                Person = $who
                Patch = $entry.Key
                R = [Math]::Round($r / $count)
                G = [Math]::Round($g / $count)
                B = [Math]::Round($b / $count)
                Y = [Math]::Round((.213*$r + .715*$g + .072*$b) / $count, 1)
            }
        }
    } finally {
        $picture.Dispose()
    }
}

# The same car wall is visible behind both visitors. Clothing and face
# patches move with stature and are fixed across all production builds.
$rear = @{
    a = [ordered]@{Brow=476,187,501,197; Cheek=491,216,504,229; Neck=469,251,494,264
        Shirt=474,349,496,393; Trousers=468,479,509,487}
    b = [ordered]@{Brow=467,231,491,241; Cheek=487,257,501,268; Neck=471,293,490,307
        Shirt=444,355,502,408; Trousers=433,454,489,481}
}
$side = @{
    a = [ordered]@{Neck=59,7,115,38; Shirt=105,140,130,182; Trousers=174,904,263,981}
    b = [ordered]@{Neck=129,141,181,192; Shirt=41,285,173,410; Trousers=105,756,183,868}
}
foreach ($who in 'a','b') {
    $rear[$who].Wall = 411,540,515,570
    $rear[$who].Carpet = 224,1208,346,1261
    $side[$who].Wall = 465,563,548,720
    $side[$who].Floor = 420,1192,605,1252
    Measure-VisitorPatches $Tag $who 'f052' $rear[$who]
    Measure-VisitorPatches $Tag $who 'f054' $side[$who]
    Measure-VisitorPatches $DetailTag $who 'soles' ([ordered]@{
        Heel=456,555,478,559; Toe=594,563,647,567; Marble=53,576,105,609
    })
}
