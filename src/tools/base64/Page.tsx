import { useMemo, useState } from 'react'
import { CopyButton } from '../../shared/CopyButton'
import { ErrorMessage } from '../../shared/ErrorMessage'
import { OpenInMenu } from '../../shared/OpenInMenu'
import { FileButton } from '../../shared/FileButton'
import { downloadText } from '../../shared/files'
import { OpenFileButton } from '../../shared/OpenFileButton'
import { useToolState } from '../../shared/toolState'
import { decodeText, encodeBytes, encodeText, type DecodeResult } from './logic'

type Mode = 'encode' | 'decode'
type OpenedFile = { name: string; bytes: Uint8Array }

/** A text box with much more text than this makes the tab slow. */
const MAX_FILE_MB = 10

const samples: Record<Mode, string> = {
  encode: 'Hello, world!',
  decode: 'SGVsbG8sIHdvcmxkIQ==',
}

export default function Base64Page() {
  const [mode, setMode] = useToolState<Mode>('base64:mode', 'encode')
  const [text, setText] = useToolState('base64:text', '')
  const [file, setFile] = useToolState<OpenedFile | null>('base64:file', null)
  const [urlSafe, setUrlSafe] = useToolState('base64:url-safe', false)
  const [padding, setPadding] = useToolState('base64:padding', true)
  const [fileError, setFileError] = useState('')

  const result = useMemo((): DecodeResult => {
    if (mode === 'decode') return decodeText(text)
    const options = { urlSafe, padding }
    return { ok: true, text: file ? encodeBytes(file.bytes, options) : encodeText(text, options) }
  }, [mode, text, file, urlSafe, padding])
  const output = result.ok ? result.text : ''

  function replaceInput(next: string) {
    setFileError('')
    setFile(null)
    setText(next)
  }

  async function encodeFile(opened: File) {
    if (opened.size > MAX_FILE_MB * 1024 * 1024) {
      setFileError(`"${opened.name}" is larger than ${MAX_FILE_MB} MB.`)
      return
    }
    try {
      const bytes = new Uint8Array(await opened.arrayBuffer())
      replaceInput('')
      setFile({ name: opened.name, bytes })
    } catch {
      setFileError(`Could not read "${opened.name}".`)
    }
  }

  return (
    <>
      <div className="toolbar">
        <label>
          Mode{' '}
          <select
            value={mode}
            onChange={(event) => {
              setFileError('')
              setFile(null)
              setMode(event.target.value === 'decode' ? 'decode' : 'encode')
            }}
          >
            <option value="encode">Encode</option>
            <option value="decode">Decode</option>
          </select>
        </label>
        {mode === 'encode' ? (
          <>
            <label>
              <input
                type="checkbox"
                checked={urlSafe}
                onChange={(event) => setUrlSafe(event.target.checked)}
              />{' '}
              URL-safe
            </label>
            <label>
              <input
                type="checkbox"
                checked={padding}
                onChange={(event) => setPadding(event.target.checked)}
              />{' '}
              Padding
            </label>
            <FileButton label="File to Base64" onFile={(opened) => void encodeFile(opened)} />
          </>
        ) : (
          <OpenFileButton onOpen={replaceInput} onError={setFileError} />
        )}
        <button type="button" onClick={() => replaceInput(samples[mode])}>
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
            {file && (
              <span>
                File: {file.name} ({file.bytes.length.toLocaleString()} bytes). Type to replace it.
              </span>
            )}
          </div>
          <textarea
            aria-label={mode === 'encode' ? 'Text to encode' : 'Base64 to decode'}
            rows={14}
            autoComplete="off"
            spellCheck={false}
            value={text}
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
              onClick={() => downloadText(mode === 'encode' ? 'base64.txt' : 'decoded.txt', output)}
            >
              Download
            </button>
          </div>
          <textarea
            aria-label={mode === 'encode' ? 'Base64 output' : 'Decoded text'}
            rows={14}
            readOnly
            value={output}
          />
        </section>
      </div>
    </>
  )
}
