# Releases

There are two kinds of release, and each has its own tag and its own numbers.

| | Tag | What people get |
|---|---|---|
| The editor | `app-v0.1.0` | files to download for macOS, Windows and Linux |
| The packages | `v0.1.0` | a name for a commit, to put into `package.blood` |

All of them: [github.com/Mark-Life/monacula/releases](https://github.com/Mark-Life/monacula/releases). If that page is empty, there is no release yet.

- You use the packages: go to [For those who use it](#for-those-who-use-it).
- You are the owner: go on here.

## The app

About ten minutes of your time. Between the steps GitHub builds: about 15 minutes each time.

You need your Mac, this repo, [Bun](https://bun.sh), and `gh` signed in. Copy each block as a whole. **If you do not see what is written below it, stop** and look at [If a step goes wrong](#if-a-step-goes-wrong).

### 1. Make the key (once in a life)

Installed apps take new versions of this key only.

```sh
git switch main && git pull
bun tools/app-release.ts key
```

You see: `The key: …/.config/monacula-release/key.pem`.

Now put that file into your password manager. Take it out again, into Downloads, and compare:

```sh
open ~/.config/monacula-release
shasum -a 256 ~/.config/monacula-release/key.pem ~/Downloads/key.pem
rm ~/Downloads/key.pem
```

You see: two lines with the same long number. Only now go on.

### 2. Put the public half into the app (once)

```sh
git switch -c update-key
git add app/name.blood
git commit -m "app: the key for updates"
git diff HEAD~1
```

You see: one line changed, `UPDATE_KEY`. Press `q`.

```sh
git push -u origin update-key
gh pr create --fill
gh pr checks --watch && gh pr merge --merge --delete-branch
```

You see: all checks with a green mark, then `Merged`.

### 3. Set the tag

```sh
git switch main && git pull
bun tools/app-release.ts check
git tag -a app-v0.1.0 -m "Monacula 0.1.0"
git push origin app-v0.1.0
gh run watch
```

`check` says: `The app: 0.1.0. The site offers: none. Key for updates:` and the public half of your key. `gh run watch` asks for a run: take **App**, `app-v0.1.0`. At the end all its jobs have a green mark.

### 4. Look at the draft

```sh
gh release view app-v0.1.0 --web
```

You see: **Draft**, the words for the release, four files `Monacula-…` and `SHA256SUMS`. Nobody else sees it.

Download `Monacula-macos-arm64.zip` there with your browser and open the app, as a user does. macOS refuses: System Settings, Privacy & Security, **Open Anyway**. Type, save, quit, start again. With a Windows PC: the same with `Monacula-Setup.exe`.

### 5. Sign

```sh
gh release download app-v0.1.0 --dir .deps/release --clobber
bun tools/app-release.ts make .deps/release
```

You see: a line for each system, then `Signed: .deps/release/latest.json`. It has compared the sums, and looked into each program for your key and the commit of the tag.

### 6. Publish

```sh
gh release edit app-v0.1.0 --draft=false --latest
```

You see: the address of the release. Now everybody can download it. Installed apps know nothing of it yet.

### 7. Put the site online

```sh
git switch -c site-0.1.0
bun tools/app-release.ts site .deps/release
git add site/public/releases/latest.json site/pages/release.blood
git commit -m "site: Monacula 0.1.0"
git push -u origin site-0.1.0
gh pr create --fill
gh pr checks --watch && gh pr merge --merge --delete-branch
git switch main && git pull
gh run watch
```

`site` downloads each file as a user does and compares it. You see: three lines with `ok`. `gh run watch` asks again: take **Site**, `main`, and wait for its green mark. Then:

```sh
sh tools/online.sh
cd site/infra && bun install --frozen-lockfile --ignore-scripts
DO_NOT_TRACK=1 bunx alchemy deploy --stage prod
cd ../..
curl -s https://monacula.mark-life.com/releases/latest.json | cmp - site/public/releases/latest.json && echo online
```

You see: `ready: .deps/site … It offers: 0.1.0`. alchemy shows its plan, **one** Worker to update, and asks: yes. At the end: `online`. In the app, "Look for a New Version" says that 0.1.0 is the newest version. Done.

### The next version

```sh
git switch main && git pull && git switch -c app-0.2.0
bun tools/app-release.ts version 0.2.0
open -e app/NEWS.md
```

Write what is new under `## 0.2.0`. The first line stands in the question "Update or later?". If you want longer words on GitHub, write them in [CHANGELOG.md](../CHANGELOG.md) under `## The editor, 0.2.0`. Commit all, a pull request, merge. Then steps 3 to 7 with the new number. The version of the app stands in `app/name.blood` and `app/package.blood` only: all else, such as "About" and the installer, reads it from there.

### If a step goes wrong

| What you see | What you do |
|---|---|
| "There is a key already" | Good: you have one. Never make a second one. Go on with step 2 |
| "no checks reported", "no in progress runs" | GitHub needs half a minute after a push. The same command again |
| A job is red, or "not acquired by Runner" (GitHub had no Mac free) | `gh run rerun --failed`, and take that run. The tag stays |
| It is red again | The program has a fault. Nobody has the files yet, so you may set the tag again: see below |
| "The tag … is older than the key", or App says "no release without a key" | Step 2 came after step 3. Set the tag again: see below |
| "is not the public half of yours" | This computer has another key than the app. Take `key.pem` out of your password manager |
| "Publish the release first" | Step 6 is missing |
| `online.sh`: "No green run" | Wait for **Site** on `main`, then again |
| alchemy has no login | `bunx alchemy profile edit --add Cloudflare`, then again |
| alchemy wants to **create** or **delete** something, or speaks of `bootstrap` | Say no. Nothing has changed. The site is online since January 2027, so there is only something to update |

Set a tag again, **only while the release is a draft**: merge the repair into `main` first.

```sh
gh release delete app-v0.1.0 --yes
git push origin :refs/tags/app-v0.1.0
git tag -d app-v0.1.0
```

Then step 3.

### If a release is bad

First the site, for then no more apps take it:

```sh
git switch main && git pull && git switch -c take-back
git revert --no-edit -m 1 $(git log -1 --first-parent --format=%H -- site/public/releases/latest.json)
bun tools/app-release.ts check
```

You see: `The site offers:` the version of before, or `none`. Push, a pull request, merge, and the last block of step 7. After the first release there is no list of before: then `curl` finds none, and that is right.

Then the page on GitHub:

```sh
gh release edit app-v0.1.0 --prerelease --latest=false --title "Monacula 0.1.0, do not use"
```

Who has installed it keeps it: an app never goes back by itself. So repair it, and release a **higher** number soon.

### Never

- **Never lose the key.** Without it no installed app takes a new version ever again: each user has to install by hand.
- **Never give the key away:** not into a chat, a mail, CI or this repo. Whoever has it can sign any program as you. If you think that somebody has it: take the list off the site at once, as above.
- **Never change a tag or a file that is published.** The sums are signed. A mistake gets a new number.
- **Never run** `alchemy state bootstrap`, `state teardown` or `state unsafe nuke`: other projects use the same store.

### A rehearsal

`bun tools/app-release.ts dry FOLDER` does step 5 with the "downloads" of a run of App, in a checkout of the same commit, and a key that it throws away. Each run of [app.yml](../.github/workflows/app.yml) does it too. What an installed app does with the list: [updates.md](updates.md).

## The packages

Blood 0.0.28 has no registry for packages of others, so a release is a tag. Look first at `main`: **Linux** and **Site** have a green mark. **Windows** runs only when you ask:

```sh
git switch main && git pull
gh workflow run windows.yml --ref main
gh run watch
bun tools/release.ts
```

You see: a green mark, and `26 packages, version 0.1.0, 0 wrong`.

```sh
git tag -a v0.1.0 -m "Monacula packages 0.1.0"
git push origin v0.1.0
bun tools/release.ts notes > .deps/notes.md
gh release create v0.1.0 --verify-tag --latest=false --title "Monacula packages 0.1.0" --notes-file .deps/notes.md
```

You see: the address of the release. With Blood on your machine, `sh tools/outside.sh v0.1.0` then builds seven programs with the packages of that tag.

**The next version:** a new block `## The packages, 0.2.0` at the top of the [changelog](../CHANGELOG.md), then `bun tools/release.ts --write` puts that number into all packages. The README keeps `branch: "main"`: the checks build it at the commit under test.

More checks, for a large change: `sh tools/test.sh`, `sh tools/gate.sh`, `bun tools/surface.ts`, `bun tools/readmes.ts`, `sh tools/examples.sh`. [What they do](checks.md).

## For those who use it

Each package has a page with its whole `package.blood` to copy: [which package to take](choose.md). Or let Blood write it:

```sh
# behind the @: a tag such as v0.1.0, or a full commit
blood pkg add github:Mark-Life/monacula@TAG --path=rich --name=monacula.rich
```

- **Three packages need more words.** `files`: `--caps Clock,Fs,Random,Scheduler --allow-ffi`. `lsp-run`: `--caps Env,Fs,Process,Scheduler`. `rich-copy`: `--allow-ffi`.
- **A package for a window is refused at first,** and Blood prints the `Grant` lines that are missing. Copy them into `package.blood` and run the command again. The page of the package has a shorter form without grants.
- **A package whose names you write needs its own `Dep`,** also when another one brings it along.

Each package brings its own `LICENSE`. `colors`, `languages` and `themes` hold work of others: they bring `NOTICE` and `licenses/` too. Whoever hands on a program with them hands on these files as well.

### What a version promises

All packages have one version and one tag, such as `v0.1.0`. The app has its own, such as `app-v0.1.0`: it changes at another pace, and its number says nothing about names.

| Before 1.0 | What may change |
|---|---|
| `0.1.0` to `0.1.1` | Only repairs. Your program still builds |
| `0.1.1` to `0.2.0` | Public names may change or go. The [changelog](../CHANGELOG.md) names each one, with what to write instead |

There is no promise for:

- **names whose explanation starts with `Inner:`,** and all in `colors.gen` and `languages.gen`. Only our own packages use them. Blood has no word for that, so they are public. `bun tools/surface.ts` lists them;
- **the exact colors and sizes in points.** They get better in any version;
- **other versions of Blood** than the one that the changelog names.

From 1.0 on, only a new first number may break a program.

### From one commit to the next

In place of `branch: "main"` name a release, `tag: "v0.1.0"`, or a commit, `rev: "FULL COMMIT"`: then nothing changes under you. Which tags there are: [releases](https://github.com/Mark-Life/monacula/releases). Read the [changelog](../CHANGELOG.md) before you take another one. All packages need the same one, or Blood says `is pinned twice with different rev`.

```sh
# the new commit for all packages at once
sed -i.old -E 's/rev: "[0-9a-f]{40}"/rev: "NEW COMMIT"/' package.blood

# fetch and build: a name that is gone is an error here
blood pkg lock && blood build
```

With `branch: "main"` the commit is in `package.lock`, and `blood pkg update` takes the newest. Keep `package.lock` in git: with the old one you are back.
