import { flushSync } from 'react-dom'
import * as monaco from 'monaco-editor/editor'
import 'monaco-editor/features/register.all'
import EditorWorker from 'monaco-editor/editor/editor.worker?worker'
import { StandaloneServices } from 'monaco-editor/editor/standalone/browser/standaloneServices'
import { diffServiceOverride } from './diffProvider'
import { watchDark } from './theme'

// Import this file only from code that is loaded with a tool page: Monaco is large.

self.MonacoEnvironment = { getWorker: () => new EditorWorker() }

// Works only once, before anything else uses Monaco.
StandaloneServices.initialize(diffServiceOverride)

// Colouring only. Monaco's own JSON support adds a second set of error messages and a large worker.
monaco.languages.register({ id: 'json' })
monaco.languages.setLanguageConfiguration('json', {
  brackets: [
    ['{', '}'],
    ['[', ']'],
  ],
})
monaco.languages.setMonarchTokensProvider('json', {
  tokenPostfix: '.json',
  tokenizer: {
    root: [
      [/"(?:[^"\\]|\\.)*"(?=\s*:)/, 'string.key'],
      [/"(?:[^"\\]|\\.)*"/, 'string.value'],
      [/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/, 'number'],
      [/\b(?:true|false|null)\b/, 'keyword'],
      [/[{}[\]]/, '@brackets'],
    ],
  },
})

// The same colours as in app.css. Monaco cannot read CSS variables.
monaco.editor.defineTheme('devtools-light', {
  base: 'vs',
  inherit: true,
  rules: [
    { token: 'string.key.json', foreground: '4a3fb5' },
    { token: 'string.value.json', foreground: '17683a' },
    { token: 'number.json', foreground: '0b6390' },
    { token: 'keyword.json', foreground: 'a3357f' },
  ],
  colors: {
    'editor.background': '#ffffff',
    'editor.foreground': '#1f1d47',
    'editorLineNumber.foreground': '#7a7aa8',
    'editorLineNumber.activeForeground': '#1f1d47',
    'editor.lineHighlightBorder': '#e6e8ff',
    'editor.selectionBackground': '#b5baff',
    'editorIndentGuide.background1': '#e0e2fa',
    'editor.placeholder.foreground': '#6a6994',
  },
})
monaco.editor.defineTheme('devtools-dark', {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'string.key.json', foreground: 'eee3b0' },
    { token: 'string.value.json', foreground: 'f3a6df' },
    { token: 'number.json', foreground: 'a9d8ff' },
    { token: 'keyword.json', foreground: 'ffb48a' },
  ],
  colors: {
    'editor.background': '#121016',
    'editor.foreground': '#f1edf4',
    'editorLineNumber.foreground': '#8d8296',
    'editorLineNumber.activeForeground': '#eee3b0',
    'editor.lineHighlightBorder': '#2a2333',
    'editor.selectionBackground': '#8a2a78',
    'editorIndentGuide.background1': '#3a3145',
    'editor.placeholder.foreground': '#a398ab',
    'editorWidget.background': '#241e2c',
    'editorHoverWidget.background': '#241e2c',
  },
})
watchDark((dark) => monaco.editor.setTheme(dark ? 'devtools-dark' : 'devtools-light'))

export const editorOptions = {
  automaticLayout: true,
  // Tab moves to the next control, so keyboard users are not trapped.
  tabFocusMode: true,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  stickyScroll: { enabled: false },
  // Input must not turn into something that opens a website.
  links: false,
  quickSuggestions: false,
  wordBasedSuggestions: 'off',
  unusualLineTerminators: 'off',
  // It names settings that cannot be changed here.
  hover: { showLongLineWarning: false },
} satisfies monaco.editor.IEditorOptions & monaco.editor.IGlobalEditorOptions

/**
 * Monaco draws only the start of a very long line, until a click near the place where it is cut.
 * Then it draws the whole line, which freezes the tab when minified JSON has megabytes.
 */
export function keepLongLinesCut(editor: monaco.editor.ICodeEditor): void {
  editor.getContribution('editor.contrib.longLinesHelper')?.dispose()
}

/** True while setModelText runs. */
let replacing = false

/**
 * Calls back with the text after each edit. When a person edits, React is updated at once. If it
 * came later, fast typing could be replaced by the older text that React still had.
 */
export function onEdit(model: monaco.editor.ITextModel, handle: (text: string) => void): void {
  model.onDidChangeContent(() => {
    const text = model.getValue()
    // React cannot update at once here, because this is already part of an update.
    if (replacing) handle(text)
    else flushSync(() => handle(text))
  })
}

/** Returns whether the text was different. Large text is much faster when it cannot be undone. */
export function setModelText(
  model: monaco.editor.ITextModel,
  text: string,
  canUndo: boolean,
): boolean {
  if (model.getValue() === text) return false
  const lineEnding = text.includes('\r\n') ? '\r\n' : '\n'
  // An edit would convert the new text to the line endings of the old text.
  const newLineEnding = text.includes('\n') && model.getEOL() !== lineEnding
  replacing = true
  if (!canUndo || model.getValueLength() === 0 || newLineEnding) {
    model.setValue(text)
  } else {
    // Unlike setValue, this can be undone.
    model.pushStackElement()
    model.pushEditOperations([], [{ range: model.getFullModelRange(), text }], () => null)
    model.pushStackElement()
  }
  replacing = false
  return true
}

export { monaco }
