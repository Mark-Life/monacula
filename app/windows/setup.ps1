# app/windows/setup.ps1 SETUP: does the installer put the app there, and take it away again? For this user, for real: use a Windows without an installed Monacula.
param([string]$Setup)
$ErrorActionPreference = 'Stop'
$setup = (Resolve-Path $Setup).Path
$root = "$env:LOCALAPPDATA\Programs\Monacula"; $state = "$env:LOCALAPPDATA\Monacula"
$link = "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Monacula.lnk"
$entry = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Monacula'
if (Test-Path $root) { throw "$root is there already" }
$script:steps = 0; $script:bad = 0
function Want([string]$name, [string]$expected, [string]$found) {
  $script:steps++
  if ($expected -ceq $found) { "ok    $name" } else { $script:bad++; "WRONG ${name}: wanted '$expected', found '$found'" }
}
function Run([string]$program) { $p = Start-Process $program -ArgumentList '/S' -PassThru; $null = $p.Handle; if ($p.WaitForExit(60000)) { $p.ExitCode } else { $p.Kill(); 'still running' } }
function Slot { Split-Path -Leaf ([string](Get-Item "$root\current").Target) }
function Version { (& "$root\current\bin\monacula.exe" --version) -join '' }

$version = [regex]::Match([IO.File]::ReadAllText("$PSScriptRoot\..\name.blood"), 'VERSION: str = "(.*?)"').Groups[1].Value
Want 'the file says what it is' "Monacula, $version" "$((Get-Item $setup).VersionInfo.ProductName), $((Get-Item $setup).VersionInfo.ProductVersion)"
Want 'it ends well, without a question' 0 (Run $setup)
Want 'the app runs from there' 'True' ([string]((Version) -clike "Monacula $version (*"))
Want 'in the Start menu' "$root\current\Monacula.exe" ((New-Object -ComObject WScript.Shell).CreateShortcut($link).TargetPath)
$e = Get-ItemProperty $entry
Want 'in the list of apps' "Monacula, $version, `"$root\uninstall.exe`"" "$($e.DisplayName), $($e.DisplayVersion), $($e.UninstallString)"
Want 'nothing else is left' 'a current uninstall.exe' ((Get-ChildItem $root | ForEach-Object Name | Sort-Object) -join ' ')

# Installed once more while it runs.
New-Item -ItemType Directory -Force $state | Out-Null; [IO.File]::WriteAllText("$state\keep.txt", 'mine')
$app = Start-Process "$root\current\Monacula.exe" -PassThru; Start-Sleep 3
Want 'again, while it runs' '0, b, False' "$(Run $setup), $(Slot), $($app.HasExited)"
Want 'not removed while it runs' '1, True' "$(Run "$root\uninstall.exe"), $(Test-Path "$root\b\Monacula.exe")"
$app.Kill(); [void]$app.WaitForExit(5000)
Want 'and again: the old one goes' '0, a' "$(Run $setup), $(Slot)"

# Without its end, as a download that was cut.
$bytes = [IO.File]::ReadAllBytes($setup); $half = "$env:TEMP\half-$PID.exe"
[IO.File]::WriteAllBytes($half, $bytes[0..([int]($bytes.Length / 2))])
Want 'a half of it does nothing' '1, True' "$(Run $half), $(Test-Path "$root\a\Monacula.exe")"
Remove-Item $half

Want 'removed' 0 (Run "$root\uninstall.exe")
foreach ($i in 1..100) { if (!(Test-Path $root)) { break }; Start-Sleep -Milliseconds 100 }
Want 'nothing is left of the app' 'False False False' "$(Test-Path $root) $(Test-Path $link) $(Test-Path $entry)"
Want 'and the texts of the user stay' 'mine' ([IO.File]::ReadAllText("$state\keep.txt"))
Remove-Item -Recurse $state
"$($script:steps - $script:bad) of $($script:steps) right"
if ($script:bad) { exit 1 }
