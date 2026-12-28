import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent } from 'react'
import {
  childCount,
  describeRow,
  guideDepths,
  includesSorted,
  lowerBound,
  type Expanded,
  type Tree,
} from './logic'

/** Must match the height of .tree-row in app.css. */
const ROW_HEIGHT = 24
/** The width of one level. Must match the width of .tree-toggle in app.css. */
const INDENT = 20
/** Rows drawn above and below the visible part. */
const EXTRA_ROWS = 10
/** Browsers limit the height of an element. Above this, scrolling moves faster than the rows. */
const MAX_HEIGHT = 15_000_000

/** A new object for each selection, so selecting the same value again scrolls back to it. */
export type Selection = { index: number }

type Props = {
  tree: Tree
  expanded: Expanded
  /** From visibleRows(). */
  rows: number[]
  matches: number[]
  selection: Selection
  onSelect: (index: number) => void
  onToggle: (index: number) => void
}

function kindOf(preview: string): string {
  if (preview.startsWith('"')) return 'json-string'
  if (/^[-\d]/.test(preview)) return 'json-number'
  return /^[[{]/.test(preview) ? 'json-size' : 'json-word'
}

/** The dotted lines that link a row to its parent and siblings. One path, however deep the row is. */
function Guides({ tree, index }: { tree: Tree; index: number }) {
  const depth = tree.depths[index] ?? 0
  if (depth === 0) return null
  const x = (level: number) => level * INDENT + INDENT / 2 + 0.5
  const middle = ROW_HEIGHT / 2 + 0.5
  const through = guideDepths(tree, index).map((level) => `M${x(level)} 0V${ROW_HEIGHT}`)
  const own = `M${x(depth)} 0V${middle}H${(depth + 1) * INDENT}`
  return (
    <svg className="tree-guides" width={(depth + 1) * INDENT} height={ROW_HEIGHT} aria-hidden>
      <path d={through.join('') + own} />
    </svg>
  )
}

/** Draws only the rows that can be seen, because there can be millions. */
export function TreeView({ tree, expanded, rows, matches, selection, onSelect, onToggle }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const [view, setView] = useState({ top: 0, height: 600 })

  const fullHeight = rows.length * ROW_HEIGHT
  const height = Math.min(fullHeight, MAX_HEIGHT)
  const scale = height > view.height ? (fullHeight - view.height) / (height - view.height) : 1
  const offset = view.top * scale
  const first = Math.max(0, Math.min(rows.length, Math.floor(offset / ROW_HEIGHT)) - EXTRA_ROWS)
  const last = Math.ceil((offset + view.height) / ROW_HEIGHT) + EXTRA_ROWS

  useEffect(() => {
    const element = scroller.current
    if (!element) return
    const observer = new ResizeObserver(() =>
      setView({ top: element.scrollTop, height: element.clientHeight }),
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const scrollToSelection = useEffectEvent(() => {
    const element = scroller.current
    if (!element) return
    const top = lowerBound(rows, selection.index) * ROW_HEIGHT
    const viewHeight = element.clientHeight
    const current = element.scrollTop * scale
    if (top < current) element.scrollTop = top / scale
    else if (top + ROW_HEIGHT > current + viewHeight) {
      element.scrollTop = (top + ROW_HEIGHT - viewHeight) / scale
    }
  })
  useEffect(() => scrollToSelection(), [selection])

  function handleKey(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const { index } = selection
    const row = lowerBound(rows, index)
    const page = Math.max(1, Math.floor(view.height / ROW_HEIGHT) - 1)
    const open = expanded[index] === 1
    const hasChildren = childCount(tree.nodes[index]) > 0
    const go = (to: number) => onSelect(rows[Math.max(0, Math.min(rows.length - 1, to))] ?? 0)

    switch (event.key) {
      case 'ArrowDown':
        go(row + 1)
        break
      case 'ArrowUp':
        go(row - 1)
        break
      case 'PageDown':
        go(row + page)
        break
      case 'PageUp':
        go(row - page)
        break
      case 'Home':
        go(0)
        break
      case 'End':
        go(rows.length - 1)
        break
      case 'ArrowRight':
        if (hasChildren && open) go(row + 1)
        else if (hasChildren) onToggle(index)
        break
      case 'ArrowLeft':
        if (hasChildren && open) onToggle(index)
        else onSelect(Math.max(0, tree.parents[index] ?? 0))
        break
      case 'Enter':
      case ' ':
        if (hasChildren) onToggle(index)
        break
      default:
        return
    }
    event.preventDefault()
  }

  const drawn = rows.slice(first, last)
  return (
    <div
      ref={scroller}
      className="editor tree"
      role="tree"
      aria-label="JSON tree"
      aria-activedescendant={
        drawn.includes(selection.index) ? `tree-row-${selection.index}` : undefined
      }
      tabIndex={0}
      onKeyDown={handleKey}
      onScroll={({ currentTarget }) =>
        setView({ top: currentTarget.scrollTop, height: currentTarget.clientHeight })
      }
    >
      <div style={{ height }} />
      <div className="tree-rows" style={{ top: view.top - offset + first * ROW_HEIGHT }}>
        {drawn.map((index) => {
          const { label, preview } = describeRow(tree, index)
          const hasChildren = childCount(tree.nodes[index]) > 0
          const open = expanded[index] === 1
          const depth = tree.depths[index] ?? 0
          return (
            <div
              key={index}
              id={`tree-row-${index}`}
              className={includesSorted(matches, index) ? 'tree-row match' : 'tree-row'}
              role="treeitem"
              aria-level={depth + 1}
              aria-posinset={(tree.positions[index] ?? 0) + 1}
              aria-setsize={Math.max(1, childCount(tree.nodes[tree.parents[index] ?? -1]))}
              aria-expanded={hasChildren ? open : undefined}
              aria-selected={index === selection.index}
              style={{ paddingLeft: depth * INDENT }}
              onClick={() => onSelect(index)}
              onDoubleClick={() => hasChildren && onToggle(index)}
            >
              <Guides tree={tree} index={index} />
              <span
                className={hasChildren ? 'tree-toggle parent' : 'tree-toggle'}
                aria-hidden
                onClick={(event) => {
                  if (!hasChildren) return
                  // The row's own click would put back the old open rows.
                  event.stopPropagation()
                  onToggle(index)
                }}
                onDoubleClick={(event) => event.stopPropagation()}
              >
                {hasChildren && (
                  <svg width="13" height="13">
                    <rect x="0.5" y="0.5" width="12" height="12" rx="2" />
                    <path d={open ? 'M3 6.5h7' : 'M3 6.5h7M6.5 3v7'} />
                  </svg>
                )}
              </span>
              {label !== undefined && <span className="tree-key">{label}: </span>}
              <span className={kindOf(preview)}>{preview}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
