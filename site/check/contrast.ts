/** Runs in the page: each text whose color is too close to its ground, 4.5 to 1 by WCAG AA. Keywords in the red of Blood have 3.5. A canvas turns any CSS color into bytes. */
export function weakTexts() {
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  type Bytes = [number, number, number]
  const over = (color: string, ground: Bytes): Bytes => {
    for (const c of [`rgb(${ground.join()})`, color]) { pen.fillStyle = c; pen.fillRect(0, 0, 1, 1) }
    const [r, g, b] = pen.getImageData(0, 0, 1, 1).data
    return [r!, g!, b!]
  }
  const groundOf = (e: Element): Bytes => over(getComputedStyle(e).backgroundColor, e.parentElement ? groundOf(e.parentElement) : [255, 255, 255])
  const light = (c: Bytes) => {
    const [r, g, b] = c.map(x => x / 255).map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05
  }
  const seen = [...document.body.querySelectorAll('*')].filter(e => e.checkVisibility() && [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue!.trim()))
  return seen.flatMap(e => {
    const ground = groundOf(e), [a, b] = [light(ground), light(over(getComputedStyle(e).color, ground))]
    const ratio = Math.max(a, b) / Math.min(a, b)
    return ratio < (getComputedStyle(e).color === 'rgb(220, 31, 58)' && e.closest('code') ? 3.5 : 4.5) ? [`${e.textContent!.trim().slice(0, 30)}: ${ratio.toFixed(2)}`] : []
  }).join('\n')
}
