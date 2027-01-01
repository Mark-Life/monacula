/** A color as it stands in a style sheet: "#6cb6ff". */
export type Hex = `#${string}`
type Rgb = { red: number; green: number; blue: number }

const DARK = 0.18

export function parse(hex: Hex): Rgb {
  const all = Number.parseInt(hex.slice(1), 16)
  return { red: all >> 16, green: (all >> 8) & 255, blue: all & 255 }
}

export function write({ red, green, blue }: Rgb): Hex {
  const all = (red << 16) | (green << 8) | blue
  return `#${all.toString(16).padStart(6, '0')}`
}

/** How bright a color looks, from 0 to 1. */
export function light({ red, green, blue }: Rgb): number {
  const linear = (part: number) => (part / 255) ** 2.2
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)
}

// Black letters on a light ground, white ones on a dark ground.
export const ink = (ground: Hex): Hex =>
  light(parse(ground)) > DARK ? '#000000' : '#ffffff'
