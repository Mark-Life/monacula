# The public site

The start page, the docs and the demo of `monacula.mark-life.com`, as one folder of plain files.

![The start page and the docs](../docs/site.png)

The pages are written in Blood with [blood-web](https://github.com/anomalyco/blood-web). The docs are the `.md` files of this repo. To change a docs page, change its file.

```sh
# Builds everything: pages, docs, search and demo.
sh site/build.sh .deps/site

# Shows it on http://127.0.0.1:8124, with the rules of Cloudflare.
bun site/serve.ts .deps/site

# Checks links, sizes and names in code, then the pages in a browser.
sh web/check/get.sh chromium
bun site/check.ts .deps/site
```

| Before `site/build.sh` | Does |
|---|---|
| `TEST=1` | also runs the tests of the pages |
| `DEMO=FOLDER` | uses a demo that [web/build.sh](../web/build.sh) has already built, with `STAGE=site/stage` |
| `VERSION=0.1.0` | builds the pages as they will be with that release. `site/check.ts` then checks the downloads too |

blood-web needs Blood 0.0.30, and the packages use 0.0.28. `site/blood.sh` downloads 0.0.30 into `.deps` and checks its sum. The Blood on your machine does not change.

| To change | Do this |
|---|---|
| The release | `bun tools/app-release.ts site FOLDER` writes `VERSION` in `pages/release.blood`, and the signed list for the updates into `public/releases`: [release.md](../docs/release.md#7-write-it-into-the-site). The pages then show the downloads. Without a number they say that there is no release |
| The numbers on the start page | Edit `pages/facts.blood`. The build stops if [docs/speed.md](../docs/speed.md) has another number in that place |
| The docs pages | Add a line to the table at the top of `pages/docs.blood`. Only pages for those who use Monacula stand there. The address of a page that goes leads to its file on GitHub: `GONE` in the same file |
| How a docs page looks | `pages/guide.blood` draws it, with `styles/docs.css`. `scripts/docs.ts` runs the film on the start page. The bar, the films, their buttons and the foot are the same on all pages: `pages/frame.blood` and `styles/common.css` |
| The cards for links, and the picture above | `bun site/pictures.ts .deps/site`, after a build |
| The films | Put a short `.mp4` without sound into `public/films`, and name it in `data-films`: `scripts/film.ts` says what can stand there. The page draws it in two colors |
| The sounds | `sounds.ts` mixes them from [blood-sound](https://github.com/anomalyco/blood-sound) and writes `public/sounds`. A film on the first page has the sound of its name. `scripts/sound.ts` plays them, from the first click or key on |
| The editor on the first page | `stage/`: its script, its colors, and the texts in it. The program is that of [examples/show](../examples/show/README.md), and `stage/after` has the same after a change |
| Notices for the code of others | `public/NOTICE.txt`. The demo brings its own |

## Going online

`infra/alchemy.run.ts` describes one Cloudflare Worker that serves the files. It has no code of its own.

| Stage | Address |
|---|---|
| `prod` | `monacula.mark-life.com` |
| any other, such as `pr-12` | its own address on `workers.dev` |

CI checks the types in this file, and that the commands below start. It puts nothing online.

```sh
cd site/infra
bun install --frozen-lockfile

# Signs in. Or set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.
bunx alchemy profile edit --add Cloudflare

# Makes a preview. It asks first: say no if it wants to make or change a "state
# store", for other projects use the same one.
bunx alchemy deploy --stage pr-12

# Removes it again.
bunx alchemy destroy --stage pr-12
```

`prod` takes the files that CI has built and checked for `main`, so nothing has to be built here:

```sh
sh tools/online.sh && (cd site/infra && bunx alchemy deploy --stage prod)
sh tools/online.sh now
```

alchemy sends usage data to its makers: `DO_NOT_TRACK=1` stops that.

`app.monacula.mark-life.com` is reserved for a later web app. Nothing here uses it.
