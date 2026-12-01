# Draws the app icons into public/ (same shape as app/components/StashMark.vue)
# Usage: powershell -File tools/make-icons.ps1
Add-Type -AssemblyName System.Drawing
$public = Join-Path $PSScriptRoot '..\public'

function New-Icon([int]$size, [string]$name) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $rect = New-Object System.Drawing.Rectangle -1, -1, ($size + 2), ($size + 2)
  $top = [System.Drawing.ColorTranslator]::FromHtml('#4aa8ff')
  $bottom = [System.Drawing.ColorTranslator]::FromHtml('#0062e0')
  $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, $top, $bottom, 90
  $g.FillRectangle($bg, $rect)

  # 24-unit drawing centred at 56% of the icon, inside the maskable safe zone
  $k = [single]($size * 0.56 / 24)
  $o = [single]($size * 0.22)
  $g.TranslateTransform($o, $o)
  $g.ScaleTransform($k, $k)
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), 2.2
  $pen.StartCap = 'Round'; $pen.EndCap = 'Round'; $pen.LineJoin = 'Round'

  $tray = New-Object System.Drawing.Drawing2D.GraphicsPath
  $tray.AddLine(3, 13, 3, 18)
  $tray.AddArc(3, 15, 6, 6, 180, -90)
  $tray.AddLine(6, 21, 18, 21)
  $tray.AddArc(15, 15, 6, 6, 90, -90)
  $tray.AddLine(21, 18, 21, 13)
  $g.DrawPath($pen, $tray)
  $pts = [System.Drawing.PointF[]]@(
    (New-Object System.Drawing.PointF 3, 13), (New-Object System.Drawing.PointF 8, 13),
    (New-Object System.Drawing.PointF 9.5, 16), (New-Object System.Drawing.PointF 14.5, 16),
    (New-Object System.Drawing.PointF 16, 13), (New-Object System.Drawing.PointF 21, 13))
  $g.DrawLines($pen, $pts)

  $g.TranslateTransform(12, 6)
  $g.RotateTransform(12)
  $box = New-Object System.Drawing.Drawing2D.GraphicsPath
  $box.AddArc(-3, -3, 3, 3, 180, 90)
  $box.AddArc(0, -3, 3, 3, 270, 90)
  $box.AddArc(0, 0, 3, 3, 0, 90)
  $box.AddArc(-3, 0, 3, 3, 90, 90)
  $box.CloseFigure()
  $g.FillPath([System.Drawing.Brushes]::White, $box)
  $g.DrawPath($pen, $box)

  $bmp.Save((Join-Path $public $name), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}

New-Icon 512 'icon-512.png'
New-Icon 192 'icon-192.png'
New-Icon 180 'apple-touch-icon.png'
New-Icon 48 'favicon.png'
