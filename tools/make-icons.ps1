# Builds the app icons from tools/icon.jpg
# Usage: powershell -ExecutionPolicy Bypass -File tools/make-icons.ps1
Add-Type -AssemblyName System.Drawing
$root = Split-Path $PSScriptRoot -Parent
$src = [System.Drawing.Bitmap]::FromFile((Join-Path $PSScriptRoot 'icon.jpg'))

# Artwork bounds inside the source picture
$left = 116; $top = 156; $right = 638; $bottom = 602
$cx = ($left + $right) / 2; $cy = ($top + $bottom) / 2
$art = [Math]::Max($right - $left, $bottom - $top)

# fill = how much of the icon's width the artwork takes
function New-Icon([int]$size, [double]$fill, [string]$path) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.Clear([System.Drawing.Color]::White)
  $g.InterpolationMode = 'HighQualityBicubic'
  $g.PixelOffsetMode = 'HighQuality'
  $k = $size * $fill / $art
  $dst = New-Object System.Drawing.RectangleF ([single]($size / 2 - $cx * $k)), ([single]($size / 2 - $cy * $k)), ([single]($src.Width * $k)), ([single]($src.Height * $k))
  $all = New-Object System.Drawing.RectangleF 0, 0, $src.Width, $src.Height
  $g.DrawImage($src, $dst, $all, [System.Drawing.GraphicsUnit]::Pixel)
  $bmp.Save((Join-Path $root $path), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}

New-Icon 512 0.86 'public\icon-512.png'
New-Icon 192 0.86 'public\icon-192.png'
New-Icon 512 0.64 'public\icon-maskable.png'
New-Icon 180 0.82 'public\apple-touch-icon.png'
New-Icon 64 0.96 'public\favicon.png'
New-Icon 256 0.84 'app\assets\logo.png'
$src.Dispose()
