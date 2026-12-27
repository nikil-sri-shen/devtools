import { useState } from 'react'
import { CopyButton } from '../../shared/CopyButton'
import { DiffEditor } from '../../shared/DiffEditor'
import { ErrorMessage } from '../../shared/ErrorMessage'
import { downloadText } from '../../shared/files'
import { OpenFileButton } from '../../shared/OpenFileButton'
import { readPreferences, savePreferences } from '../../shared/preferences'
import { useToolState } from '../../shared/toolState'

const SAMPLE_LEFT = `Shopping list
Milk
Bread
Eggs
Rice  5 kg
Call the plumber
`
const SAMPLE_RIGHT = `Shopping List
Milk
Brown bread
Eggs
Rice 5 kg
Tea
`

export default function TextComparePage() {
  const [left, setLeft] = useToolState('text-compare:left', '')
  const [right, setRight] = useToolState('text-compare:right', '')
  const [options, setOptions] = useState(() => {
    const { ignoreWhitespace, ignoreCase } = readPreferences()
    return { ignoreWhitespace, ignoreCase }
  })
  const [fileError, setFileError] = useState('')

  function changeOptions(changes: Partial<typeof options>) {
    setOptions({ ...options, ...changes })
    savePreferences(changes)
  }

  function replaceBoth(nextLeft: string, nextRight: string) {
    setFileError('')
    setLeft(nextLeft)
    setRight(nextRight)
  }

  const sides = [
    { name: 'Left', text: left, setText: setLeft },
    { name: 'Right', text: right, setText: setRight },
  ]

  return (
    <>
      <div className="toolbar">
        <label>
          <input
            type="checkbox"
            checked={options.ignoreWhitespace}
            onChange={(event) => changeOptions({ ignoreWhitespace: event.target.checked })}
          />{' '}
          Ignore whitespace
        </label>
        <label>
          <input
            type="checkbox"
            checked={options.ignoreCase}
            onChange={(event) => changeOptions({ ignoreCase: event.target.checked })}
          />{' '}
          Ignore case
        </label>
        <button type="button" onClick={() => replaceBoth(right, left)}>
          Swap sides
        </button>
        <button type="button" onClick={() => replaceBoth(SAMPLE_LEFT, SAMPLE_RIGHT)}>
          Load sample
        </button>
        <button type="button" onClick={() => replaceBoth('', '')}>
          Clear
        </button>
      </div>

      {fileError && <ErrorMessage>{fileError}</ErrorMessage>}

      <div className="compare-headers">
        {sides.map(({ name, text, setText }) => (
          <section key={name} aria-label={name} className="pane-header">
            <h2>{name}</h2>
            <OpenFileButton
              onOpen={(opened) => {
                setFileError('')
                setText(opened)
              }}
              onError={setFileError}
            />
            <CopyButton text={text} />
            <button
              type="button"
              disabled={!text}
              onClick={() => downloadText(`${name.toLowerCase()}.txt`, text)}
            >
              Download
            </button>
          </section>
        ))}
      </div>
      <DiffEditor
        left={left}
        right={right}
        leftLabel="Left text"
        rightLabel="Right text"
        onLeftChange={setLeft}
        onRightChange={setRight}
        options={options}
      />
    </>
  )
}
