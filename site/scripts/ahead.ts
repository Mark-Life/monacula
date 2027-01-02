// A link under the mouse or a finger: what its page needs comes before the press. Chrome does more by itself: `AHEAD` in site/pages/main.blood.
export function ahead() {
  // One page melts into the next. Firefox calls it an error when the window is hidden meanwhile.
  for (const name of ['pageswap', 'pagereveal']) addEventListener(name, e => { const { viewTransition: melt } = e as PageSwapEvent; for (const end of [melt?.ready, melt?.finished]) end?.catch(() => {}) })
  if (HTMLScriptElement.supports?.('speculationrules')) return
  const known = new Set([location.pathname])
  const near = async (e: Event) => {
    const link = (e.target as Element).closest?.('a')
    if (!link || link.origin !== location.origin || !link.pathname.endsWith('/') || link.pathname.startsWith('/demo/') || known.has(link.pathname)) return
    known.add(link.pathname)
    try {
      const page = await (await fetch(link.href)).text()
      await Promise.all([...page.matchAll(/(?:href|src)="(\/(?:assets|films)\/[^"]+\.(?:css|js|mp4))"/g)].map(([, file]) => fetch(file!)))
    } catch { /* The press then asks again. */ }
  }
  for (const name of ['pointerover', 'touchstart', 'focusin']) addEventListener(name, near, { passive: true })
}
