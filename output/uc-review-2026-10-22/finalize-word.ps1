$ErrorActionPreference = 'Stop'
$taskDir = 'D:\Project\webgl\island-survival\output\uc-review-2026-10-22'
$wordApp = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
$docs = @($wordApp.Documents | Where-Object { $_.FullName -eq 'D:\Bao-Cao-Thuc-Tap-Duong-Bao-Dat (1).docx' })
if ($docs.Count -ne 1) { throw 'Target document is not unique' }
$doc = $docs[0]
$settings = Get-Content -Raw -Encoding UTF8 (Join-Path $taskDir 'final-layout.json') | ConvertFrom-Json
$meta = Get-Content -Raw -Encoding UTF8 (Join-Path $taskDir 'corrected-metadata.json') | ConvertFrom-Json
function Find-ReportText([string]$text) {
    $range = $doc.Content.Duplicate
    $range.Find.ClearFormatting()
    $range.Find.Text = $text
    $range.Find.Forward = $true
    $range.Find.Wrap = 0
    if (-not $range.Find.Execute()) { throw ('Missing anchor: ' + $text) }
    return $range
}
$intro = Find-ReportText $settings.activityAnchor
$intro.Paragraphs.Item(1).Range.Text = $settings.activityText + "`r"
$shapeLog = @()
foreach ($m in $meta) {
    $n = [int]$m.n
    $anchor = Find-ReportText ($settings.figurePrefix + $n + ':')
    $paragraph = $anchor.Paragraphs.Item(1).Previous()
    if ($paragraph.Range.InlineShapes.Count -ne 1) { throw ('Wrong image count for ' + $n) }
    $shape = $paragraph.Range.InlineShapes.Item(1)
    if ($n -eq 13) {
        $insertRange = $shape.Range.Duplicate
        $insertRange.Collapse(1)
        $shape.Delete()
        $shape = $doc.InlineShapes.AddPicture((Join-Path $taskDir 'Corrected-3-13-word.png'), $false, $true, $insertRange)
    }
    $maxH = if ($n -ge 14) { 650 } else { 590 }
    $scale = [Math]::Min(450 / [double]$m.width, $maxH / [double]$m.height)
    $shape.LockAspectRatio = 0
    $shape.Width = [single]([double]$m.width * $scale)
    $shape.Height = [single]([double]$m.height * $scale)
    $shape.Title = 'UML_CORRECTED_3_' + $n
    $shape.AlternativeText = $anchor.Paragraphs.Item(1).Range.Text.Trim()
    $shape.Range.ParagraphFormat.KeepWithNext = -1
    $anchor.Paragraphs.Item(1).Format.KeepWithNext = 0
    if ($n -ne 7 -and $n -ne 14) {
        $before = $shape.Range.Paragraphs.Item(1).Previous()
        $earlier = $before.Previous()
        if ($before.Range.Text -eq "`f`r" -and $earlier.Range.Text -eq "`f`r") { $earlier.Range.Delete() }
    }
    $shapeLog += @{ n=$n; width=$shape.Width; height=$shape.Height }
}
foreach ($firstNumber in @(7,14)) {
    $anchor = Find-ReportText ($settings.figurePrefix + $firstNumber + ':')
    $p = $anchor.Paragraphs.Item(1).Previous().Previous()
    $p.Format.Alignment = 3
    $p.Format.FirstLineIndent = 0
    for ($j=0; $j -lt 8; $j++) {
        if ($p.Range.Style.NameLocal -like 'Heading*') {
            $p.Format.PageBreakBefore = -1
            $p.Format.KeepWithNext = -1
            break
        }
        $p = $p.Previous()
    }
}
$doc.Repaginate()
for ($tocIndex=1; $tocIndex -le $doc.TablesOfContents.Count; $tocIndex++) {
    $toc = $doc.TablesOfContents.Item($tocIndex)
    $toc.Update()
    $toc.Range.Font.Size = 12
    $toc.Range.ParagraphFormat.SpaceBefore = 0
    $toc.Range.ParagraphFormat.SpaceAfter = 0
    $toc.Range.ParagraphFormat.LineSpacingRule = 4
    $toc.Range.ParagraphFormat.LineSpacing = 14
}
$doc.Repaginate()
for ($tocIndex=1; $tocIndex -le $doc.TablesOfContents.Count; $tocIndex++) { $doc.TablesOfContents.Item($tocIndex).UpdatePageNumbers() }
$doc.Save()
$pdfPath = Join-Path $taskDir 'word-final-qa.pdf'
$doc.ExportAsFixedFormat($pdfPath, 17)
@{ saved=$doc.Saved; path=$doc.FullName; pages=$doc.ComputeStatistics(2); pdf=$pdfPath; shapes=$shapeLog } | ConvertTo-Json -Depth 4
