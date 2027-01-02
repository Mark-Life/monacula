# Releases

There is no release yet. Until there is one, use `branch: "main"`, as the [five-minute start](../README.md#five-minute-start) does, or a commit: [for those who use it](#for-those-who-use-it).

The rest of this page is for the owner: how to make a release. Blood 0.0.28 has no registry for other people's packages, so a release is a tag in this repository, and other projects name that tag.

## Before

```sh
# each package: name, version, license, what it needs; also the links in all
# texts
bun tools/release.ts

# each public name has a line that explains it
bun tools/surface.ts
sh tools/test.sh
sh tools/gate.sh

# the program on the page of each package: does it build, what does it print,
# how large is it
bun tools/readmes.ts

# Linux, with Xvfb: opens each example and uses it
sh tools/examples.sh

# fresh projects that take the packages from GitHub
sh tools/outside.sh main
```

Each command must end without an error. `Windows` under Actions must be green for the same commit.

## Release

Only the owner does this. First a commit on `main`: the version in all `package.blood` files and at the top of [CHANGELOG.md](../CHANGELOG.md), where "Not released yet" becomes the date. Under the first block of the README, this line:

> For a release put `tag: "v0.1.0"` in place of each `branch: "main"`, and read the README of that tag.

Then:

```sh
git switch main && git pull
git tag -a v0.1.0 -m "Monacula 0.1.0"
git push origin v0.1.0
sh tools/outside.sh v0.1.0  # the same check with the tag
gh release create v0.1.0 --verify-tag --title "Monacula 0.1.0" \
    --notes-file CHANGELOG.md
```

The README itself keeps `branch: "main"`: its program and its packages are then always of the same commit, and the checks build them at the commit under test. A tag that is out is never moved: a mistake gets a new version.

## The app

[app.yml](../.github/workflows/app.yml) builds the files for macOS, Windows and Linux, unpacks each one, types, saves, compares the bytes, and updates one version to the next. By hand under Actions, or by a push that changes how they are made: then the files stay with the run as "downloads", for 90 days. Nothing of this section has been done for real yet. What an installed app does with it: [updates.md](updates.md).

### Once: the key

Installed apps take new versions of one key only. You make it, on your own computer, and it never leaves that computer but for your password manager.

```sh
# writes the key into ~/.config/monacula-release, and its public half into
# app/name.blood
bun tools/app-release.ts key
```

1. Put `~/.config/monacula-release/key.pem` into your password manager. **Without it no installed app takes a new version ever again.** Whoever else has it can put any program on the computers of all users.
2. Commit `app/name.blood` by a pull request. Until then the key there is empty: such an app looks for nothing, and `app/built.sh` refuses to build a release.

### Each time

```sh
# for the first one all is there already
bun tools/app-release.ts version 0.1.0

# what is new; its first line stands in the question of the app
$EDITOR app/NEWS.md
```

Commit both to `main` by a pull request, and wait until App is green. Then:

```sh
git switch main && git pull
git tag -a app-v0.1.0 -m "Monacula, the app, 0.1.0" && git push origin app-v0.1.0
```

The job makes a **draft** with the four files and `SHA256SUMS`. Nobody else sees it. Take them, and sign the list on your computer:

```sh
gh release download app-v0.1.0 --dir .deps/release

# checks the sums, the key and the commit in each program, also in the
# installer; writes notes.md and latest.json
bun tools/app-release.ts make .deps/release
```

Now start the app out of `.deps/release` on a Mac and on Windows, by hand. Then, in this order:

```sh
gh release edit app-v0.1.0 --notes-file .deps/release/notes.md --draft=false
```

Open one of the addresses in `latest.json`: the file has to come. Last of all the [site](../site/README.md#going-online), by a pull request and a new `prod`: `latest.json` goes to `site/public/releases/latest.json`, and the number into `site/pages/release.blood`. Once it stands at `https://monacula.mark-life.com/releases/latest.json`, all apps see it.

`bun tools/app-release.ts dry FOLDER` tries it with the "downloads" of a run, in a checkout of the same commit, and a key that it throws away. It makes the same checks but three: that the programs are builds for a release, that they know the key, and that the tag fits. Each run of app.yml does so too.

### If a release is bad

Put the `latest.json` of before back on the site: no more apps take it. Those that did already need a **newer** number: an app never goes to an older one by itself. Never change the files of a release that is out: their sums are signed.

## For those who use it

Each package has a page with its whole `package.blood` to copy: [which package to take](choose.md). Or let Blood write it:

```sh
blood pkg add github:Mark-Life/monacula@v0.1.0 --path=rich --name=monacula.rich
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

Until the first tag, name a commit in place of the branch, so that nothing changes under you: `rev: "FULL COMMIT"`. Read the [changelog](../CHANGELOG.md) before you take another one. All packages need the same one, or Blood says `is pinned twice with different rev`.

```sh
# the new commit for all packages at once
sed -i.old -E 's/rev: "[0-9a-f]{40}"/rev: "NEW COMMIT"/' package.blood

# fetch and build: a name that is gone is an error here
blood pkg lock && blood build
```

With `branch: "main"` the commit is in `package.lock`, and `blood pkg update` takes the newest. Keep `package.lock` in git: with the old one you are back.
