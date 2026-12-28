import { lazy, type ComponentType } from 'react'
import type { IconName } from '../shared/Icon'

export type Tool = {
  id: string
  name: string
  path: string
  category: string
  icon: IconName
  /** One short line for the home page. */
  description: string
  /** Extra search terms. Never shown. */
  keywords: string[]
  /** Extra names that get their own search result, but no sidebar entry or route. */
  searchAliases?: string[]
  page: ComponentType
}

/** The only list of tools. The home page, sidebar, search and routes are built from it. */
export const tools: Tool[] = [
  {
    id: 'json-formatter',
    name: 'JSON formatter',
    path: '/json-formatter',
    category: 'JSON',
    icon: 'braces',
    description: 'Format, minify and sort keys',
    keywords: ['format json', 'pretty print', 'beautify', 'minify', 'validate', 'sort keys'],
    searchAliases: ['JSON minify'],
    page: lazy(() => import('./json-formatter/Page')),
  },
  {
    id: 'json-viewer',
    name: 'JSON viewer',
    path: '/json-viewer',
    category: 'JSON',
    icon: 'tree',
    description: 'Explore JSON as a tree and search it',
    keywords: ['view json', 'tree', 'explore'],
    page: lazy(() => import('./json-viewer/Page')),
  },
  {
    id: 'json-compare',
    name: 'JSON compare',
    path: '/json-compare',
    category: 'JSON',
    icon: 'columns',
    description: 'Find what changed, whatever the key order',
    keywords: ['compare json', 'json diff', 'difference'],
    page: lazy(() => import('./json-compare/Page')),
  },
  {
    id: 'text-compare',
    name: 'Text compare',
    path: '/text-compare',
    category: 'Text',
    icon: 'text',
    description: 'See the differences between two texts',
    keywords: ['compare text', 'text diff', 'difference'],
    page: lazy(() => import('./text-compare/Page')),
  },
  {
    id: 'base64',
    name: 'Base64',
    path: '/base64',
    category: 'Encoding',
    icon: 'binary',
    description: 'Encode and decode text or files',
    keywords: ['base64 encode', 'base64 decode', 'file to base64'],
    page: lazy(() => import('./base64/Page')),
  },
  {
    id: 'url',
    name: 'URL encode/decode',
    path: '/url',
    category: 'Encoding',
    icon: 'link',
    description: 'Encode, decode and read query parameters',
    keywords: ['url decode', 'percent encoding', 'query parameters'],
    page: lazy(() => import('./url/Page')),
  },
  {
    id: 'qr-code',
    name: 'QR code generator',
    path: '/qr-code',
    category: 'Encoding',
    icon: 'qr',
    description: 'Make a QR code with your own style and logo',
    keywords: ['generate qr', 'qrcode', 'barcode', 'logo'],
    page: lazy(() => import('./qr-code/Page')),
  },
  {
    id: 'jwt-decoder',
    name: 'JWT decoder',
    path: '/jwt-decoder',
    category: 'Security',
    icon: 'key',
    description: 'Read a token and verify its signature',
    keywords: ['decode jwt', 'json web token', 'bearer', 'verify signature'],
    page: lazy(() => import('./jwt-decoder/Page')),
  },
  {
    id: 'timestamp',
    name: 'Timestamp converter',
    path: '/timestamp',
    category: 'Time and IDs',
    icon: 'clock',
    description: 'Convert Unix time and ISO 8601 dates',
    keywords: ['unix time', 'epoch', 'date', 'iso 8601', 'utc', 'ist'],
    page: lazy(() => import('./timestamp/Page')),
  },
  {
    id: 'uuid',
    name: 'UUID generator',
    path: '/uuid',
    category: 'Time and IDs',
    icon: 'hash',
    description: 'Generate up to 1000 random IDs',
    keywords: ['generate uuid', 'guid', 'v4', 'random id'],
    page: lazy(() => import('./uuid/Page')),
  },
]

export const categories = [...new Set(tools.map((tool) => tool.category))]
