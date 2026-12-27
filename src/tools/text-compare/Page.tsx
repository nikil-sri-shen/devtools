import { useState } from 'react'
import { ActionButton, DownloadButton } from '../../shared/ActionButton'
import { openTextFile } from '../../shared/files'
import { FileDrop } from '../../shared/FileDrop'
import { CopyButton } from '../../shared/CopyButton'
import { DiffEditor } from '../../shared/DiffEditor'
import { ErrorMessage } from '../../shared/ErrorMessage'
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
    <div className="fill">
      {fileError && <ErrorMessage>{fileError}</ErrorMessage>}

      <FileDrop
        label="Texts"
        onFile={(file, half) => {
          setFileError('')
          void openTextFile(file, half === 'left' ? setLeft : setRight, setFileError)
        }}
      >
        <div className="panel-bar">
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
          <div className="file-actions">
            <ActionButton icon="swap" onClick={() => replaceBoth(right, left)}>
              Swap sides
            </ActionButton>
            <ActionButton icon="file" onClick={() => replaceBoth(SAMPLE_LEFT, SAMPLE_RIGHT)}>
              Sample
            </ActionButton>
            <ActionButton icon="clear" onClick={() => replaceBoth('', '')}>
              Clear
            </ActionButton>
          </div>
        </div>
        <div className="compare-headers">
          {sides.map(({ name, text, setText }) => (
            <section key={name} aria-label={name} className="panel-bar">
              <h2>{name}</h2>
              <div className="file-actions">
                <OpenFileButton
                  className="quiet"
                  onOpen={(opened) => {
                    setFileError('')
                    setText(opened)
                  }}
                  onError={setFileError}
                />
                <DownloadButton name={`${name.toLowerCase()}.txt`} text={text} />
                <CopyButton className="quiet" text={text} />
              </div>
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
      </FileDrop>
    </div>
  )
}
