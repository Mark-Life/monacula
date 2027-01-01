# The public site

The page, the docs and the demo of `monacula.mark-life.com`, as one folder of plain files. It is not online yet.

![The page and the docs, dark and light](../docs/site.png)

It is written in Blood with [blood-web](https://github.com/anomalyco/blood-web), and the docs are the `.md` files of this repo: change those, not copies.

```sh
sh site/build.sh .deps/site          # all of it: pages, docs, search, demo
bun site/serve.ts .deps/site         # http://127.0.0.1:8124, with the rules of Cloudflare
sh web/check/get.sh chromium
bun site/check.ts .deps/site         # links, sizes, names in code, then the pages in Chromium
```

- `TEST=1` before `site/build.sh` runs the tests of the pages too. `DEMO=FOLDER` takes a demo that [web/build.sh](../web/build.sh) has written before.
- blood-web needs Blood 0.0.30, the packages use 0.0.28. `site/blood.sh` loads 0.0.30 into `.deps` and checks its sum: the Blood on your machine stays as it is.
- Notices of others for the pages: `public/NOTICE.txt`. Those of the demo come with the demo.
- The pictures of the app, `pictures/app-dark.webp` and `app-light.webp`: `monacula --theme dark --shot PNG docs/sample/colors.ts` on Linux, with the window of `app/state.blood` at 720 by 570 points for larger letters.
- A new docs page: one line in the table at the top of `pages/docs.blood`.
- Numbers on the page are in `pages/facts.blood`. The build stops when that place in [docs/speed.md](../docs/speed.md) has another one.
- A release: write its number into `VERSION` in `pages/release.blood`, and the page offers the files instead of saying that there are none.

## Going online

`infra/alchemy.run.ts` describes one Cloudflare Worker that has files and no code of its own.

| Stage | Address |
|---|---|
| `prod` | `monacula.mark-life.com` |
| any other, as `pr-12` | an address of its own on `workers.dev` |

CI checks the types of this file and that the commands below start. It has never been run against Cloudflare.

```sh
cd site/infra
bun install --frozen-lockfile
bunx alchemy profile edit --add Cloudflare   # signs in; or set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN
bunx alchemy state bootstrap                 # once for an account: where alchemy remembers what it made
bunx alchemy deploy --stage pr-12            # a preview
bunx alchemy destroy --stage pr-12           # and away again
bunx alchemy deploy --stage prod
```

alchemy sends usage data to its makers: `DO_NOT_TRACK=1` stops that.

`app.monacula.mark-life.com` is kept free for the web app that comes later. Nothing here uses it.
