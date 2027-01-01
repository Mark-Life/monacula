# tools/window.ps1 DEMO [PNG]: do keys, mouse, wheel and clipboard do the right thing in a window on Windows?
# It opens the demo on your desktop, types and moves the mouse for half a minute, and writes to the clipboard: do not touch anything.
param([string]$Demo, [string]$Png = '')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class Win {
  [StructLayout(LayoutKind.Sequential)] public struct Rect { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct Point { public int X, Y; }
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr v);
  [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h, out Rect r);
  [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h, ref Point p);
  [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h, int x, int y, int w, int t, bool paint);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint flags, int x, int y, int data, UIntPtr extra);
  [DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extra);
}
'@
[void][Win]::SetProcessDpiAwarenessContext([IntPtr](-4))

$work = Join-Path ([IO.Path]::GetTempPath()) 'monacula-window'
New-Item -ItemType Directory -Force $work | Out-Null
$lines = 1..400 | ForEach-Object { "const line$_ = $_" }
[IO.File]::WriteAllText("$work\lines.ts", ($lines -join "`n") + "`n")
$app = Start-Process $Demo -ArgumentList "`"$work\lines.ts`"" -PassThru -RedirectStandardError "$work\app.log"
$script:steps = 0; $script:bad = 0
$nl = "`n"

function Rest([int]$ms = 120) { Start-Sleep -Milliseconds $ms }
# Windows may bring another window to the front, and keys for this console would do harm.
function Front {
  for ($i = 0; $i -lt 50; $i++) { if ([Win]::GetForegroundWindow() -eq $window) { return }; [void][Win]::SetForegroundWindow($window); Rest 100 }
  throw 'the demo does not come to the front'
}
function Keys([string[]]$all) { Front; foreach ($k in $all) { [Windows.Forms.SendKeys]::SendWait($k); Rest 60 } }
function Go([double]$x, [double]$y) {
  $p = New-Object Win+Point
  [void][Win]::ClientToScreen($window, [ref]$p)
  [void][Win]::SetCursorPos($p.X + [int]($x * $scale), $p.Y + [int]($y * $scale)); Rest 40
}
function Press([bool]$down) { [Win]::mouse_event($(if ($down) { 2 } else { 4 }), 0, 0, 0, [UIntPtr]::Zero); Rest 30 }
function Click([double]$x, [double]$y, [int]$times = 1) { Rest 600; Go $x $y; 1..$times | ForEach-Object { Press $true; Press $false } }
function Wheel([int]$notches) { 1..[Math]::Abs($notches) | ForEach-Object { [Win]::mouse_event(0x800, 0, 0, 120 * [Math]::Sign($notches), [UIntPtr]::Zero); Rest 50 }; Rest 300 }
function Put([string]$s) { Set-Clipboard -Value $s; Rest 60 }
function Copied([string]$key = '^c') { Put 'nothing was copied'; Keys $key; Rest 100; for ($i = 0; $i -lt 20 -and (Get-Clipboard -Raw) -ceq 'nothing was copied'; $i++) { Rest 100 }; (Get-Clipboard -Raw) -replace "`r", '' }
function All { Keys '^a'; Copied }
function Fresh { Keys '^a', '{BACKSPACE}' }
function Want([string]$name, [string]$expected, [string]$found) {
  $script:steps++
  if ($expected -ceq $found) { "ok    $name" } else { $script:bad++; "WRONG ${name}: wanted '$expected', found '$found'" }
}
function Colour([double]$x, [double]$y) {
  $p = New-Object Win+Point
  [void][Win]::ClientToScreen($window, [ref]$p)
  $b = New-Object Drawing.Bitmap 1, 1
  [Drawing.Graphics]::FromImage($b).CopyFromScreen($p.X + [int]($x * $scale), $p.Y + [int]($y * $scale), 0, 0, $b.Size)
  $b.GetPixel(0, 0).Name
}
function Save([string]$path) {
  $s = [Windows.Forms.SystemInformation]::VirtualScreen
  $b = New-Object Drawing.Bitmap $s.Width, $s.Height
  [Drawing.Graphics]::FromImage($b).CopyFromScreen($s.X, $s.Y, 0, 0, $b.Size)
  $b.Save($path)
}

try {
  for ($i = 0; $i -lt 200 -and $app.MainWindowHandle -eq 0; $i++) { Rest 100; $app.Refresh(); if ($app.HasExited) { throw "the demo ended with $($app.ExitCode): $(Get-Content -Raw "$work\app.log")" } }
  $window = $app.MainWindowHandle
  Rest 2000
  $scale = [Win]::GetDpiForWindow($window) / 96
  [void][Win]::MoveWindow($window, 0, 0, [int](1000 * $scale), [int](700 * $scale), $true)
  [void][Win]::SetForegroundWindow($window)
  Rest 500
  "window: scale $scale, in front: $([Win]::GetForegroundWindow() -eq $window)"
  $r = New-Object Win+Rect
  [void][Win]::GetClientRect($window, [ref]$r)
  $wide = [Math]::Floor(($r.R / $scale - 2) / 3); $high = $r.B / $scale
  # The editor: the text starts after 6 letters and 4 points, lines are 18 high. The letters of Consolas are 6.6 wide.
  $left = 2 * ($wide + 1) + 6 * 6.6 + 4; $top = 34 + 8 + 9
  if ($Png) { Save ($Png -replace '\.png$', '-start.png') }

  Click ($left + 100) 300
  Fresh; Keys 'let Ab = {{}{[}{(}<"é日'
  Want 'typed text, and what closes it' 'let Ab = {[(<"é日")]}' (All)
  Fresh; Keys 'one two three'
  Keys '^+{LEFT}'; Want 'Ctrl, Shift and Left select a word' 'three' (Copied)
  Keys '{HOME}', '+{END}'; Want 'Home, Shift and End select the line' 'one two three' (Copied)
  Keys '{END}', '^{BACKSPACE}'; Want 'Ctrl and Backspace' 'one two ' (All)
  Keys '^z'; Want 'Ctrl and Z' 'one two three' (All)
  Keys '^y'; Want 'Ctrl and Y' 'one two ' (All)
  Keys '^{HOME}', '^{DELETE}'; Want 'Ctrl and Delete' ' two ' (All)
  Fresh; Keys '  a', '{ENTER}', 'b', '{TAB}', 'c'; Want 'Enter keeps the indent, Tab goes to the next stop' "  a$nl  b c" (All)
  Keys '^{HOME}', '+{DOWN}'; Want 'Ctrl and Home, Shift and Down' "  a$nl" (Copied)
  Fresh; Put "日本 한국 👩‍💻`r`nnext"; Keys '^v'; Want 'paste' "日本 한국 👩‍💻${nl}next" (All)
  Want 'Ctrl and X copies' "日本 한국 👩‍💻${nl}next" (Copied '^x')
  Keys 'z'; Want 'Ctrl and X deletes' 'z' (All)

  Fresh; Keys 'one'; Put 'OLD'; Keys '^(axv)xy'; Want 'cut, paste and letters at once' 'onexy' (All)

  Fresh; Put "const a = '<b>&' // 日本 👩‍💻`r`nnext"; Keys '^v', '^a'
  Want 'Ctrl, Shift and C copies the text' "const a = '<b>&' // 日本 👩‍💻${nl}next" (Copied '^+c')
  $html = [Windows.Forms.Clipboard]::GetText('Html')
  Want 'and its colors as HTML' 'True' ([string]($html -match 'StartFragment:\d{10}' -and $html -match '<span style="color:#[0-9a-f]{6}">const </span>' -and $html -match '&lt;b&gt;&amp;' -and $html -match '日本 👩‍💻'))
  $box = New-Object Windows.Forms.RichTextBox
  $box.Rtf = [Windows.Forms.Clipboard]::GetText('Rtf')
  Want 'and as RTF' "const a = '<b>&' // 日本 👩‍💻${nl}next" $box.Text
  $box.Select(0, 1); $first = $box.SelectionColor; $box.Select(6, 1)
  Want 'with a color for const' 'True' ([string]($first -ne $box.SelectionColor))

  Fresh; Keys 'one two one', '^f', 'two', '{ESC}'; Want 'Ctrl and F finds a word, Escape ends it' 'two' (Copied)

  Fresh; Keys 'alpha beta', '{ENTER}', 'gamma delta'
  Click ($left + 14) $top 2; Want 'double click' 'alpha' (Copied)
  Click ($left + 14) ($top + 18) 3; Want 'triple click' 'gamma delta' (Copied)
  Click $left $top
  [Win]::keybd_event(16, 0, 0, [UIntPtr]::Zero); Click ($left + 33) ($top + 18); [Win]::keybd_event(16, 0, 2, [UIntPtr]::Zero)
  Want 'Shift and click' "alpha beta${nl}gamma" (Copied)
  Rest 600; Go ($left + 39.6) $top; Press $true; Go ($left + 50) $top; Go ($left + 66) $top; Rest 200; Press $false; Rest 100
  Want 'drag' 'beta' (Copied)

  Click 100 ($top + 36) 3; Want 'third line of the file' "const line3 = 3$nl" (Copied)
  Wheel -4; Click 100 ($top + 36) 3
  $row = [regex]::Match((Copied), '^const line(\d+) ').Groups[1].Value
  Want "wheel down, 4 steps, to line $row" 'True' ([string]([int]"0$row" -gt 5 -and [int]"0$row" -lt 80))
  Wheel 9; Click 100 ($top + 36) 3; Want 'wheel up' "const line3 = 3$nl" (Copied)
  $dark = Colour 300 ($high - 30)
  Keys '^t'; Rest 200; Want 'Ctrl and T: another theme' 'True' ([string]((Colour 300 ($high - 30)) -ne $dark))
  Keys '^+t'; Rest 200; Want 'and back' $dark (Colour 300 ($high - 30))
  [void][Win]::MoveWindow($window, 40, 30, [int](800 * $scale), [int](500 * $scale), $true); Rest 500
  Click 700 300; Fresh; Keys 'small'; Want 'typing after the window changed its size' 'small' (All)
  if ($Png) { Save $Png }
} finally {
  if (!$app.HasExited) { $app.Kill() } else { "the demo ended by itself with $($app.ExitCode)"; $script:bad++ }
}
"$($script:steps - $script:bad) of $script:steps right"
exit [int]($script:bad -gt 0)
