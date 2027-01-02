// Keys, windows and processes of each system, for app/update.ts. The keys go to the window in front.
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'

const run = (program: string, ...args: string[]) => spawnSync(program, args, { encoding: 'utf8' })
const nap = (ms: number) => Bun.sleep(ms)

type Hands = {
  type: (words: string) => void
  // As `mod+shift+p`, `enter`, `end`.
  press: (keys: string) => void
  front: (app: string) => void
  // The process of the window in front.
  owner: () => number
  // The numbers of the processes whose program lies in this folder.
  processes: (app: string) => number[]
  picture: (file: string) => void
}

const split = (keys: string) => { const all = keys.split('+'); return { key: all.at(-1) ?? '', mods: all.slice(0, -1) } }

const linux: Hands = {
  type: (words) => run('xdotool', 'type', '--clearmodifiers', '--delay', '12', '--', words),
  press: (keys) => { const { key, mods } = split(keys); run('xdotool', 'key', '--clearmodifiers', [...mods.map((m) => (m === 'mod' ? 'ctrl' : m)), { enter: 'Return', end: 'End' }[key] ?? key].join('+')) },
  front: (app) => {
    const ids = processes(app).flatMap((p) => run('xdotool', 'search', '--onlyvisible', '--pid', String(p)).stdout.trim().split('\n'))
    const named = ids.filter((id) => id && run('xdotool', 'getwindowname', id).stdout.trim())
    if (named[0]) run('xdotool', 'windowactivate', '--sync', named[0])
  },
  owner: () => Number(run('xdotool', 'getactivewindow', 'getwindowpid').stdout),
  processes: (app) => run('pgrep', '-f', `^${app}/lib/`).stdout.trim().split('\n').filter(Boolean).map(Number),
  picture: (file) => run('ffmpeg', '-loglevel', 'error', '-y', '-f', 'x11grab', '-video_size', '1440x900', '-i', process.env.DISPLAY ?? '', '-frames:v', '1', file),
}

const events = (words: string) => run('osascript', '-e', `tell application "System Events" to ${words}`)
const macos: Hands = {
  type: (words) => events(`keystroke "${words}"`),
  press: (keys) => {
    const { key, mods } = split(keys)
    const held = mods.length ? ` using {${mods.map((m) => `${m === 'mod' ? 'command' : m} down`).join(', ')}}` : ''
    const code = { enter: 36, end: 124 }[key]
    events(code ? `key code ${code}${key === 'end' ? ' using {command down}' : held}` : `keystroke "${key}"${held}`)
  },
  front: (app) => { const p = processes(app)[0]; if (p) events(`set frontmost of (first process whose unix id is ${p}) to true`) },
  owner: () => Number(events('get unix id of first process whose frontmost is true').stdout),
  processes: (app) => run('pgrep', '-f', `^${app}/Contents/MacOS/`).stdout.trim().split('\n').filter(Boolean).map(Number),
  picture: (file) => run('screencapture', '-x', file),
}

// HANDS=FOLDER: what app/mac/hands.sh has put into the app presses the keys, for a Mac that gives the terminal no right to.
const ask = (...words: string[]) => run('sh', join(import.meta.dir, 'mac/hands.sh'), 'ask', process.env.HANDS ?? '', ...words).stdout
const inside: Hands = {
  ...macos,
  type: (words) => ask('type', words),
  press: (keys) => ask('press', keys),
  front: (app) => { const p = processes(app)[0]; if (p) ask('front', String(p)) },
  owner: () => Number(ask('owner')),
  picture: (file) => ask('picture', file),
}

const shell = (words: string) => run('powershell', '-NoProfile', '-Command', words)
const send = (keys: string) => shell(`Add-Type -AssemblyName System.Windows.Forms; [Windows.Forms.SendKeys]::SendWait('${keys.replaceAll("'", "''")}')`)
const windows: Hands = {
  type: (words) => send(words.replace(/[+^%~(){}[\]]/g, '{$&}')),
  press: (keys) => { const { key, mods } = split(keys); send(mods.map((m) => ({ mod: '^', shift: '+', alt: '%' })[m] ?? '').join('') + ({ enter: '{ENTER}', end: '{END}' }[key] ?? key)) },
  // Windows lets only a program in front give the front away, or one that has just had a key: so Alt goes down and up first.
  front: (app) => { const p = processes(app)[0]; if (p) shell(`Add-Type '[DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h); [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr x);' -Name Top -Namespace Win; [Win.Top]::keybd_event(18, 0, 0, [UIntPtr]::Zero); [void][Win.Top]::SetForegroundWindow((Get-Process -Id ${p}).MainWindowHandle); [Win.Top]::keybd_event(18, 0, 2, [UIntPtr]::Zero)`) },
  owner: () => Number(shell(`Add-Type '[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);' -Name Top -Namespace Win; $p = 0; [void][Win.Top]::GetWindowThreadProcessId([Win.Top]::GetForegroundWindow(), [ref]$p); $p`).stdout),
  processes: (app) => shell(`Get-Process Monacula -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '${join(app, '..')}\\*' } | ForEach-Object { $_.Id }`).stdout.trim().split(/\s+/).filter(Boolean).map(Number),
  picture: (file) => shell(`Add-Type -AssemblyName System.Windows.Forms, System.Drawing; $s = [Windows.Forms.SystemInformation]::VirtualScreen; $b = New-Object Drawing.Bitmap $s.Width, $s.Height; [Drawing.Graphics]::FromImage($b).CopyFromScreen($s.X, $s.Y, 0, 0, $b.Size); $b.Save('${file}')`),
}

const hands = process.platform === 'darwin' ? (process.env.HANDS ? inside : macos) : process.platform === 'win32' ? windows : linux
function processes(app: string) { return hands.processes(app) }

export const type = async (words: string) => { hands.type(words); await nap(150) }
export const press = async (keys: string) => { hands.press(keys); await nap(200) }
// Keys go to whoever is in front, so it tries again until that is the app.
export const front = async (app: string) => { for (let i = 0; i < 10 && !isInFront(app); i++) { hands.front(app); await nap(500) } await nap(500) }
export const isRunning = (app: string) => processes(app).length > 0
export const isInFront = (app: string) => processes(app).includes(hands.owner())
// What the list of apps of Windows says.
export const listed = () => run('reg', 'query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Monacula', '/v', 'DisplayVersion').stdout.trim().split(/\s+/).at(-1) ?? ''
export const picture = (file: string) => { hands.picture(file) }
export const kill = (app: string) => { for (const p of processes(app)) { try { process.kill(p, 'SIGKILL') } catch { /* it has ended */ } } }
