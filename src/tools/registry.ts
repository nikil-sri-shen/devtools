import { lazy, type ComponentType } from 'react'

export type Tool = {
  id: string
  name: string
  path: string
  category: string
  /** Extra search terms. Never shown. */
  keywords: string[]
  /** Extra names that get their own search result, but no sidebar entry or route. */
  searchAliases?: string[]
  page: ComponentType
  /** The entries for this tool in "Open in..." menus. */
  openIn?: OpenInTarget[]
}

export type OpenInTarget = {
  name: string
  /** The useToolState values that make the tool open with this text. */
  state: (text: string) => Record<string, unknown>
}

/** The only list of tools. The sidebar, search and routes are built from it. */
export const tools: Tool[] = [
  {
    id: 'json-formatter',
    name: 'JSON formatter',
    path: '/json-formatter',
    category: 'JSON',
    keywords: ['format json', 'pretty print', 'beautify', 'minify', 'validate', 'sort keys'],
    searchAliases: ['JSON minify'],
    page: lazy(() => import('./json-formatter/Page')),
    openIn: [
      {
        name: 'JSON formatter',
        state: (text) => ({ 'json-formatter:input': text, 'json-formatter:run': null }),
      },
    ],
  },
  {
    id: 'json-viewer',
    name: 'JSON viewer',
    path: '/json-viewer',
    category: 'JSON',
    keywords: ['view json', 'tree', 'explore'],
    page: lazy(() => import('./json-viewer/Page')),
    openIn: [{ name: 'JSON viewer', state: (text) => ({ 'json-viewer:input': text }) }],
  },
  {
    id: 'json-compare',
    name: 'JSON compare',
    path: '/json-compare',
    category: 'JSON',
    keywords: ['compare json', 'json diff', 'difference'],
    page: lazy(() => import('./json-compare/Page')),
    openIn: [
      {
        name: 'JSON compare (left)',
        state: (text) => ({ 'json-compare:left': text, 'json-compare:run': null }),
      },
      {
        name: 'JSON compare (right)',
        state: (text) => ({ 'json-compare:right': text, 'json-compare:run': null }),
      },
    ],
  },
  {
    id: 'text-compare',
    name: 'Text compare',
    path: '/text-compare',
    category: 'Text',
    keywords: ['compare text', 'text diff', 'difference'],
    page: lazy(() => import('./text-compare/Page')),
    openIn: [
      { name: 'Text compare (left)', state: (text) => ({ 'text-compare:left': text }) },
      { name: 'Text compare (right)', state: (text) => ({ 'text-compare:right': text }) },
    ],
  },
  {
    id: 'base64',
    name: 'Base64',
    path: '/base64',
    category: 'Encoding',
    keywords: ['base64 encode', 'base64 decode', 'file to base64'],
    page: lazy(() => import('./base64/Page')),
    openIn: [
      {
        name: 'Base64 (encode)',
        state: (text) => ({ 'base64:mode': 'encode', 'base64:text': text, 'base64:file': null }),
      },
      {
        name: 'Base64 (decode)',
        state: (text) => ({ 'base64:mode': 'decode', 'base64:text': text, 'base64:file': null }),
      },
    ],
  },
  {
    id: 'url',
    name: 'URL encode/decode',
    path: '/url',
    category: 'Encoding',
    keywords: ['url decode', 'percent encoding', 'query parameters'],
    page: lazy(() => import('./url/Page')),
    openIn: [
      { name: 'URL (encode)', state: (text) => ({ 'url:action': 'encode', 'url:input': text }) },
      { name: 'URL (decode)', state: (text) => ({ 'url:action': 'decode', 'url:input': text }) },
    ],
  },
  {
    id: 'jwt-decoder',
    name: 'JWT decoder',
    path: '/jwt-decoder',
    category: 'Security',
    keywords: ['decode jwt', 'json web token', 'bearer', 'verify signature'],
    page: lazy(() => import('./jwt-decoder/Page')),
    openIn: [{ name: 'JWT decoder', state: (text) => ({ 'jwt-decoder:token': text }) }],
  },
  {
    id: 'timestamp',
    name: 'Timestamp converter',
    path: '/timestamp',
    category: 'Time and IDs',
    keywords: ['unix time', 'epoch', 'date', 'iso 8601', 'utc', 'ist'],
    page: lazy(() => import('./timestamp/Page')),
    openIn: [
      {
        name: 'Timestamp converter',
        state: (text) => ({ 'timestamp:input': text, 'timestamp:unit': 'auto' }),
      },
    ],
  },
  {
    id: 'uuid',
    name: 'UUID generator',
    path: '/uuid',
    category: 'Time and IDs',
    keywords: ['generate uuid', 'guid', 'v4', 'random id'],
    page: lazy(() => import('./uuid/Page')),
  },
]
