import { matchPath, useLocation, useNavigate } from 'react-router'
import { tools } from '../tools/registry'
import { setToolState } from './toolState'

type Props = {
  /** What is opened, for screen readers when a page has more than one menu. */
  label?: string
  /** A function is only called when opening, for text that is slow to make. */
  text: string | (() => string)
}

/** Copies text into another tool and goes there. It replaces what that tool had as input. */
export function OpenInMenu({ label = 'Open output in', text }: Props) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const targets = tools
    .filter(({ path }) => !matchPath(path, pathname))
    .flatMap(({ path, openIn = [] }) => openIn.map((target) => ({ ...target, path })))

  return (
    <select
      aria-label={label}
      disabled={!text}
      value=""
      onChange={(event) => {
        const target = targets.find(({ name }) => name === event.target.value)
        if (!target) return
        const state = target.state(typeof text === 'string' ? text : text())
        for (const [key, value] of Object.entries(state)) setToolState(key, value)
        void navigate(target.path)
      }}
    >
      <option value="" disabled hidden>
        Open in...
      </option>
      {targets.map(({ name }) => (
        <option key={name}>{name}</option>
      ))}
    </select>
  )
}
