import { useEffect, useRef, useState } from 'react'
import { Icon } from '../shared/Icon'
import { shortcut } from './platform'
import { SearchBox } from './SearchBox'

export function ToolSearch() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  /** A new search box each time, so the first result is selected again. */
  const [opened, setOpened] = useState(0)

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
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

  return (
    <>
      <button
        type="button"
        className="search-button"
        title="Search tools"
        onClick={() => dialog.current?.showModal()}
      >
        <Icon name="search" />
        <span className="label">Search tools</span>
        <kbd>{shortcut('K')}</kbd>
      </button>
      <dialog
        ref={dialog}
        className="search"
        aria-label="Search tools"
        onClose={() => {
          setQuery('')
          setOpened(opened + 1)
        }}
        onClick={(event) => {
          // The content fills the dialog, so this is a click on the backdrop.
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}
      >
        <SearchBox
          key={opened}
          query={query}
          onQueryChange={setQuery}
          onOpen={() => dialog.current?.close()}
        />
      </dialog>
    </>
  )
}
