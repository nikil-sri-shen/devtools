import { useState } from 'react'
import { Icon, type IconName } from '../shared/Icon'
import { readPreferences, themes, type Theme } from '../shared/preferences'
import { setTheme } from '../shared/theme'

const choices: Record<Theme, { label: string; icon: IconName }> = {
  system: { label: 'System', icon: 'monitor' },
  light: { label: 'Light', icon: 'sun' },
  dark: { label: 'Dark', icon: 'moon' },
}

export function ThemeSelect() {
  const [theme, setChosen] = useState(() => readPreferences().theme)
  return (
    <div className="theme" role="radiogroup" aria-label="Theme">
      {themes.map((value) => (
        <label key={value} title={`${choices[value].label} theme`}>
          <input
            type="radio"
            name="theme"
            aria-label={choices[value].label}
            checked={theme === value}
            onChange={() => {
              setChosen(value)
              setTheme(value)
            }}
          />
          <Icon name={choices[value].icon} />
        </label>
      ))}
    </div>
  )
}
