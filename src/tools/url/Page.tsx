import { useMemo, useState } from 'react'
import { CopyButton } from '../../shared/CopyButton'
import { ErrorMessage } from '../../shared/ErrorMessage'
import { OpenInMenu } from '../../shared/OpenInMenu'
import { downloadText } from '../../shared/files'
import { OpenFileButton } from '../../shared/OpenFileButton'
import { useToolState } from '../../shared/toolState'
import { decodeUrl, encodeUrl, queryParameters, type UrlMode } from './logic'

type Action = 'encode' | 'decode'

const samples: Record<Action, string> = {
  encode: 'https://example.com/search?q=hello world&tag=new&tag=sale 50',
  decode: 'https://example.com/search?q=hello%20world&tag=new&tag=sale%2050',
}

export default function UrlPage() {
  const [action, setAction] = useToolState<Action>('url:action', 'encode')
  const [mode, setMode] = useToolState<UrlMode>('url:mode', 'component')
  const [input, setInput] = useToolState('url:input', '')
  const [fileError, setFileError] = useState('')

  const result = useMemo(
    () => (action === 'encode' ? encodeUrl(input, mode) : decodeUrl(input, mode)),
    [action, input, mode],
  )
  const output = result.ok ? result.output : ''
  const parameters = useMemo(() => {
    const found = queryParameters(input)
    // A whole URL that was encoded as a component shows its parameters only after decoding.
    return found.length === 0 && action === 'decode' ? queryParameters(output) : found
  }, [action, input, output])

  function replaceInput(text: string) {
    setFileError('')
    setInput(text)
  }

  return (
    <>
      <div className="toolbar">
        <label>
          Action{' '}
          <select
            value={action}
            onChange={(event) => setAction(event.target.value === 'decode' ? 'decode' : 'encode')}
          >
            <option value="encode">Encode</option>
            <option value="decode">Decode</option>
          </select>
        </label>
        <label>
          Mode{' '}
          <select
            value={mode}
            onChange={(event) => setMode(event.target.value === 'full' ? 'full' : 'component')}
          >
            <option value="component">Component (one value)</option>
            <option value="full">Full URL</option>
          </select>
        </label>
        <OpenFileButton onOpen={replaceInput} onError={setFileError} />
        <button type="button" onClick={() => replaceInput(samples[action])}>
          Load sample
        </button>
        <button type="button" onClick={() => replaceInput('')}>
          Clear
        </button>
      </div>

      {fileError && <ErrorMessage>{fileError}</ErrorMessage>}
      {!result.ok && <ErrorMessage>{result.message}</ErrorMessage>}

      <div className="panes">
        <section aria-label="Input">
          <div className="pane-header">
            <h2>Input</h2>
          </div>
          <textarea
            aria-label="Text or URL"
            rows={8}
            autoComplete="off"
            spellCheck={false}
            value={input}
            onChange={(event) => replaceInput(event.target.value)}
          />
        </section>
        <section aria-label="Output">
          <div className="pane-header">
            <h2>Output</h2>
            <CopyButton text={output} />
            <OpenInMenu text={output} />
            <button
              type="button"
              disabled={!output}
              onClick={() => downloadText(`url-${action}d.txt`, output)}
            >
              Download
            </button>
          </div>
          <textarea aria-label="Result" rows={8} readOnly value={output} />
        </section>
      </div>

      {parameters.length > 0 && (
        <section aria-label="Query parameters">
          <div className="pane-header">
            <h2>Query parameters, decoded</h2>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Value</th>
                </tr>
              </thead>
              <tbody>
                {parameters.map(({ name, value }, index) => (
                  <tr key={index}>
                    <td className="exact-text">{name}</td>
                    <td className="exact-text">{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  )
}
