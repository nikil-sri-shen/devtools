export const PREFERENCES_KEY = 'devtools:preferences'

export const indents = [2, 4, 'tab'] as const
export type Indent = (typeof indents)[number]

/** Saved in localStorage, so never add tool input here. */
export type Preferences = {
  indent: Indent
  ignoreWhitespace: boolean
  ignoreCase: boolean
  ignoreArrayOrder: boolean
  /** Field names separated by commas. */
  ignoredFields: string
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
  }
}

export function savePreferences(changes: Partial<Preferences>): void {
  try {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ ...readPreferences(), ...changes }))
  } catch {
    // Not remembering a preference is fine.
  }
}
