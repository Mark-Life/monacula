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

About fifteen minutes of your time, over some two hours: a pull request waits 25 to 40 minutes for its checks (there are two), and building the files takes 10 to 30.

You need your Mac, this repo, [Bun](https://bun.sh), and `gh` signed in. Copy each block as a whole. A block stops by itself at the first thing that goes wrong. **If you do not see what is written below it, do not go on:** look at [If a step goes wrong](#if-a-step-goes-wrong).

### 1. Make the key (once in a life)

Installed apps take new versions of this key only.

```sh
git switch main && git pull --ff-only &&
bun tools/app-release.ts key &&
open ~/.config/monacula-release
```

You see: `The key: …/.config/monacula-release/key.pem`, and a window with that file. Put the file into your password manager.

Now try the copy. Take it out of the password manager again, into Downloads. When `key.pem` lies there:

```sh
cmp ~/.config/monacula-release/key.pem ~/Downloads/key.pem &&
rm ~/Downloads/key.pem && echo "the copy is good"
```

You see: `the copy is good`. Only now go on.

### 2. Put the public half into the app (once)

```sh
sh tools/send.sh update-key "app: the key for updates" app/name.blood
```

It makes a pull request, waits for the checks, and merges. You see: `app/name.blood | 2 +-`, at the end `Merged. You are on main.`

### 3. Set the tag

```sh
git switch main && git pull --ff-only &&
bun tools/app-release.ts check release &&
git tag -a app-v0.1.0 -m "Monacula 0.1.0" &&
git push origin app-v0.1.0 &&
sh tools/wait.sh app.yml app-v0.1.0
```

You see: `The app: 0.1.0. The site offers: none. Key for updates:` and the public half of your key. Then GitHub builds the files. At the end: all jobs have a green mark, and one number.

### 4. Look at the draft

```sh
gh release view app-v0.1.0 --web
```

You see: **Draft**, the words for the release, four files `Monacula-…` and `SHA256SUMS`. Nobody else sees it.

Download `Monacula-macos-arm64.zip` there with your browser and open the app, as a user does. macOS refuses: System Settings, Privacy & Security, **Open Anyway**. Type, save, quit, start again. With a Windows PC: the same with `Monacula-Setup.exe`.

### 5. Sign

```sh
gh release download app-v0.1.0 --dir .deps/release --clobber &&
bun tools/app-release.ts make .deps/release
```

You see: a line for each system, then `Signed: .deps/release/latest.json`. It has compared the sums, and looked into each program for your key and the commit of the tag.

### 6. Publish

```sh
gh release edit app-v0.1.0 --draft=false --latest
```

You see: the address of the release. Now everybody can download it. Installed apps know nothing of it yet.

### 7. Write it into the site

```sh
git switch main && git pull --ff-only &&
bun tools/app-release.ts site .deps/release &&
sh tools/send.sh site-0.1.0 "site: Monacula 0.1.0" site/public site/pages
```

It downloads each file as a user does and compares it. You see: three lines with `ok`, `The site will offer: 0.1.0`, at the end `Merged. You are on main.`

### 8. Put the site online

```sh
git switch main && git pull --ff-only &&
sh tools/online.sh &&
(cd site/infra && bun install --frozen-lockfile --ignore-scripts && DO_NOT_TRACK=1 bunx alchemy deploy --stage prod) &&
sh tools/online.sh now
```

It waits for the checks of `main`, some ten minutes. You see: `ready: .deps/site … It offers: 0.1.0`. alchemy shows its plan, **one** Worker to update, and asks: yes. At the end: `online: 0.1.0`. In the app, "Look for a New Version" says that 0.1.0 is the newest version. Done.

### The next version

```sh
git switch main && git pull --ff-only &&
bun tools/app-release.ts version 0.2.0 &&
open -e app/NEWS.md
```

Write what is new under `## 0.2.0`, and save. The first line stands in the question "Update or later?". If you want longer words on GitHub, write them in [CHANGELOG.md](../CHANGELOG.md) under `## The editor, 0.2.0`. Then:

```sh
bun tools/app-release.ts check &&
sh tools/send.sh app-0.2.0 "app: version 0.2.0" app/name.blood app/package.blood app/NEWS.md CHANGELOG.md
```

You see: `The app: 0.2.0`, at the end `Merged. You are on main.` Then steps 3 to 8, with the new number in each block.

### If a step goes wrong

You may run each block again as a whole: what is done stays done. Only step 3 is different: see "already exists".

| What you see | What you do |
|---|---|
| "GitHub has started no checks", "GitHub has no run of" | The same command again. Still so after some minutes: look at [githubstatus.com](https://www.githubstatus.com) |
| The Mac slept, or the net was gone, while it waited | The same command again |
| "API rate limit exceeded" | GitHub wants a break. Within an hour: the same command again |
| "is not green", "Not all checks are green" | The message has the command that starts it again. Then the same command again |
| It is red again | The program has a fault. If there is a tag: nobody has the files yet, so you may set the tag again, see below |
| "tag 'app-v0.1.0' already exists" | It was set before. Run only the last two lines of step 3 |
| "has no key for updates" in step 3 | Steps 1 and 2. Step 1 never makes a second key |
| "You are on another branch" | `git switch main`, then the same command again |
| "Your main has commits that GitHub does not have" | Somebody has committed here by hand. Look at them, and bring them to GitHub by a pull request first |
| "The tag … is older than the key", or App says "no release without a key" | Step 2 came after step 3. Set the tag again: see below |
| "is not the public half of yours", "has another key than" | This computer has another key than the app. Take `key.pem` out of your password manager |
| "has no latest.json", "latest.json is of" | Step 5 is missing |
| "Publish the release first" | Step 6 is missing. Then step 7 as a whole |
| alchemy has no login | `(cd site/infra && bunx alchemy profile edit --add Cloudflare)`, then step 8 again |
| alchemy wants to **create** or **delete** something, or speaks of `bootstrap` | Say no. Nothing has changed. The site is online since January 2027, so there is only something to update |
| "offers another version than this checkout" | You said no to alchemy, or the net is slow: step 8 again |

Set a tag again, **only while the release is a draft**: bring the repair into `main` first.

```sh
gh release delete app-v0.1.0 --yes
git push origin :refs/tags/app-v0.1.0
git tag -d app-v0.1.0
```

If there is no draft yet, the first line says `release not found`: that is fine. Then step 3.

### If a release is bad

**First the site,** for then no more apps take it. With its checks this takes about an hour:

```sh
git switch main && git pull --ff-only &&
bun tools/app-release.ts back 0.1.0 &&
sh tools/send.sh back-0.1.0 "site: take back Monacula 0.1.0" site/public site/pages
```

You see: `The site will offer:` the version of before, or `no release`, and at the end `Merged. You are on main.` Then [step 8](#8-put-the-site-online): its last line names the version of before, or `online: no release`.

**Then the page on GitHub:**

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

Blood 0.0.28 has no registry for packages of others, so a release is a tag. First the checks. **Windows** runs only when you ask:

```sh
git switch main && git pull --ff-only &&
bun tools/release.ts &&
sh tools/wait.sh linux.yml main &&
sh tools/wait.sh site.yml main &&
gh workflow run windows.yml --ref main
```

You see: `26 packages, version 0.1.0, 0 wrong`, and green marks. Half a minute later, and then some 20 minutes of waiting:

```sh
sh tools/wait.sh windows.yml main
```

You see: a green mark for each job. Then the release:

```sh
mkdir -p .deps &&
bun tools/release.ts notes > .deps/notes.md &&
git tag -a v0.1.0 -m "Monacula packages 0.1.0" &&
git push origin v0.1.0 &&
gh release create v0.1.0 --verify-tag --latest=false --title "Monacula packages 0.1.0" --notes-file .deps/notes.md
```

You see: the address of the release. If the tag was set and the last line failed, run only the last line again. With Blood on your machine, `sh tools/outside.sh v0.1.0` then builds seven programs with the packages of that tag.

**The next version:** write a new block `## The packages, 0.2.0` at the top of the [changelog](../CHANGELOG.md), under its first words. Then:

```sh
bun tools/release.ts --write &&
sh tools/send.sh packages-0.2.0 "packages: version 0.2.0" CHANGELOG.md '*/package.blood'
```

The README keeps `branch: "main"`: the checks build it at the commit under test.

**If it is bad:** never delete or move the tag, for programs that name it would no longer build. Say it on the page, then repair it and release a higher number, such as `v0.1.1`.

```sh
gh release edit v0.1.0 --prerelease --title "Monacula packages 0.1.0, do not use"
```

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
