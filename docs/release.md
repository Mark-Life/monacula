# Releases

Blood 0.0.28 has no place to publish packages of others. A release is a tag in this repository, and others name the tag. Nothing here is released yet: until then take `branch: "main"`, as the [start](../README.md#five-minute-start) does.

## Before

```sh
bun tools/release.ts              # each package: name, version, license, what it needs; also the links in all texts
bun tools/surface.ts              # each public name has a line that explains it
sh tools/test.sh
sh tools/gate.sh
sh tools/examples.sh              # Linux, with Xvfb: opens each example and uses it
sh tools/outside.sh main          # fresh projects that take the packages from GitHub
```

All must end without an error. `Windows` under Actions must be green for the same commit.

## Release

Only the owner does this. First a commit on `main`: the version in all `package.blood` files and at the top of [CHANGELOG.md](../CHANGELOG.md), where "Not released yet" becomes the date. Under the first block of the README, this line:

> For a release put `tag: "v0.1.0"` in place of each `branch: "main"`, and read the README of that tag.

Then:

```sh
git switch main && git pull
git tag -a v0.1.0 -m "Monacula 0.1.0"
git push origin v0.1.0
sh tools/outside.sh v0.1.0        # the same check with the tag
gh release create v0.1.0 --verify-tag --title "Monacula 0.1.0" --notes-file CHANGELOG.md
```

The README itself keeps `branch: "main"`: its program and its packages are then always of the same commit, and the checks build them at the commit under test. A tag that is out is never moved: a mistake gets a new version.

## The app

[app.yml](../.github/workflows/app.yml) builds the files for macOS, Windows and Linux, unpacks each one, types, saves and compares the bytes. By hand under Actions, or by a push that changes how they are made: then the files stay with the run as "downloads", for 90 days.

The version is in `app/name.blood` and `app/package.blood`. For a release only the owner pushes a tag of its own:

```sh
git tag -a app-v0.1.0 -m "Monacula, the app, 0.1.0" && git push origin app-v0.1.0
```

The job then makes a **draft** with the three files and `SHA256SUMS`. Nobody else sees it until the owner publishes it. This last part has not run yet. The files are not signed.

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
