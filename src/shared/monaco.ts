import * as monaco from 'monaco-editor/editor'
import 'monaco-editor/features/register.all'
import EditorWorker from 'monaco-editor/editor/editor.worker?worker'

// Import this file only from code that is loaded with a tool page: Monaco is large.

self.MonacoEnvironment = { getWorker: () => new EditorWorker() }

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

export { monaco }
