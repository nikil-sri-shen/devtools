import { savePreferences, type Theme } from './preferences'

const listeners = new Set<() => void>()

/** Changes the page at once and remembers the choice. index.html applies it after a refresh. */
export function setTheme(theme: Theme): void {
  savePreferences({ theme })
  // Without a value, the style sheet follows the system.
  document.documentElement.style.colorScheme = theme === 'system' ? '' : theme
  for (const listener of listeners) listener()
}

/** For parts that cannot follow the CSS color scheme. Calls back now and after every change. */
export function watchDark(onDark: (dark: boolean) => void): void {
  const system = window.matchMedia('(prefers-color-scheme: dark)')
  const update = () => {
    // The style is used instead of the saved choice, because storage can be blocked.
    const chosen = document.documentElement.style.colorScheme
    onDark(chosen === '' ? system.matches : chosen === 'dark')
  }
  listeners.add(update)
  system.addEventListener('change', update)
  update()
}
