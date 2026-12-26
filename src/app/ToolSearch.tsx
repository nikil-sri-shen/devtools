import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { tools } from '../tools/registry'
import { searchTools, type SearchResult } from './searchTools'

const optionId = (index: number) => `tool-search-option-${index}`

export function ToolSearch() {
  const dialog = useRef<HTMLDialogElement>(null)
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const results = searchTools(tools, query)

  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      const modifier = (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey
      if (!modifier || event.key.toLowerCase() !== 'k') return
      event.preventDefault()
      event.stopPropagation()
      dialog.current?.showModal()
    }
    // Capture: a focused editor would otherwise use the shortcut itself.
    window.addEventListener('keydown', onKeyDown, { capture: true })
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true })
  }, [])

  useEffect(() => {
    if (dialog.current?.open) {
      document.getElementById(optionId(activeIndex))?.scrollIntoView({ block: 'nearest' })
    }
  }, [activeIndex])

  function search(text: string) {
    setQuery(text)
    setActiveIndex(0)
  }

  function open(result: SearchResult) {
    dialog.current?.close()
    void navigate(result.tool.path)
  }

  function onInputKeyDown(event: KeyboardEvent) {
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
    <>
      <button type="button" className="search-button" onClick={() => dialog.current?.showModal()}>
        Search tools <kbd>Ctrl+K</kbd>
      </button>
      <dialog
        ref={dialog}
        className="search"
        aria-label="Search tools"
        onClose={() => search('')}
        onClick={(event) => {
          // The content fills the dialog, so this is a click on the backdrop.
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}
      >
        <div className="search-content">
          <input
            type="text"
            role="combobox"
            aria-label="Search tools"
            aria-expanded={results.length > 0}
            aria-controls="tool-search-results"
            aria-autocomplete="list"
            aria-activedescendant={results.length > 0 ? optionId(activeIndex) : undefined}
            placeholder="Search tools"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(event) => search(event.target.value)}
            onKeyDown={onInputKeyDown}
          />
          <ul id="tool-search-results" role="listbox" aria-label="Tools">
            {results.map((result, index) => (
              <li
                key={result.name}
                id={optionId(index)}
                role="option"
                aria-selected={index === activeIndex}
                onClick={() => open(result)}
              >
                {result.name}
              </li>
            ))}
          </ul>
          <p role="status">{results.length === 0 && 'No tools found'}</p>
        </div>
      </dialog>
    </>
  )
}
