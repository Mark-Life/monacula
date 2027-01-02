# The app in a browser

The real Monacula app runs in a page: the same program as on the desktop, with tabs, search, themes, many carets and Markdown as a page. **It is not published yet, and it cannot save into a file yet.** You can build it and try it: [below](#for-developers).

![The app in Chromium](app-web.png)

| | In the page |
|---|---|
| Open a file | pick it or drop it. The app gets a **copy**: changes do not go into your file |
| Save | not yet. The text stays in the browser. "Copy the Whole Text" (Alt and C, on a Mac Control and C) takes it out |
| Come back | tabs with text are there again after a reload, a closed tab or a crash. Their order and carets are not kept, and settings last until you close the page |
| Not there | saving, several windows, pictures in Markdown, the settings file, language of a saved file (encoding, line breaks), updates |
| Largest file | 200 MB |

## Keys

The same as in the app, but a browser keeps some for itself. These have another one here, and the list of commands (F1) shows it:

| | Windows, Linux | Mac |
|---|---|---|
| New tab, close tab | Alt and T, Alt and W | Control and T, Control and W |
| A tab by its number | Alt and 1 to 9 | Control and 1 to 9 |
| Next and last tab | Alt and ] or [ | Control and ] or [ |
| Go to a line | Ctrl and G, or Alt and L | Control and L |
| Size of the letters | Alt and =, -, 0 | Control and =, -, 0 |
| Wrap lines | Alt and Z | Control and Z |
| Copy the whole text | Alt and C | Control and C |
| All commands | F1, Ctrl, Shift and P | F1, Command, Shift and P |

On keyboards of other countries the letter on the key counts, and the place where the key has no Latin letter.

To leave the page with the keyboard: Escape, then Tab. When Escape has closed something or given up a selection, press it once more. Without the keys the page shows no caret that blinks. The browser's own search does not find words in the page, so Ctrl or Command and F opens that of the app.

## Unsaved text

This is what the page can promise.

**Typed text survives a crash of the browser.** The first change of each text is written at once. After that it is written 1 s after the last key, and at the latest 4 s after the first one. So at most the last 5 seconds are missing, as on the desktop.

**But the browser owns the store, and can delete it.** So save what matters into a file.

| What happens | Your unsaved text |
|---|---|
| The browser crashes or is killed | there at the next visit |
| You close or reload the tab | there. If the last keys are not written yet, the browser asks before it closes |
| The browser freezes a tab in the background, or throws it away | there: it is written as soon as the tab is hidden |
| The same page in two tabs | each tab has its own text. When you look at a tab, it says how many texts are open in others, and it never writes over them. When you close one, its text goes to the other, at the moment you go to that tab |
| The disk is full, or the browser gives no more room | stays in the window, and the page says so: in the title, in the status bar and when you save. Written when there is room: with your next change, or within about half a minute |
| A private window | Chrome: kept until you close the window. Firefox and Safari's engine keep nothing, and the page says so |
| You clear the data of the site, with the page open | stays in the window, and is written again within about 11 s |
| You clear the data of the site, with the page closed | **gone** |
| The disk gets full while the page is closed | the browser can delete all data of a site: **gone** |
| Safari, 7 days of use without a visit | Safari can delete it: **gone**. Not for an app on the home screen |
| The power goes | should be there, for each write is flushed. Not tried |

- **We ask the browser to keep the data** when the first draft is written. Then a full disk does not delete it. Chrome and Safari decide alone, Firefox asks you.
- **Safari, one case more.** The first change after a start makes a new file, and WebKit makes none while a page goes away. So the first change is written at once. If the page goes away before that file is made, what was typed since the start is lost. We have not seen it: 14 rounds of typing for 0.2 to 3 s into a text that had just come back, each with a reload, lost nothing in WebKit 27.2, nor in Chromium and Firefox.
- **A page that is very busy** writes a little later. The oldest change lost in 189 kills was 4.8 s old, in WebKit on a loaded machine.
- The text lies on your computer, in the store of this site, not encrypted. Nothing is sent anywhere.

Tried with the browsers of Playwright 1.66: Chromium 161, Firefox 162, WebKit 27.2, on Linux, without a window. Not tried: Safari itself, a phone, macOS, Windows. What browsers delete by themselves is from their documentation: [limits and cleaning](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria), [the 7 days of Safari](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/).

## For developers

The app, as a folder that works from any address. Needs `wasm-ld` and Bun:

```sh
sh web/app.sh .deps/webapp
bun web/serve.ts .deps/webapp                    # the page
sh web/check/get.sh chromium firefox webkit
bun web/app/check.ts .deps/webapp firefox 5      # the check, with 5 kills
```

Only its drafts, with a small page:

```sh
sh files/web/build.sh .deps/drafts          # needs wasm-ld and Bun
bun files/web/check.ts .deps/drafts firefox 15     # 15 kills
bun web/serve.ts .deps/drafts               # the page, to type into it
```

How it works: [the app](../DESIGN.md#the-app-in-a-browser), [drafts](../DESIGN.md#drafts-in-a-browser). Times: [the app](speed.md#the-app-in-a-browser), [drafts](speed.md#drafts-in-a-browser).
