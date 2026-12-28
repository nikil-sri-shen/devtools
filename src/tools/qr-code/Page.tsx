import { useDeferredValue, useMemo, useState } from 'react'
import { ActionButton } from '../../shared/ActionButton'
import { CopyButton } from '../../shared/CopyButton'
import { ErrorMessage } from '../../shared/ErrorMessage'
import { FileButton } from '../../shared/FileButton'
import { downloadBlob, downloadText } from '../../shared/files'
import { MarkedTextarea } from '../../shared/MarkedTextarea'
import {
  MAX_QR_MARGIN,
  qrCorners,
  qrDots,
  qrLevels,
  qrSizes,
  readPreferences,
  savePreferences,
  type QrStyle,
} from '../../shared/preferences'
import { Split } from '../../shared/Split'
import { useToolState } from '../../shared/toolState'
import { readLogo, toPng } from './image'
import { draw, findWarnings, levelFor, makeCells, presets, toSvg } from './logic'

const SAMPLE = 'https://example.com/hello'

const dotNames = { square: 'Square', rounded: 'Rounded', circle: 'Circles', smooth: 'Smooth' }
const cornerNames = { square: 'Square', rounded: 'Rounded', circle: 'Circle' }
const levelNames = { L: 'L (7%)', M: 'M (15%)', Q: 'Q (25%)', H: 'H (30%)' }

export default function QrCodePage() {
  const [text, setText] = useToolState('qr-code:text', '')
  const [logo, setLogo] = useToolState<string | null>('qr-code:logo', null)
  const [style, setStyle] = useState(() => readPreferences().qr)
  const [error, setError] = useState('')

  const hasLogo = logo !== null
  const level = levelFor(style, hasLogo)
  const { dots, corners, margin } = style
  // A long text takes a moment to encode, which must not slow down typing.
  const settledText = useDeferredValue(text)
  const result = useMemo(
    () => makeCells(settledText, level, hasLogo),
    [settledText, level, hasLogo],
  )
  const cells = result.ok ? result.cells : undefined
  const drawing = useMemo(
    () => cells && draw(cells, { dots, corners, margin }, hasLogo),
    [cells, dots, corners, margin, hasLogo],
  )
  const svg = useMemo(() => drawing && toSvg(drawing, style, logo), [drawing, style, logo])

  function change(changes: Partial<QrStyle>) {
    const next = { ...style, ...changes }
    setStyle(next)
    savePreferences({ qr: next })
  }

  async function openLogo(file: File) {
    try {
      setLogo(await readLogo(file))
      setError('')
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not open the image.')
    }
  }

  async function downloadPng() {
    if (!drawing) return
    try {
      downloadBlob('qr-code.png', await toPng(drawing, style, logo))
      setError('')
    } catch {
      setError('Could not make the PNG. Try a smaller size, or download the SVG.')
    }
  }

  return (
    <div className="fill multi">
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <Split
        tool="qr-code"
        left={
          <section aria-label="Content" className="panel qr-content">
            <div className="panel-bar">
              <h2>Content</h2>
              <div className="file-actions">
                <ActionButton icon="file" onClick={() => setText(SAMPLE)}>
                  Sample
                </ActionButton>
                <ActionButton icon="clear" disabled={!text} onClick={() => setText('')}>
                  Clear
                </ActionButton>
              </div>
            </div>
            <MarkedTextarea
              aria-label="Text or link"
              placeholder="Type or paste a text or a link"
              value={text}
              error={result.ok ? undefined : result}
              onChange={(event) => setText(event.target.value)}
            />
            <div className="qr-options">
              <div className="qr-presets" role="group" aria-label="Presets">
                {presets.map(({ name, ...shapes }) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={shapes.dots === dots && shapes.corners === corners}
                    onClick={() => change(shapes)}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <label>
                Dots
                <select
                  value={dots}
                  onChange={({ target }) =>
                    change({ dots: qrDots.find((value) => value === target.value) })
                  }
                >
                  {qrDots.map((value) => (
                    <option key={value} value={value}>
                      {dotNames[value]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Corner markers
                <select
                  value={corners}
                  onChange={({ target }) =>
                    change({ corners: qrCorners.find((value) => value === target.value) })
                  }
                >
                  {qrCorners.map((value) => (
                    <option key={value} value={value}>
                      {cornerNames[value]}
                    </option>
                  ))}
                </select>
              </label>
              <label title={hasLogo ? 'A logo needs the strongest error correction.' : undefined}>
                Error correction
                <select
                  value={level}
                  disabled={hasLogo}
                  onChange={({ target }) =>
                    change({ level: qrLevels.find((value) => value === target.value) })
                  }
                >
                  {qrLevels.map((value) => (
                    <option key={value} value={value}>
                      {levelNames[value]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                PNG size
                <select
                  value={style.size}
                  onChange={({ target }) =>
                    change({ size: qrSizes.find((value) => String(value) === target.value) })
                  }
                >
                  {qrSizes.map((value) => (
                    <option key={value} value={value}>
                      {value} × {value}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Code colour
                <input
                  type="color"
                  value={style.foreground}
                  onChange={(event) => change({ foreground: event.target.value })}
                />
              </label>
              <label>
                Background colour
                <input
                  type="color"
                  value={style.background}
                  disabled={style.transparent}
                  onChange={(event) => change({ background: event.target.value })}
                />
              </label>
              <label>
                <span>
                  Margin: <output>{margin}</output>
                </span>
                <input
                  type="range"
                  aria-label="Margin"
                  min={0}
                  max={MAX_QR_MARGIN}
                  value={margin}
                  onChange={(event) => change({ margin: Number(event.target.value) })}
                />
              </label>
              <label className="qr-check">
                <input
                  type="checkbox"
                  checked={style.transparent}
                  onChange={(event) => change({ transparent: event.target.checked })}
                />
                Transparent background
              </label>
              <div className="qr-logo">
                <FileButton
                  label={hasLogo ? 'Change logo' : 'Add logo'}
                  accept="image/*"
                  onFile={(file) => void openLogo(file)}
                />
                {hasLogo && (
                  <ActionButton icon="clear" onClick={() => setLogo(null)}>
                    Remove logo
                  </ActionButton>
                )}
              </div>
            </div>
          </section>
        }
        right={
          <section aria-label="QR code" className="panel">
            <div className="panel-bar">
              <h2>QR code</h2>
              <div className="file-actions">
                <ActionButton
                  icon="download"
                  disabled={!drawing}
                  onClick={() => void downloadPng()}
                >
                  PNG
                </ActionButton>
                <ActionButton
                  icon="download"
                  disabled={!svg}
                  onClick={() => svg && downloadText('qr-code.svg', svg, 'image/svg+xml')}
                >
                  SVG
                </ActionButton>
                <CopyButton
                  className="quiet"
                  label="Copy image"
                  image={drawing && (() => toPng(drawing, style, logo))}
                />
              </div>
            </div>
            {drawing && svg ? (
              <>
                <div className="qr-preview">
                  <img
                    alt="QR code of the text"
                    className={style.transparent ? 'see-through' : undefined}
                    src={`data:image/svg+xml,${encodeURIComponent(svg)}`}
                  />
                </div>
                <div className="qr-warnings">
                  {findWarnings(style, drawing.width).map((warning) => (
                    <ErrorMessage key={warning} kind="warning">
                      {warning}
                    </ErrorMessage>
                  ))}
                </div>
              </>
            ) : (
              <p className="panel-note">
                {result.ok ? 'The QR code appears here.' : result.message}
              </p>
            )}
          </section>
        }
      />
    </div>
  )
}
