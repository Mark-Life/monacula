# How the app updates itself

The app can look for a new version, ask you, and replace itself. It does so from the first [release](https://github.com/Mark-Life/monacula/releases) on. A build without the key of the owner, such as a test build from before, sends no request and installs nothing. How a release is made: [release.md](release.md#the-app).

```text
3 s after the start, or "Look for a New Version" in the menu
  │
  ▼
latest.json ── signature right? newer? for this system? ──no──> nothing happens
  │ yes
  ▼
"Monacula 0.2.0 is here"   [Update]  [Later]  [What is new]
  │ Update
  ▼
download, size and SHA-256 right?, unpack, does it run and say 0.2.0? ──no──> "Not updated", and why
  │ yes
  ▼
all unsaved texts into drafts ──one fails──> "Not updated": which text, and why
  │
  ▼
the new folder replaces the old one, in one step on the disk
  │
  ▼
the new version starts, with the same tabs, texts and positions
  ├── it shows its first frame ──> the old folder is deleted
  └── it ends, or hangs ──> the old folder comes back, and starts
```

## What you see

![The question, and below it the message after a new version failed to start](updates.png)

- **It asks first, and installs nothing until you press "Update".** The question is a line above the text. It does not take the keyboard, so you can go on writing. If you have looked from the menu, it is a box, as in the picture.
- **"Later" skips this version.** The app does not ask again until there is a newer one. You can still find this one from the menu.
- **If you go on writing during the download,** it asks once more before it restarts.
- **If a command in a terminal is waiting for a file**, as `git commit` does, the app does not restart, and says so.
- **To turn it off,** put `"updates": false` into the [settings](../app/README.md#settings). You can still look from the menu.

## What it sends

It sends one request to `https://monacula.mark-life.com/releases/latest.json`, and after "Update" one to GitHub for the file. This is the whole request:

```text
GET /releases/latest.json
Host: monacula.mark-life.com
User-Agent: Monacula
Accept: */*
```

It has no user id, no version, no system and no cookie. The server sees your IP address, as every server does. The `curl` of your system makes the request, and does not read your `.curlrc`. If you have set a proxy in `HTTPS_PROXY`, it is used.

## Where the app can replace itself

| | Yes | No: then it only tells, with a link |
|---|---|---|
| **macOS** | in Applications, or another folder that you may change | from a disk image, or opened where it was downloaded: macOS runs it then from a hidden place where nothing can be changed. Move it to Applications first |
| **Windows** | after `Monacula-Setup.exe` | from the zip |
| **Linux** | the folder of the archive, if you may change it | with files of your own in that folder; without `curl` |

A build of your own never goes without a question of its own: it names your commit, and a release that is older than that commit is not offered.

Windows cannot change a program that runs. So the installer makes two folders, and `current` is a link to one of them:

```text
%LOCALAPPDATA%\Programs\Monacula
  a\          0.1.0, still runs
  b\          0.2.0, made ready
  current ──> b        turned in one step; shortcuts and "Open with" go through it
  uninstall.exe
```

On macOS and Linux the new folder lies beside the app in a hidden one, and both change their names in one step.

## If something goes wrong

| | |
|---|---|
| No net, a slow one, a login page of a Wi-Fi | nothing happens. If you have asked, it says why |
| Somebody changes the list or the file on the way | the signature or the sum is wrong: not taken |
| The disk is full, or you may not write there | "Not updated", the app goes on |
| The app or the computer stops before the swap | the old one starts, and deletes the rest |
| It stops after the swap | the new one starts. If it has died before its first picture, the next start puts the old one back |
| You open a file from the terminal while it changes | it opens in the new one, beside all your tabs |
| The new one does not start, or cannot open its window | the old one is back within seconds, says so, and does not offer that version again |
| The new one hangs | the same, after 20 or 60 seconds: see below |
| The app lies in a folder where others may write, and somebody puts a false update beside it | it is ignored: the folder of an update has to be yours alone |

"Hangs" means: not in its own code 20 s after its start, or without its first picture after 60 s. It is ended then. Only on macOS one that hangs before its own code stays as a process, until you end it in Activity Monitor.

**What this does not help against.** Blood's own guide calls its cryptography young and not reviewed by others, and that part checks our signature. HTTPS comes first, by the `curl` of your system. Whoever has the key of the owner can sign anything. And a server could keep the newest list from you: the app then does not know that it is old.

## Back to an older version

The app never goes back by itself when the new one runs. By hand, with an older file of the [releases](https://github.com/Mark-Life/monacula/releases):

- **macOS, Linux:** quit, put the older app in the place of the newer one.
- **Windows:** quit, run the older `Monacula-Setup.exe`.

Then pick "Later" at the next question, or set `"updates": false`. Drafts and settings stay. A setting that the older app does not know stops all settings: it names it, and takes the usual ones until you delete that line.

## Nothing is signed by Apple or Microsoft

The signature above is ours, and only the app knows it. The systems do not:

| | First installation | Update |
|---|---|---|
| **macOS** | refuses to open it. System Settings, Privacy & Security, **Open Anyway**, your password | no question: the file does not come through a browser. macOS may ask again for the folders Documents, Desktop and Downloads, because each version is another program for it |
| **Windows** | "Windows protected your PC": **More info**, **Run anyway**. Smart App Control, if it is on, blocks it without a way around | no question. Smart App Control can block the new one: then the old one comes back |
| **Linux** | nothing | nothing |

## How it is tested

`bash app/update.sh` builds 9.0.1 and 9.0.2 with a key for the test, serves them on this computer, and does it all with real windows on Linux, macOS and Windows: unsaved texts in two tabs, a second start in the middle, then a 9.0.3 that does not start. On Linux also one that finds no screen, and one that hangs: `app/linux/trial.sh`. [app.yml](../.github/workflows/app.yml) runs it for each change of the app. The answers of strange servers, kills and the full table above: `app/{feed,errand,home,update}_tests.blood`.

The code: `feed.blood` (the list), `errand.blood` (the way to the new one), `home.blood` (the swap), `trial.blood` (the way back), `update.blood` (what you see), `app/windows/setup.c`.
