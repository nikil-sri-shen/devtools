import { useMemo, useState } from 'react'
import { ActionButton, DownloadButton } from '../../shared/ActionButton'
import { openTextFile } from '../../shared/files'
import { FileDrop } from '../../shared/FileDrop'
import { Split } from '../../shared/Split'
import { CopyButton } from '../../shared/CopyButton'
import { ErrorMessage } from '../../shared/ErrorMessage'
import { FileButton } from '../../shared/FileButton'
import { MarkedTextarea } from '../../shared/MarkedTextarea'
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

  function openFile(opened: File) {
    if (mode === 'encode') void encodeFile(opened)
    else void openTextFile(opened, replaceInput, setFileError)
  }

  return (
    <div className="fill multi">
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
        {mode === 'encode' && (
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
          </>
        )}
        <div className="file-actions">
          <ActionButton icon="file" onClick={() => replaceInput(samples[mode])}>
            Sample
          </ActionButton>
          <ActionButton icon="clear" onClick={() => replaceInput('')}>
            Clear
          </ActionButton>
        </div>
      </div>

      {fileError && <ErrorMessage>{fileError}</ErrorMessage>}

      <Split
        tool="base64"
        left={
          <FileDrop label="Input" onFile={openFile}>
            <div className="panel-bar">
              <h2>Input</h2>
              <div className="file-actions">
                <FileButton
                  className="quiet"
                  label={mode === 'encode' ? 'File to Base64' : 'Open file'}
                  onFile={openFile}
                />
              </div>
            </div>
            {file && (
              <p className="panel-note">
                File: {file.name} ({file.bytes.length.toLocaleString()} bytes). Type to replace it.
              </p>
            )}
            <MarkedTextarea
              aria-label={mode === 'encode' ? 'Text to encode' : 'Base64 to decode'}
              placeholder={file ? undefined : 'Type, paste or drop a file here'}
              error={result.ok ? undefined : result}
              value={text}
              onChange={(event) => replaceInput(event.target.value)}
            />
          </FileDrop>
        }
        right={
          <section aria-label="Output" className="panel">
            <div className="panel-bar">
              <h2>Output</h2>
              <div className="file-actions">
                <DownloadButton
                  name={mode === 'encode' ? 'base64.txt' : 'decoded.txt'}
                  text={output}
                />
                <CopyButton className="quiet" text={output} />
              </div>
            </div>
            <textarea
              aria-label={mode === 'encode' ? 'Base64 output' : 'Decoded text'}
              readOnly
              value={output}
            />
          </section>
        }
      />
    </div>
  )
}
