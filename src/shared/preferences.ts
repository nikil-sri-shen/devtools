export const PREFERENCES_KEY = 'devtools:preferences'

export const indents = [2, 4, 'tab'] as const
export type Indent = (typeof indents)[number]

export const themes = ['system', 'light', 'dark'] as const
export type Theme = (typeof themes)[number]

export const qrDots = ['square', 'rounded', 'circle', 'smooth'] as const
export const qrCorners = ['square', 'rounded', 'circle'] as const
/** From the least to the most error correction. */
export const qrLevels = ['L', 'M', 'Q', 'H'] as const
/** Pixels. */
export const qrSizes = [256, 512, 1024, 2048] as const
export const MAX_QR_MARGIN = 10

export type QrStyle = {
  dots: (typeof qrDots)[number]
  corners: (typeof qrCorners)[number]
  /** Colours are always written as #rrggbb. */
  foreground: string
  background: string
  transparent: boolean
  /** In cells. */
  margin: number
  level: (typeof qrLevels)[number]
  size: (typeof qrSizes)[number]
}

/** Saved in localStorage, so never add tool input here. */
export type Preferences = {
  indent: Indent
  ignoreWhitespace: boolean
  ignoreCase: boolean
  ignoreArrayOrder: boolean
  /** Field names separated by commas. */
  ignoredFields: string
  /** index.html reads this too. */
  theme: Theme
  sidebarCollapsed: boolean
  qr: QrStyle
}

function readQrStyle(value: unknown): QrStyle {
  const saved = (value ?? {}) as Partial<Record<keyof QrStyle, unknown>>
  const color = (text: unknown, fallback: string) =>
    typeof text === 'string' && /^#[\da-f]{6}$/i.test(text) ? text : fallback
  const { margin } = saved
  const marginIsValid = Number.isInteger(margin) && Number(margin) >= 0
  return {
    dots: qrDots.find((dots) => dots === saved.dots) ?? 'square',
    corners: qrCorners.find((corners) => corners === saved.corners) ?? 'square',
    foreground: color(saved.foreground, '#000000'),
    background: color(saved.background, '#ffffff'),
    transparent: saved.transparent === true,
    margin: marginIsValid ? Math.min(Number(margin), MAX_QR_MARGIN) : 4,
    level: qrLevels.find((level) => level === saved.level) ?? 'M',
    size: qrSizes.find((size) => size === saved.size) ?? 1024,
  }
}

export function readPreferences(): Preferences {
  let saved: Partial<Record<keyof Preferences, unknown>> | null = null
  try {
    saved = JSON.parse(localStorage.getItem(PREFERENCES_KEY) ?? 'null')
  } catch {
    // Storage is blocked or the saved text is damaged.
  }
  return {
    indent: indents.find((indent) => indent === saved?.indent) ?? 2,
    ignoreWhitespace: saved?.ignoreWhitespace === true,
    ignoreCase: saved?.ignoreCase === true,
    ignoreArrayOrder: saved?.ignoreArrayOrder === true,
    ignoredFields: typeof saved?.ignoredFields === 'string' ? saved.ignoredFields : '',
    theme: themes.find((theme) => theme === saved?.theme) ?? 'system',
    sidebarCollapsed: saved?.sidebarCollapsed === true,
    qr: readQrStyle(saved?.qr),
  }
}

export function savePreferences(changes: Partial<Preferences>): void {
  try {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ ...readPreferences(), ...changes }))
  } catch {
    // Not remembering a preference is fine.
  }
}
