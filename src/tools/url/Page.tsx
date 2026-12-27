import { useMemo, useState } from 'react'
import { ActionButton, DownloadButton } from '../../shared/ActionButton'
import { openTextFile } from '../../shared/files'
import { FileDrop } from '../../shared/FileDrop'
import { Split } from '../../shared/Split'
import { CopyButton } from '../../shared/CopyButton'
import { ErrorMessage } from '../../shared/ErrorMessage'
import { MarkedTextarea } from '../../shared/MarkedTextarea'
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
    <div className="fill multi">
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
        <div className="file-actions">
          <ActionButton icon="file" onClick={() => replaceInput(samples[action])}>
            Sample
          </ActionButton>
          <ActionButton icon="clear" onClick={() => replaceInput('')}>
            Clear
          </ActionButton>
        </div>
      </div>

      {fileError && <ErrorMessage>{fileError}</ErrorMessage>}

      <Split
        tool="url"
        left={
          <FileDrop
            label="Input"
            onFile={(file) => void openTextFile(file, replaceInput, setFileError)}
          >
            <div className="panel-bar">
              <h2>Input</h2>
              <div className="file-actions">
                <OpenFileButton className="quiet" onOpen={replaceInput} onError={setFileError} />
              </div>
            </div>
            <MarkedTextarea
              aria-label="Text or URL"
              placeholder="Type, paste or drop a file here"
              error={result.ok ? undefined : result}
              value={input}
              onChange={(event) => replaceInput(event.target.value)}
            />
          </FileDrop>
        }
        right={
          <section aria-label="Output" className="panel">
            <div className="panel-bar">
              <h2>Output</h2>
              <div className="file-actions">
                <DownloadButton name={`url-${action}d.txt`} text={output} />
                <CopyButton className="quiet" text={output} />
              </div>
            </div>
            <textarea aria-label="Result" readOnly value={output} />
          </section>
        }
      />

      {parameters.length > 0 && (
        <section aria-label="Query parameters" className="panel parameters">
          <div className="panel-bar">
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
    </div>
  )
}
