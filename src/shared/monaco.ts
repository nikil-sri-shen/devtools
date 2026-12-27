import * as monaco from 'monaco-editor/editor'
import 'monaco-editor/features/register.all'
import EditorWorker from 'monaco-editor/editor/editor.worker?worker'
import { StandaloneServices } from 'monaco-editor/editor/standalone/browser/standaloneServices'
import { diffServiceOverride } from './diffProvider'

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

const dark = window.matchMedia('(prefers-color-scheme: dark)')
const applyTheme = () => monaco.editor.setTheme(dark.matches ? 'vs-dark' : 'vs')
applyTheme()
dark.addEventListener('change', applyTheme)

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
  if (!canUndo || model.getValueLength() === 0 || newLineEnding) {
    model.setValue(text)
  } else {
    // Unlike setValue, this can be undone.
    model.pushStackElement()
    model.pushEditOperations([], [{ range: model.getFullModelRange(), text }], () => null)
    model.pushStackElement()
  }
  return true
}

export { monaco }
