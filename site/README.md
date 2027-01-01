# The public site

The start page, the docs and the demo of `monacula.mark-life.com`, as one folder of plain files. It is not online yet.

![The start page and the docs, dark and light](../docs/site.png)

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
| `DEMO=FOLDER` | uses a demo that [web/build.sh](../web/build.sh) has already built |
| `VERSION=0.1.0` | builds the pages as they will be with that release. `site/check.ts` then checks the downloads too |

blood-web needs Blood 0.0.30, and the packages use 0.0.28. `site/blood.sh` downloads 0.0.30 into `.deps` and checks its sum. The Blood on your machine does not change.

| To change | Do this |
|---|---|
| The release | Write its number into `VERSION` in `pages/release.blood`. The pages then show the downloads. Without a number they say that there is no release |
| The numbers on the start page | Edit `pages/facts.blood`. The build stops if [docs/speed.md](../docs/speed.md) has another number in that place |
| The docs pages | Add a line to the table at the top of `pages/docs.blood` |
| The pictures of the demo, and the cards for links | `bun site/pictures.ts DEMO`, with the demo as a folder |
| `pictures/app-dark.webp`, `app-light.webp` | `monacula --theme dark --shot PNG docs/sample/colors.ts` on Linux, with the window in `app/state.blood` set to 720 by 570 points, for larger letters |
| Notices for the code of others | `public/NOTICE.txt`. The demo brings its own |

## Going online

`infra/alchemy.run.ts` describes one Cloudflare Worker that serves the files. It has no code of its own.

| Stage | Address |
|---|---|
| `prod` | `monacula.mark-life.com` |
| any other, such as `pr-12` | its own address on `workers.dev` |

CI checks the types in this file, and that the commands below start. It has never been run against Cloudflare.

```sh
cd site/infra
bun install --frozen-lockfile

# Signs in. Or set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.
bunx alchemy profile edit --add Cloudflare

# Once for each account: the store where alchemy keeps what it has made.
bunx alchemy state bootstrap

# Makes a preview.
bunx alchemy deploy --stage pr-12

# Removes it again.
bunx alchemy destroy --stage pr-12
bunx alchemy deploy --stage prod
```

alchemy sends usage data to its makers: `DO_NOT_TRACK=1` stops that.

`app.monacula.mark-life.com` is reserved for a later web app. Nothing here uses it.
