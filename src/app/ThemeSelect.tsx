import { useState } from 'react'
import { readPreferences, themes, type Theme } from '../shared/preferences'
import { setTheme } from '../shared/theme'

const labels: Record<Theme, string> = { system: 'System', light: 'Light', dark: 'Dark' }

export function ThemeSelect() {
  const [theme, setChosen] = useState(() => readPreferences().theme)
  return (
    <label className="theme">
      Theme{' '}
      <select
        value={theme}
        onChange={(event) => {
          const next = themes.find((value) => value === event.target.value)
          if (!next) return
          setChosen(next)
          setTheme(next)
        }}
      >
        {themes.map((value) => (
          <option key={value} value={value}>
            {labels[value]}
          </option>
        ))}
      </select>
    </label>
  )
}
