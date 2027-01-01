# app/windows/check.ps1 FOLDER: does the unpacked app do what docs/windows-test.md promises? Dialogs, dropped files, one app for all starts, --wait, pipe, "Open with".
# It types into the window in front and changes the clipboard and, for a moment, "Open with" of this user: do not touch anything.
param([string]$Folder)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class Win {
  delegate bool Each(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each f, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowTextW(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassNameW(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool PostMessageW(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("kernel32.dll")] static extern IntPtr GlobalAlloc(uint flags, UIntPtr n);
  [DllImport("kernel32.dll")] static extern IntPtr GlobalLock(IntPtr h);
  [DllImport("kernel32.dll")] static extern bool GlobalUnlock(IntPtr h);
  public static string Title(IntPtr h) { var s = new StringBuilder(512); GetWindowTextW(h, s, 512); return s.ToString(); }
  public static string Kind(IntPtr h) { var s = new StringBuilder(256); GetClassNameW(h, s, 256); return s.ToString(); }
  public static IntPtr[] Of(uint process) {
    var all = new List<IntPtr>();
    EnumWindows((h, l) => { uint p; GetWindowThreadProcessId(h, out p); if (p == process && IsWindowVisible(h) && Title(h) != "") all.Add(h); return true; }, IntPtr.Zero);
    return all.ToArray();
  }
  // What the Explorer sends when files are let go over a window.
  public static void Drop(IntPtr h, string path) {
    byte[] names = Encoding.Unicode.GetBytes(path + "\0\0");
    IntPtr m = GlobalAlloc(0x42, (UIntPtr)(20 + names.Length)), p = GlobalLock(m);
    Marshal.WriteInt32(p, 0, 20); Marshal.WriteInt32(p, 16, 1);
    Marshal.Copy(names, 0, p + 20, names.Length);
    GlobalUnlock(m);
    PostMessageW(h, 0x233, m, IntPtr.Zero);
  }
  [ComImport, Guid("973810ae-9599-4b88-9e4d-6ee98c9552da"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface Handlers { [PreserveSig] int Next(uint n, [MarshalAs(UnmanagedType.Interface)] out Handler h, out uint got); }
  [ComImport, Guid("f04061ac-1659-4a3f-a954-775aa57fc083"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface Handler { void GetName([MarshalAs(UnmanagedType.LPWStr)] out string s); void GetUIName([MarshalAs(UnmanagedType.LPWStr)] out string s); }
  [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern int SHAssocEnumHandlers(string ending, int filter, out Handlers all);
  [DllImport("shlwapi.dll", CharSet = CharSet.Unicode)] static extern int AssocQueryStringW(int flags, int what, string ending, string verb, StringBuilder s, ref int n);
  // The names in "Open with" for an ending.
  public static string[] OpenWith(string ending) {
    var names = new List<string>(); Handlers all; Handler h; uint n; string s;
    if (SHAssocEnumHandlers(ending, 0, out all) != 0) return new string[0];
    while (all.Next(1, out h, out n) == 0 && n == 1) { h.GetUIName(out s); names.Add(s); }
    return names.ToArray();
  }
  public static string Default(string ending) { var s = new StringBuilder(1024); int n = 1024; return AssocQueryStringW(0, 2, ending, "open", s, ref n) == 0 ? s.ToString() : "none"; }
}
'@

$folder = (Resolve-Path $Folder).Path
$program = "$folder\Monacula.exe"; $command = "$folder\bin\monacula.exe"
$work = Join-Path $folder "..\check-$PID"; New-Item -ItemType Directory -Force $work | Out-Null; $work = (Resolve-Path $work).Path
$env:MONACULA_STATE = "$work\state"
New-Item -ItemType Directory -Force "$work\state" | Out-Null; [IO.File]::WriteAllText("$work\state\settings.json", '{ "open": "window" }')
$script:steps = 0; $script:bad = 0

function Want([string]$name, [string]$expected, [string]$found) {
  $script:steps++
  if ($expected -ceq $found) { "ok    $name" } else { $script:bad++; "WRONG ${name}: wanted '$expected', found '$found'"; Save "$folder\..\wrong-$($script:steps).png" }
}
function Save([string]$path) {
  $s = [Windows.Forms.SystemInformation]::VirtualScreen
  $b = New-Object Drawing.Bitmap $s.Width, $s.Height
  try { [Drawing.Graphics]::FromImage($b).CopyFromScreen($s.X, $s.Y, 0, 0, $b.Size); $b.Save($path) } catch { "no picture: $_" }
}
function Keys([string[]]$all) { foreach ($k in $all) { [Windows.Forms.SendKeys]::SendWait($k); Start-Sleep -Milliseconds 80 } }
function Words([string]$s) { Keys ($s -replace '[+^%~(){}\[\]]', '{$0}') }
function Command([string]$s) { Keys '^+p'; Start-Sleep -Milliseconds 300; Words $s; Start-Sleep -Milliseconds 300; Keys '{ENTER}' }
function Soon([scriptblock]$is) { foreach ($i in 1..100) { if (& $is) { return }; Start-Sleep -Milliseconds 100 } }
function Apps { @(Get-Process Monacula -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $program }) }
function Titles { @(Apps | ForEach-Object { [Win]::Of($_.Id) } | ForEach-Object { [Win]::Title($_) } | Sort-Object) }
function Front { [Win]::Title([Win]::GetForegroundWindow()) }
function To([string]$title) {
  Soon { (Titles) -ccontains $title }
  foreach ($a in Apps) { foreach ($h in [Win]::Of($a.Id)) { if ([Win]::Title($h) -ceq $title) { [void][Win]::SetForegroundWindow($h); $script:window = $h } } }
  Start-Sleep -Milliseconds 600
}
# Somebody may still write to it, or hold it: the app that a command has started keeps the files of that command open.
function Disk([string]$name) {
  if (!(Test-Path "$work\$name")) { return 'no file' }
  $f = [IO.File]::Open("$work\$name", 'Open', 'Read', 'ReadWrite, Delete')
  try { (New-Object IO.StreamReader $f).ReadToEnd() } finally { $f.Close() }
}
function Put([string]$name, [string]$text) { [IO.File]::WriteAllText("$work\$name", $text) }
function Start-Command([string]$with) { $p = Start-Process $command -ArgumentList $with -PassThru -WindowStyle Hidden; $null = $p.Handle; $p }
function Ended($p) { if ($p.WaitForExit(15000)) { "ended with $($p.ExitCode)" } else { 'still running' } }
function Quit { Command 'quit'; Soon { !(Apps) } }

try {
  $file = (Get-Item $program).VersionInfo
  $version = [regex]::Match([IO.File]::ReadAllText("$PSScriptRoot\..\name.blood"), 'VERSION: str = "(.*?)"').Groups[1].Value
  Want 'name and version in the file' "Monacula, $version" "$($file.ProductName), $($file.ProductVersion)"
  $bytes = [IO.File]::ReadAllBytes($program); $pe = [BitConverter]::ToInt32($bytes, 60)
  Want 'no console window' 2 ([BitConverter]::ToUInt16($bytes, $pe + 92))
  Want 'an icon' 'True' ([string]([Drawing.Icon]::ExtractAssociatedIcon($program).Width -gt 0))
  Want 'the version, with the commit' 'True' ([string]((& $command --version) -cmatch '^Monacula [0-9.]+ \([0-9a-f]{7}\+?\)$'))
  Want 'a wrong name' 'monacula: nothing.txt: there is no such file, 1' "$((& $command nothing.txt 2>&1) -join ''), $LASTEXITCODE"

  1..10 | ForEach-Object { Put "many$_.txt" "text $_" }
  $all = 1..10 | ForEach-Object { Start-Process $program -ArgumentList "`"$work\many$_.txt`"" -PassThru }
  Soon { (Titles).Count -eq 10 }; Start-Sleep 1
  Want 'ten starts at once: one app' 1 (Apps).Count
  Want 'with ten windows' 10 (Titles).Count
  Start-Process $program -ArgumentList "`"$work\many3.txt`""; Soon { (Front) -eq 'many3.txt' }
  Want 'a file that is open comes to the front' 'many3.txt' (Front)
  Start-Process $program; Start-Sleep 1
  Want 'a start without a file: the app that is there' '1, 10' "$((Apps).Count), $((Titles).Count)"

  To 'many3.txt'; Keys '^o'; Soon { [Win]::Kind([Win]::GetForegroundWindow()) -eq '#32770' }; Start-Sleep 1
  Want 'the dialog stands in front' '#32770' ([Win]::Kind([Win]::GetForegroundWindow()))
  Save "$folder\..\dialog.png"
  Put 'dialog ä.txt' 'from the dialog'; Set-Clipboard -Value "$work\dialog ä.txt"; Keys '^v', '{ENTER}'; Soon { (Front) -eq 'dialog ä.txt' }
  Want 'and opens a file' 'dialog ä.txt' (Front)
  Keys '^+s'; Soon { [Win]::Kind([Win]::GetForegroundWindow()) -eq '#32770' }; Start-Sleep 1
  Set-Clipboard -Value "$work\saved.txt"; Keys '^a', '^v', '{ENTER}'; Soon { (Front) -eq 'saved.txt' }
  Want 'and saves under a new name' 'saved.txt: from the dialog' "$(Front): $(Disk 'saved.txt')"
  Keys '^o'; Start-Sleep 2; Keys '{ESC}'; Start-Sleep 1; Keys 'x'; Start-Sleep 1
  Want 'Escape: the window is as before' ([char]0x2022 + ' saved.txt') (Front); Keys '^s'

  Put 'dropped.txt' 'let go'; [Win]::Drop($script:window, "$work\dropped.txt"); Soon { (Titles) -ccontains 'dropped.txt' }
  Want 'a file dropped on a window opens' 'True' ([string]((Titles) -ccontains 'dropped.txt'))

  Put 'wait.txt' 'old'
  $p = Start-Command "--wait `"$work\wait.txt`""; To 'wait.txt'; Keys 'new ', '^s'; Start-Sleep 1
  Want '--wait: waits while it is open' 'False' ([string]$p.HasExited)
  Keys '^w'; Want 'saved and closed, the others stay' 'ended with 0, new old, True' "$(Ended $p), $(Disk 'wait.txt'), $((Titles).Count -gt 9)"
  Push-Location $work; git init -q repo; git -C repo -c user.name=a -c user.email=a@example.com commit -q --allow-empty -m 'old words'
  $editor = "'" + ($command -replace '\\', '/') + "' --wait"
  $p = Start-Process git -ArgumentList '-C', 'repo', '-c', 'user.name=a', '-c', 'user.email=a@example.com', '-c', "core.editor=`"$editor`"", 'commit', '-q', '--allow-empty', '--amend' -PassThru -WindowStyle Hidden -RedirectStandardError "$work\git.txt"; $null = $p.Handle
  To 'COMMIT_EDITMSG'; Keys 'mine: ', '^s'; Start-Sleep 1; Keys '^w'
  Want 'git commit with it' 'ended with 0, mine: old words' "$(Ended $p), $(git -C repo log -1 --format=%s)$(Disk 'git.txt')"; Pop-Location
  'through a pipe' | & $command -; Soon { (Front) -like '*Untitled' }
  Want 'a pipe' ([char]0x2022 + ' Untitled') (Front); Keys '^w', '{DOWN}', '{ENTER}'; Start-Sleep 1
  $p = Start-Command "--wait `"$work\wait.txt`""; To 'wait.txt'; Keys 'lost '; Quit
  Want 'quit without a save is an error for the command' 'ended with 1, new old' "$(Ended $p), $(Disk 'wait.txt')"

  $before = '.txt', '.rs', '.json' | ForEach-Object { [Win]::Default($_) }
  Want 'not in "Open with" by itself' 'False' ([string]([Win]::OpenWith('.txt') -ccontains 'Monacula'))
  & $command --register
  Want '--register: it is there for .txt, .rs and a kind that nobody knows' 'True True True' (('.txt', '.rs', '.qqzz' | ForEach-Object { [Win]::OpenWith($_) -ccontains 'Monacula' }) -join ' ')
  Want 'and is the default of none' ($before -join ' | ') (('.txt', '.rs', '.json' | ForEach-Object { [Win]::Default($_) }) -join ' | ')
  $call = (Get-ItemProperty 'HKCU:\Software\Classes\Applications\Monacula.exe\shell\open\command').'(default)'
  Want 'with this program' "`"$program`" `"%1`"" $call
  & $command --unregister
  Want '--unregister' 'False False' "$([Win]::OpenWith('.txt') -ccontains 'Monacula') $(Test-Path 'HKCU:\Software\Classes\Applications\Monacula.exe')"
} finally { Save "$folder\..\last.png"; Apps | ForEach-Object { $_.Kill() } }
"$($script:steps - $script:bad) of $($script:steps) right"
if ($script:bad) { exit 1 }
