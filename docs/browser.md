# Unsaved text in a browser

The app does not run in a browser yet. What keeps its unsaved text there is done and tested, with a small page. This is what it can promise.

**Typed text survives a crash of the browser.** It is written 1 s after the last key, and at the latest 4 s after the first one. So at most the last 5 seconds are missing, as on the desktop.

**But the browser owns the store, and can delete it.** So save what matters into a file.

| What happens | Your unsaved text |
|---|---|
| The browser crashes or is killed | there at the next visit |
| You close or reload the tab | there. If the last keys are not written yet, the browser asks before it closes |
| The browser freezes a tab in the background, or throws it away | there: it is written as soon as the tab is hidden |
| The same page in two tabs | each tab has its own text. When you look at a tab, it says how many texts are open in others, and it never writes over them. When you close one, its text goes to the other, at the moment you go to that tab |
| The disk is full, or the browser gives no more room | stays in the window, and the page says so. Written when there is room: with your next change, or within about half a minute |
| A private window | Chrome: kept until you close the window. Firefox and Safari's engine keep nothing, and the page says so |
| You clear the data of the site, with the page open | stays in the window, and is written again within about 11 s |
| You clear the data of the site, with the page closed | **gone** |
| The disk gets full while the page is closed | the browser can delete all data of a site: **gone** |
| Safari, 7 days of use without a visit | Safari can delete it: **gone**. Not for an app on the home screen |
| The power goes | should be there, for each write is flushed. Not tried |

- **We ask the browser to keep the data** when the first draft is written. Then a full disk does not delete it. Chrome and Safari decide alone, Firefox asks you.
- **Safari, one case more.** The first change after a start makes a new file, and WebKit makes none while a page goes away. Type into a text that has just come back, close the tab in the same second and say yes to the question: that change is lost.
- **A page that is very busy** writes a little later. The oldest change lost in 189 kills was 4.8 s old, in WebKit on a loaded machine.
- The text lies on your computer, in the store of this site, not encrypted. Nothing is sent anywhere.

Tried with the browsers of Playwright 1.66: Chromium 161, Firefox 162, WebKit 27.2, on Linux, without a window. Not tried: Safari itself, a phone, macOS, Windows. What browsers delete by themselves is from their documentation: [limits and cleaning](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria), [the 7 days of Safari](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/).

## For developers

```sh
sh web/check/get.sh chromium firefox webkit
sh files/web/build.sh .deps/drafts          # needs wasm-ld and Bun
bun files/web/check.ts .deps/drafts firefox 15     # 15 kills
bun web/serve.ts .deps/drafts               # the page, to type into it
```

How it works: [DESIGN.md](../DESIGN.md#drafts-in-a-browser). Times: [speed.md](speed.md#drafts-in-a-browser).
