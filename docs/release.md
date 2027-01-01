# Releases

There is no release yet. Until there is one, use `branch: "main"`, as the [five-minute start](../README.md#five-minute-start) does.

This page is for the owner: how to make a release. Blood 0.0.28 has no registry for other people's packages, so a release is a tag in this repository, and other projects name that tag.

## Before

```sh
# each package: name, version, license, what it needs; also the links in all
# texts
bun tools/release.ts

# each public name has a line that explains it
bun tools/surface.ts
sh tools/test.sh
sh tools/gate.sh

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

```sh
blood pkg add github:Mark-Life/monacula@v0.1.0 --path=rich --name=monacula.rich
```

This writes the package and its address into `package.blood`. It works so for all packages without a window; three need more words:

| Package | Add |
|---|---|
| `files` | `--caps Clock,Fs,Random,Scheduler --allow-ffi` |
| `lsp-run` | `--caps Env,Fs,Process,Scheduler` |
| `rich-copy` | `--allow-ffi` |

For `view`, `editor`, `host`, `window`, `diff-view`, `diff-window` and `hints` the command of Blood 0.0.28 is refused, also with `--allow-ffi`: they need `ui`, which has to be allowed too. Write them into `package.blood` by hand, with `ui`, as in the [README](../README.md#five-minute-start) or in the `package.blood` of an [example](../examples).

Without a tag: `--rev=` and a full commit. `package.lock` keeps the exact commit; `blood pkg update` takes a newer one of a branch.

Each package brings its own `LICENSE`. `colors`, `languages` and `themes` hold work of others: they bring `NOTICE` and `licenses/` too. Whoever hands on a program with them hands on these files as well.
