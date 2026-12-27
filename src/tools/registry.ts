import { lazy, type ComponentType } from 'react'
import { NotBuilt } from '../app/NotBuilt'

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
  },
  {
    id: 'json-viewer',
    name: 'JSON viewer',
    path: '/json-viewer',
    category: 'JSON',
    keywords: ['view json', 'tree', 'explore'],
    page: NotBuilt,
  },
  {
    id: 'json-compare',
    name: 'JSON compare',
    path: '/json-compare',
    category: 'JSON',
    keywords: ['compare json', 'json diff', 'difference'],
    page: lazy(() => import('./json-compare/Page')),
  },
  {
    id: 'text-compare',
    name: 'Text compare',
    path: '/text-compare',
    category: 'Text',
    keywords: ['compare text', 'text diff', 'difference'],
    page: lazy(() => import('./text-compare/Page')),
  },
  {
    id: 'base64',
    name: 'Base64',
    path: '/base64',
    category: 'Encoding',
    keywords: ['base64 encode', 'base64 decode', 'file to base64'],
    page: lazy(() => import('./base64/Page')),
  },
  {
    id: 'url',
    name: 'URL encode/decode',
    path: '/url',
    category: 'Encoding',
    keywords: ['url decode', 'percent encoding', 'query parameters'],
    page: lazy(() => import('./url/Page')),
  },
  {
    id: 'jwt-decoder',
    name: 'JWT decoder',
    path: '/jwt-decoder',
    category: 'Security',
    keywords: ['decode jwt', 'json web token', 'bearer', 'verify signature'],
    page: lazy(() => import('./jwt-decoder/Page')),
  },
  {
    id: 'timestamp',
    name: 'Timestamp converter',
    path: '/timestamp',
    category: 'Time and IDs',
    keywords: ['unix time', 'epoch', 'date', 'iso 8601', 'utc', 'ist'],
    page: lazy(() => import('./timestamp/Page')),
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
