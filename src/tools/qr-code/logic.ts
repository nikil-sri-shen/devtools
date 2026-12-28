import qrcode from 'qrcode-generator'
import type { QrStyle } from '../../shared/preferences'

/** What the largest QR code can hold, in bytes, at each level of error correction. */
const MAX_BYTES = { L: 2953, M: 2331, Q: 1663, H: 1273 }
/** The three large corner markers are this many cells wide. */
const MARKER = 7
/** A logo hides cells, which error correction has to repair. More than this is a risk. */
const LOGO_SHARE = 0.22

export type Cells = { count: number; isDark: (row: number, column: number) => boolean }

export type CellsResult = { ok: true; cells: Cells | undefined } | { ok: false; message: string }

export type Preset = { name: string; dots: QrStyle['dots']; corners: QrStyle['corners'] }

export const presets: Preset[] = [
  { name: 'Classic', dots: 'square', corners: 'square' },
  { name: 'Rounded', dots: 'rounded', corners: 'rounded' },
  { name: 'Dots', dots: 'circle', corners: 'circle' },
]

/** A logo always gets the strongest error correction. */
export function levelFor(style: QrStyle, hasLogo: boolean): QrStyle['level'] {
  return hasLogo ? 'H' : style.level
}

export function makeCells(text: string, level: QrStyle['level'], hasLogo: boolean): CellsResult {
  if (text === '') return { ok: true, cells: undefined }
  const bytes = new TextEncoder().encode(text)
  if (bytes.length > MAX_BYTES[level]) {
    const [size, limit] = [bytes.length, MAX_BYTES[level]].map((value) => value.toLocaleString())
    const advice = level === 'L' ? '' : ' Lower error correction leaves more room.'
    return {
      ok: false,
      message: `The text is ${size} bytes, and a QR code with these settings holds ${limit}.${
        hasLogo ? ' Without a logo there is more room.' : advice
      }`,
    }
  }
  // The library turns each character into one byte, so it is given bytes instead of text.
  const data = String.fromCharCode(...bytes)
  let code = encode(data, 0, level)
  // In the smallest code, a logo would hide too much of the data.
  if (hasLogo && code.getModuleCount() === 21) code = encode(data, 2, level)
  return { ok: true, cells: { count: code.getModuleCount(), isDark: code.isDark } }
}

function encode(data: string, version: 0 | 2, level: QrStyle['level']) {
  const code = qrcode(version, level)
  code.addData(data)
  code.make()
  return code
}

/** The rows, and also the columns, of the middles of the small markers inside the code. */
export function alignmentCenters(count: number): number[] {
  const version = (count - 17) / 4
  if (version === 1) return []
  const amount = Math.floor(version / 7) + 2
  const step = version === 32 ? 26 : Math.ceil((count - 13) / (2 * amount - 2)) * 2
  const rest = Array.from({ length: amount - 1 }, (_, index) => count - 7 - index * step)
  return [6, ...rest.reverse()]
}

/** Measured in cells, with the margin included. */
export type Drawing = {
  width: number
  /** SVG path data, to be filled with the even-odd rule. */
  path: string
  logo: { at: number; width: number } | undefined
}

export function draw(
  cells: Cells,
  style: Pick<QrStyle, 'dots' | 'corners' | 'margin'>,
  hasLogo: boolean,
): Drawing {
  const { count } = cells
  const { margin } = style
  // Odd, like the number of cells, so the hole is exactly in the middle.
  const hole = hasLogo ? Math.floor((count * LOGO_SHARE - 1) / 2) * 2 + 1 : 0
  const holeStart = (count - hole) / 2
  const inHole = (at: number) => at >= holeStart && at < holeStart + hole
  const inMarker = (row: number, column: number) =>
    (row < MARKER && (column < MARKER || column >= count - MARKER)) ||
    (row >= count - MARKER && column < MARKER)

  const isDot = (row: number, column: number) =>
    row >= 0 &&
    column >= 0 &&
    row < count &&
    column < count &&
    !inMarker(row, column) &&
    !(inHole(row) && inHole(column)) &&
    cells.isDark(row, column)

  const centers = alignmentCenters(count)
  const centerNear = (at: number) => centers.find((center) => Math.abs(at - center) <= 2)
  const inSmallMarker = (row: number, column: number) => {
    const [middleRow, middleColumn] = [centerNear(row), centerNear(column)]
    if (middleRow === undefined || middleColumn === undefined) return false
    // There is no small marker where a large one is.
    return !inMarker(middleRow, middleColumn)
  }
  // Readers look for the small markers as whole shapes, and miss them as separate circles.
  const isJoined = (row: number, column: number) =>
    isDot(row, column) &&
    (style.dots === 'smooth' || (style.dots === 'circle' && inSmallMarker(row, column)))

  const parts: string[] = []
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < count; column++) {
      if (!isDot(row, column)) continue
      const [x, y] = [column + margin, row + margin]
      if (style.dots === 'rounded') parts.push(box(x, y, 1, 0.3))
      else if (style.dots === 'square') parts.push(box(x, y, 1, 0))
      else if (!isJoined(row, column)) parts.push(box(x + 0.04, y + 0.04, 0.92, 0.46))
      else {
        const [up, down] = [isJoined(row - 1, column), isJoined(row + 1, column)]
        const [left, right] = [isJoined(row, column - 1), isJoined(row, column + 1)]
        const radius = (...neighbours: boolean[]) => (neighbours.some(Boolean) ? 0 : 0.5)
        parts.push(
          box(
            x,
            y,
            1,
            radius(up, left),
            radius(up, right),
            radius(down, right),
            radius(down, left),
          ),
        )
      }
    }
  }

  const [outer, inner, center] = {
    square: [0, 0, 0],
    rounded: [2, 1.2, 0.9],
    circle: [3.5, 2.5, 1.5],
  }[style.corners] as [number, number, number]
  const far = margin + count - MARKER
  for (const [x, y] of [
    [margin, margin],
    [far, margin],
    [margin, far],
  ] as const) {
    parts.push(box(x, y, 7, outer), box(x + 1, y + 1, 5, inner), box(x + 2, y + 2, 3, center))
  }

  return {
    width: count + margin * 2,
    path: parts.join(''),
    logo: hasLogo ? { at: margin + holeStart + 0.5, width: hole - 1 } : undefined,
  }
}

/** A square with rounded corners, from the top left one clockwise. */
function box(x: number, y: number, width: number, a: number, b = a, c = a, d = a): string {
  const arc = (radius: number, dx: number, dy: number) =>
    radius ? `a${radius} ${radius} 0 0 1 ${dx * radius} ${dy * radius}` : ''
  const at = (value: number) => Number(value.toFixed(2))
  return (
    `M${at(x + a)} ${at(y)}H${at(x + width - b)}${arc(b, 1, 1)}V${at(y + width - c)}` +
    `${arc(c, -1, 1)}H${at(x + d)}${arc(d, -1, -1)}V${at(y + a)}${arc(a, 1, -1)}z`
  )
}

/** `logo` must be a data URL, and the colours must come from readPreferences() or a colour input. */
export function toSvg(drawing: Drawing, style: QrStyle, logo: string | null): string {
  const { width, path, logo: place } = drawing
  const background = style.transparent
    ? ''
    : `<rect width="${width}" height="${width}" fill="${style.background}"/>`
  const image =
    logo && place
      ? `<image x="${place.at}" y="${place.at}" width="${place.width}" height="${place.width}" href="${logo}"/>`
      : ''
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${style.size}" height="${style.size}" ` +
    `viewBox="0 0 ${width} ${width}">${background}` +
    `<path fill="${style.foreground}" fill-rule="evenodd" d="${path}"/>${image}</svg>`
  )
}

/** Relative luminance as in WCAG, from 0 for black to 1 for white. */
function luminance(color: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((at) => {
    const part = parseInt(color.slice(at, at + 2), 16) / 255
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

/** What could stop a phone from reading the code. `width` is from draw(). */
export function findWarnings(style: QrStyle, width: number): string[] {
  const warnings: string[] = []
  const code = luminance(style.foreground)
  const behind = style.transparent ? 1 : luminance(style.background)
  const contrast = (Math.max(code, behind) + 0.05) / (Math.min(code, behind) + 0.05)
  if (contrast < 4) warnings.push('The colours are too similar for many scanners.')
  else if (code > behind) {
    warnings.push('The code is lighter than its background, which some scanners cannot read.')
  }
  if (style.transparent) warnings.push('Put a transparent code on a light, even background.')
  if (style.margin < 2) warnings.push('Without a margin of 2 or more, the code is hard to find.')
  if (style.size / width < 3) {
    warnings.push('This much text needs a larger PNG, or the dots become too small.')
  }
  return warnings
}
