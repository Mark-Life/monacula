# tools/examples.ps1 FOLDER: each built example in a window on Windows. What needs no window: tools/examples.sh.
# It types into the window in front and writes to the clipboard: do not touch anything.
param([string]$Out)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type '[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool SetForegroundWindow(System.IntPtr h); [System.Runtime.InteropServices.DllImport("user32.dll")] public static extern System.IntPtr GetForegroundWindow();' -Name Top -Namespace Win
$script:steps = 0; $script:bad = 0

function Want([string]$name, [string]$expected, [string]$found) {
  $script:steps++
  if ($expected -ceq $found) { "ok    $name" } else { $script:bad++; "WRONG ${name}: wanted '$expected', found '$found'" }
}
# Windows may bring another window to the front, and Ctrl and C in this console would end the check.
function Front {
  for ($i = 0; $i -lt 50; $i++) { if ([Win.Top]::GetForegroundWindow() -eq $app.MainWindowHandle) { return }; [void][Win.Top]::SetForegroundWindow($app.MainWindowHandle); Start-Sleep -Milliseconds 100 }
  throw "$name does not come to the front"
}
# One string goes in without a pause. Keys wait for the first picture, and the very first one on a machine can take seconds: so what follows has patience.
function Keys([string[]]$all) { Front; foreach ($k in $all) { [Windows.Forms.SendKeys]::SendWait($k); Start-Sleep -Milliseconds 300 } }
function Copied { Set-Clipboard -Value 'nothing was copied'; Keys '^a', '^c'; for ($i = 0; $i -lt 300 -and (Get-Clipboard -Raw) -ceq 'nothing was copied'; $i++) { Start-Sleep -Milliseconds 100 }; (Get-Clipboard -Raw) -replace "`r", '' }
function Text([string]$path) { [IO.File]::ReadAllText((Resolve-Path $path)) -replace "`r", '' }
function Open([string]$name, [string[]]$with) {
  $script:name = $name
  $script:app = Start-Process (Join-Path $Out $name) -ArgumentList $with -PassThru
  $null = $app.Handle
  for ($i = 0; $i -lt 100 -and $app.MainWindowHandle -eq 0; $i++) { Start-Sleep -Milliseconds 200; $app.Refresh() }
  [void][Win.Top]::SetForegroundWindow($app.MainWindowHandle); Start-Sleep 1
}
function Title([string]$wanted) {
  for ($i = 0; $i -lt 150; $i++) { $app.Refresh(); if ($app.MainWindowTitle -ceq $wanted) { break }; Start-Sleep -Milliseconds 200 }
  $app.MainWindowTitle
}
function Shut {
  [void]$app.CloseMainWindow()
  $end = if ($app.WaitForExit(30000)) { "ended with $($app.ExitCode)" } else { $app.Kill(); 'still running' }
  Want "${name}: ends with its window" 'ended with 0' $end
}

$new = 'docs/sample/queue.ts'; $old = 'docs/sample/before/queue.ts'
Open show $new
Want 'show: the file is its title' $new (Title $new)
Want 'show: all of the text can be copied' (Text $new) (Copied)
Shut

Open chat 'docs/sample/answer.md'
$answer = Text 'docs/sample/answer.md'
for ($i = 0; $i -lt 20 -and (Copied) -cne $answer; $i++) { }
Want 'chat: all of the answer has come' $answer (Copied)
Shut

$file = Join-Path ([IO.Path]::GetTempPath()) "monacula-$PID.ts"
[IO.File]::WriteAllText($file, "let a = 1`n")
Open edit "`"$file`""
Keys '//'
Want 'edit: hears each letter' "${file}: 12 bytes, 2 changes" (Title "${file}: 12 bytes, 2 changes")
Set-Clipboard -Value 'OLD'; Keys '^(axv)xy'
Want 'edit: cut, paste and letters at once' "//let a = 1`nxy" (Copied)
Shut
Remove-Item $file

Open theme $new
Keys ' '
Want 'theme: the space bar gives another' 'Dracula' (Title 'Dracula')
Shut

Open changes $old, $new
Keys '{F7}', '^{ENTER}'
Want 'changes: one is accepted' 'accepted' (Title 'accepted')
Keys 'e', 'zz'
Want 'changes: e starts to write' 'True' ([string](Copied).Contains('zz'))
Set-Clipboard -Value 'OLD'; Keys '^(axv)xy'
Want 'changes: cut, paste and letters at once' 'True' ([string](Copied).EndsWith("`nxy"))
Shut

"$($script:steps - $script:bad) of $($script:steps) right"
exit [int]($script:bad -gt 0)
