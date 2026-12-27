import { useMemo, useState } from 'react'
import { CopyButton } from '../../shared/CopyButton'
import { Editor } from '../../shared/Editor'
import { ErrorMessage } from '../../shared/ErrorMessage'
import { OpenInMenu } from '../../shared/OpenInMenu'
import { OpenFileButton } from '../../shared/OpenFileButton'
import { useToolState } from '../../shared/toolState'
import { useDebounced } from '../../shared/useDebounced'
import {
  collapseAll,
  expandAll,
  findMatches,
  includesSorted,
  lowerBound,
  nextMatch,
  pathOf,
  readTree,
  reveal,
  startExpanded,
  valueText,
  visibleRows,
  type Expanded,
  type Tree,
} from './logic'
import { TreeView, type Selection } from './TreeView'

const SAMPLE = `{
  "orders": [
    {
      "id": 12345678901234567890,
      "customer": { "name": "Alice", "city": "CyberSpaces" },
      "payment": { "status": "paid", "amount": 49.50 }
    },
    {
      "id": 12345678901234567891,
      "customer": { "name": "Bob", "city": "CyberSpaces" },
      "payment": { "status": "failed", "amount": 120.00 }
    }
  ],
  "next page": null
}`

/** Which rows are open and selected. Only valid for the text it was made for. */
type View = { source: string; expanded: Expanded; selection: Selection }

export default function JsonViewerPage() {
  const [input, setInput] = useToolState('json-viewer:input', '')
  const [fileError, setFileError] = useState('')
  const source = useDebounced(input)
  const result = useMemo(() => readTree(source), [source])

  function replaceInput(text: string) {
    setFileError('')
    setInput(text)
  }

  return (
    <>
      <div className="toolbar">
        <OpenFileButton
          accept=".json,.txt,application/json,text/*"
          onOpen={replaceInput}
          onError={setFileError}
        />
        <button type="button" onClick={() => replaceInput(SAMPLE)}>
          Load sample
        </button>
        <button type="button" onClick={() => replaceInput('')}>
          Clear
        </button>
      </div>

      {fileError && <ErrorMessage>{fileError}</ErrorMessage>}
      {!result.ok && (
        <ErrorMessage>
          Line {result.line}, column {result.column}: {result.message}
        </ErrorMessage>
      )}
      {result.ok && result.duplicate && (
        <ErrorMessage kind="warning">
          Key &quot;{result.duplicate.key}&quot; is repeated on line {result.duplicate.line}. All
          entries are shown, but most programs use only the last one.
        </ErrorMessage>
      )}

      <div className="panes">
        <section aria-label="Input">
          <div className="pane-header">
            <h2>Input</h2>
          </div>
          <Editor
            label="JSON input"
            language="json"
            value={input}
            onChange={setInput}
            marker={!result.ok && source === input ? result : undefined}
          />
        </section>
        <section aria-label="Tree">
          {result.ok && result.tree ? (
            <TreePane source={source} tree={result.tree} />
          ) : (
            <div className="pane-header">
              <h2>Tree</h2>
            </div>
          )}
        </section>
      </div>
    </>
  )
}

function TreePane({ source, tree }: { source: string; tree: Tree }) {
  const [savedView, setView] = useToolState<View | null>('json-viewer:view', null)
  const [query, setQuery] = useToolState('json-viewer:query', '')
  const settledQuery = useDebounced(query)

  const freshView = useMemo(
    (): View => ({ source, expanded: startExpanded(tree), selection: { index: 0 } }),
    [source, tree],
  )
  const view = savedView?.source === source ? savedView : freshView
  const { expanded, selection } = view
  const { index } = selection

  const rows = useMemo(() => visibleRows(tree, expanded), [tree, expanded])
  const matches = useMemo(() => findMatches(tree, settledQuery), [tree, settledQuery])
  const path = pathOf(tree, index)
  const node = tree.nodes[index] ?? ''

  function toggle(at: number) {
    const next = expanded.slice()
    next[at] = expanded[at] ? 0 : 1
    setView({ source, expanded: next, selection: { index: at } })
  }

  function goToMatch(step: 1 | -1) {
    // Enter can be pressed before the search has caught up with the typing.
    const current = query === settledQuery ? matches : findMatches(tree, query)
    const match = nextMatch(current, index, step)
    if (match === undefined) return
    setView({ source, expanded: reveal(tree, expanded, match), selection: { index: match } })
  }

  let matchText = ''
  if (settledQuery !== '') {
    const total = matches.length.toLocaleString()
    if (matches.length === 0) matchText = 'No matches'
    else if (!includesSorted(matches, index)) matchText = `${total} found`
    else matchText = `${(lowerBound(matches, index) + 1).toLocaleString()} of ${total}`
  }

  return (
    <>
      <div className="pane-header">
        <h2>Tree</h2>
        <button
          type="button"
          onClick={() => setView({ source, expanded: expandAll(tree), selection: { index } })}
        >
          Expand all
        </button>
        <button
          type="button"
          onClick={() => setView({ source, expanded: collapseAll(tree), selection: { index: 0 } })}
        >
          Collapse all
        </button>
        <form
          className="tree-search"
          role="search"
          onSubmit={(event) => {
            event.preventDefault()
            goToMatch(1)
          }}
        >
          <input
            type="search"
            aria-label="Search keys and values"
            placeholder="Search keys and values"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || !event.shiftKey) return
              event.preventDefault()
              goToMatch(-1)
            }}
          />
          <button type="button" disabled={matches.length === 0} onClick={() => goToMatch(-1)}>
            Previous
          </button>
          <button type="submit" disabled={matches.length === 0 && query === settledQuery}>
            Next
          </button>
          <span role="status">{matchText}</span>
        </form>
      </div>
      <div className="pane-header">
        <CopyButton label="Copy path" text={path} />
        <CopyButton label="Copy value" text={() => valueText(node)} />
        <OpenInMenu label="Open value in" text={() => valueText(node)} />
      </div>
      <code className="tree-path" title={path}>
        {path || 'Whole document'}
      </code>
      <TreeView
        tree={tree}
        expanded={expanded}
        rows={rows}
        matches={matches}
        selection={selection}
        onSelect={(at) => setView({ source, expanded, selection: { index: at } })}
        onToggle={toggle}
      />
    </>
  )
}
