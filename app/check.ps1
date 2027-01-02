# app/check.ps1 PROGRAM: does the app save just what is typed, and lose nothing? In a window on Windows.
# It types into the window in front and writes to the clipboard: do not touch anything.
param([string]$Program)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type '[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool SetForegroundWindow(System.IntPtr h);' -Name Top -Namespace Win

$work = Join-Path ([IO.Path]::GetTempPath()) "monacula-app-$PID"
New-Item -ItemType Directory -Force $work | Out-Null
$env:MONACULA_STATE = "$work\state"
New-Item -ItemType Directory -Force "$work\state" | Out-Null; [IO.File]::WriteAllText("$work\state\settings.json", '{ "open": "window" }')
$file = "$work\a.txt"
[IO.File]::WriteAllText($file, "one`r`ntwo`r`n")
$script:steps = 0; $script:bad = 0
# An error here leaves no app behind: the next check counts them.
trap { if ($app -and !$app.HasExited) { $app.Kill() }; break }

function Want([string]$name, [string]$expected, [string]$found) {
  $script:steps++
  if ($expected -ceq $found) { "ok    $name" } else { $script:bad++; "WRONG ${name}: wanted '$expected', found '$found'" }
}
function Keys([string[]]$all) { foreach ($k in $all) { [Windows.Forms.SendKeys]::SendWait($k); Start-Sleep -Milliseconds 60 } }
function Copied { Set-Clipboard -Value 'nothing was copied'; Keys '^a', '^c'; Start-Sleep -Milliseconds 200; (Get-Clipboard -Raw) -replace "`r", '' }
function Picked { Set-Clipboard -Value 'nothing was copied'; Keys '^c'; Start-Sleep -Milliseconds 200; Get-Clipboard -Raw }
function Open([string[]]$with, [string]$title) {
  $script:app = if ($with) { Start-Process $Program -ArgumentList $with -PassThru } else { Start-Process $Program -PassThru }
  $null = $app.Handle
  foreach ($i in 1..100) { $app.Refresh(); if ($app.MainWindowTitle.EndsWith($title)) { break }; Start-Sleep -Milliseconds 200 }
  if (-not $app.MainWindowTitle.EndsWith($title)) { $app.Kill(); throw "no window named $title, but '$($app.MainWindowTitle)'" }
  Start-Sleep 1; [void][Win.Top]::SetForegroundWindow($app.MainWindowHandle); Start-Sleep 1
}
function Ended { if ($app.WaitForExit(10000)) { "ended with $($app.ExitCode)" } else { $app.Kill(); 'still running' } }
# The app may put a new file in its place just now.
function OnDisk { foreach ($i in 1..20) { try { return [IO.File]::ReadAllText($file) } catch { Start-Sleep -Milliseconds 50 } }; [IO.File]::ReadAllText($file) }

Open "`"$file`"" 'a.txt'
Keys 'zero', '{ENTER}'
$app.Refresh(); Want 'typed: the title has a mark' ([char]0x2022 + ' a.txt') $app.MainWindowTitle
Want 'and the file is as before' "one`r`ntwo`r`n" (OnDisk)
Keys '^s'; Start-Sleep 1
Want 'saved: just these bytes' "zero`r`none`r`ntwo`r`n" (OnDisk)
Keys 'mine '; Start-Sleep 6; Keys 'late'
$app.Kill(); [void]$app.WaitForExit(5000)
Want 'killed while typing: the file is as it was' "zero`r`none`r`ntwo`r`n" (OnDisk)
Open @() 'a.txt'
$back = Copied
Want 'started again: the text is back' "zero`nmine " $back.Substring(0, [Math]::Min(10, $back.Length))
Keys '^{END}', 'end', '^q'
Want 'quit does not ask' 'ended with 0' (Ended)
Open @() 'a.txt'
Want 'and the text is there again' "${back}end" (Copied)
Keys '^s'; Start-Sleep 1
Want 'saved' ("${back}end" -replace "`n", "`r`n") (OnDisk)
[void]$app.CloseMainWindow()
Want 'its window closes, and it ends' 'ended with 0' (Ended)
Open "`"${file}:2:3`"" 'a.txt'
Keys 'X', '^s'; Start-Sleep 1
Want 'a file with a line and a column' ("${back}end" -replace '^(.*\n..)', '$1X' -replace "`n", "`r`n") (OnDisk)
Set-Clipboard -Value 'OLD'; Keys '^(axv)xy^(s)'; Start-Sleep 1
Want 'cut, paste, letters and save at once' (("${back}end" -replace '^(.*\n..)', '$1X' -replace "`n", "`r`n") + 'xy') (OnDisk)
Keys '^{END}', '^g', '2', '{ENTER}', '{HOME}', '+{END}'
Want 'go to a line' "$((OnDisk).Split("`n")[1].Trim("`r"))" (Picked)
Keys '^+p'; Start-Sleep -Milliseconds 500; Keys 'copy lines down'; Start-Sleep -Milliseconds 500; Keys '{ENTER}', '{HOME}', '+{END}'
Want 'the list of commands does what it says' "$((OnDisk).Split("`n")[1].Trim("`r"))" (Picked)
Keys '^z'; Start-Sleep -Milliseconds 500; $app.Refresh(); Want 'once: Ctrl and Z takes it back' 'a.txt' $app.MainWindowTitle
New-Item -ItemType Directory -Force "$work\.git", "$work\deep" | Out-Null; [IO.File]::WriteAllText("$work\deep\needle.txt", 'here')
Keys '^p'; Start-Sleep 1; Keys 'need'; Start-Sleep 1; Keys '{ENTER}'; Start-Sleep 2
Want 'quick open: a file of the same repository by four letters' 'here' (Copied)
Keys '^w'; Start-Sleep 1
[void]$app.CloseMainWindow(); Want 'and it ends' 'ended with 0' (Ended)
$before = OnDisk
Open "--wait `"$file`"" 'a.txt'
Keys 'W', '^q'
Want 'a command that waits: quit without a save is an error' "ended with 1, $before" "$(Ended), $(OnDisk)"
Open "--wait `"$file`"" 'a.txt'
Keys '^s'; Start-Sleep 1; Keys '^q'
Want 'and none with a save' "ended with 0, W$before" "$(Ended), $(OnDisk)"
Open "`"$file`"" 'a.txt'
Remove-Item "$work\state\settings.json"; Keys '^,'; Start-Sleep 2; Keys '^a', '{{}', ' "size": 20 ', '^s'; Start-Sleep 1
Want 'the settings, in a window of their own' '{ "size": 20 }' ([IO.File]::ReadAllText("$work\state\settings.json"))
Keys '^q'; Want 'and it ends' 'ended with 0' (Ended)
"$($script:steps - $script:bad) of $($script:steps) right"
if ($script:bad) { exit 1 }
Remove-Item -Recurse -Force $work
