import type { CSSProperties, KeyboardEvent, ReactNode } from 'react'
import { useToolState } from './toolState'

type Props = {
  /** The tool id. Each tool keeps its own widths. */
  tool: string
  left: ReactNode
  right: ReactNode
}

const MIN = 20
const MAX = 80

/** Two panels with a line between them that can be dragged. On narrow screens they are stacked. */
export function Split({ tool, left, right }: Props) {
  const [percent, setPercent] = useToolState(`${tool}:split`, 50)
  const move = (to: number) => setPercent(Math.min(MAX, Math.max(MIN, to)))

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowLeft') move(percent - 5)
    else if (event.key === 'ArrowRight') move(percent + 5)
    else if (event.key === 'Home') move(MIN)
    else if (event.key === 'End') move(MAX)
    else return
    event.preventDefault()
  }

  return (
    <div className="split" style={{ '--split': `${percent}%` } as CSSProperties}>
      {left}
      <div
        className="split-line"
        role="separator"
        aria-orientation="vertical"
        aria-label="Width of the panels"
        aria-valuenow={Math.round(percent)}
        aria-valuemin={MIN}
        aria-valuemax={MAX}
        tabIndex={0}
        title="Drag to resize. Double-click to make both the same."
        onKeyDown={onKeyDown}
        onDoubleClick={() => move(50)}
        onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
        onPointerMove={(event) => {
          const box = event.currentTarget.parentElement?.getBoundingClientRect()
          if (!box || !event.currentTarget.hasPointerCapture(event.pointerId)) return
          move(((event.clientX - box.left) / box.width) * 100)
        }}
      />
      {right}
    </div>
  )
}
