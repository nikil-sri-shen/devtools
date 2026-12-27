import { useEffect, useId, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { useNavigate } from 'react-router'
import { Icon } from '../shared/Icon'
import { tools } from '../tools/registry'
import { searchTools, type SearchResult } from './searchTools'

type Props = {
  ref?: Ref<HTMLInputElement>
  query: string
  onQueryChange: (query: string) => void
  onOpen?: () => void
  /** Otherwise every tool is listed when nothing is typed. */
  hideWhenEmpty?: boolean
}

/** Finds a tool with the keyboard or the mouse, and goes to it. */
export function SearchBox({ ref, query, onQueryChange, onOpen, hideWhenEmpty = false }: Props) {
  const navigate = useNavigate()
  const id = useId()
  const list = useRef<HTMLUListElement>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const hidden = hideWhenEmpty && query.trim() === ''
  const results = hidden ? [] : searchTools(tools, query)

  useEffect(() => {
    // Only after a move with the arrow keys, so the page never scrolls by itself.
    if (activeIndex > 0) list.current?.children[activeIndex]?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  function open(result: SearchResult) {
    onOpen?.()
    void navigate(result.tool.path)
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing) return
    const active = results[activeIndex]
    if (!active) return

    if (event.key === 'ArrowDown') {
      setActiveIndex((activeIndex + 1) % results.length)
    } else if (event.key === 'ArrowUp') {
      setActiveIndex((activeIndex - 1 + results.length) % results.length)
    } else if (event.key === 'Enter') {
      open(active)
    } else {
      return
    }
    event.preventDefault()
  }

  return (
    <div className="search-box">
      <div className="search-input">
        <Icon name="search" />
        <input
          ref={ref}
          type="text"
          role="combobox"
          aria-label="Search tools"
          aria-expanded={results.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={results.length > 0 ? `${id}-${activeIndex}` : undefined}
          placeholder="Search tools"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => {
            setActiveIndex(0)
            onQueryChange(event.target.value)
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      <ul ref={list} id={`${id}-list`} role="listbox" aria-label="Tools">
        {results.map((result, index) => (
          <li
            key={result.name}
            id={`${id}-${index}`}
            role="option"
            aria-selected={index === activeIndex}
            onClick={() => open(result)}
          >
            <Icon name={result.tool.icon} />
            {result.name}
          </li>
        ))}
      </ul>
      <p role="status">{!hidden && results.length === 0 && 'No tools found'}</p>
    </div>
  )
}
