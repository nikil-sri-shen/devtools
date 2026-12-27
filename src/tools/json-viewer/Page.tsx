import { useMemo, useRef, useState } from 'react'
import { ActionButton, IconButton } from '../../shared/ActionButton'
import { openTextFile } from '../../shared/files'
import { FileDrop } from '../../shared/FileDrop'
import { Split } from '../../shared/Split'
import { JsonStatusBar } from '../../shared/JsonStatusBar'
import { CopyButton } from '../../shared/CopyButton'
import { Editor, type EditorHandle } from '../../shared/Editor'
import { ErrorMessage } from '../../shared/ErrorMessage'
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
  const editor = useRef<EditorHandle>(null)
  const [fileError, setFileError] = useState('')
  const source = useDebounced(input)
  const result = useMemo(() => readTree(source), [source])

  function replaceInput(text: string) {
    setFileError('')
    setInput(text)
  }

  return (
    <div className="fill multi">
      {fileError && <ErrorMessage>{fileError}</ErrorMessage>}
      {result.ok && result.duplicate && (
        <ErrorMessage kind="warning">
          Key &quot;{result.duplicate.key}&quot; is repeated on line {result.duplicate.line}. All
          entries are shown, but most programs use only the last one.
        </ErrorMessage>
      )}

      <Split
        tool="json-viewer"
        left={
          <FileDrop
            label="Input"
            onFile={(file) => void openTextFile(file, replaceInput, setFileError)}
          >
            <div className="panel-bar">
              <h2>Input</h2>
              <div className="file-actions">
                <OpenFileButton
                  accept=".json,.txt,application/json,text/*"
                  className="quiet"
                  onOpen={replaceInput}
                  onError={setFileError}
                />
                <ActionButton icon="file" onClick={() => replaceInput(SAMPLE)}>
                  Sample
                </ActionButton>
                <ActionButton icon="clear" disabled={!input} onClick={() => replaceInput('')}>
                  Clear
                </ActionButton>
              </div>
            </div>
            <Editor
              ref={editor}
              label="JSON input"
              language="json"
              placeholder="Paste JSON or drop a file here"
              value={input}
              onChange={setInput}
              marker={result.ok ? undefined : result}
            />
            <JsonStatusBar
              text={input}
              error={result.ok ? null : result}
              onGoToError={({ line, column }) => editor.current?.goTo(line, column)}
            />
          </FileDrop>
        }
        right={
          <section aria-label="Tree" className="panel">
            {result.ok && result.tree ? (
              <TreePane source={source} tree={result.tree} />
            ) : (
              <p className="panel-note">
                {result.ok ? 'The tree appears here.' : 'Fix the underlined error to see the tree.'}
              </p>
            )}
          </section>
        }
      />
    </div>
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
      <div className="panel-bar">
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
          <IconButton
            icon="up"
            label="Previous"
            disabled={matches.length === 0}
            onClick={() => goToMatch(-1)}
          />
          <IconButton
            icon="down"
            label="Next"
            type="submit"
            disabled={matches.length === 0 && query === settledQuery}
          />
          <span role="status" className="note">
            {matchText}
          </span>
        </form>
        <div className="file-actions">
          <IconButton
            icon="expand"
            label="Expand all"
            onClick={() => setView({ source, expanded: expandAll(tree), selection: { index } })}
          />
          <IconButton
            icon="collapse"
            label="Collapse all"
            onClick={() =>
              setView({ source, expanded: collapseAll(tree), selection: { index: 0 } })
            }
          />
        </div>
      </div>
      <TreeView
        tree={tree}
        expanded={expanded}
        rows={rows}
        matches={matches}
        selection={selection}
        onSelect={(at) => setView({ source, expanded, selection: { index: at } })}
        onToggle={toggle}
      />
      <div className="status-bar tree-status">
        <code className="tree-path" title={path}>
          {path || 'Whole document'}
        </code>
        <CopyButton className="quiet" label="Copy path" text={path} />
        <CopyButton className="quiet" label="Copy value" text={() => valueText(node)} />
      </div>
    </>
  )
}
