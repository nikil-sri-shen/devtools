import { expect, test } from 'vitest'
import type { QrStyle } from '../../shared/preferences'
import {
  alignmentCenters,
  draw,
  findWarnings,
  levelFor,
  makeCells,
  toSvg,
  type Cells,
} from './logic'

const style: QrStyle = {
  dots: 'square',
  corners: 'square',
  foreground: '#000000',
  background: '#ffffff',
  transparent: false,
  margin: 4,
  level: 'M',
  size: 1024,
}

function cellsOf(text: string, level: QrStyle['level'] = 'M', hasLogo = false): Cells {
  const result = makeCells(text, level, hasLogo)
  if (!result.ok || !result.cells) throw new Error('No code')
  return result.cells
}

test('empty text has no code', () => {
  expect(makeCells('', 'M', false)).toEqual({ ok: true, cells: undefined })
})

test.each([
  ['L', 2953],
  ['M', 2331],
  ['Q', 1663],
  ['H', 1273],
] as const)('level %s holds exactly %i bytes', (level, limit) => {
  expect(cellsOf('x'.repeat(limit), level).count).toBe(177)
  expect(makeCells('x'.repeat(limit + 1), level, false)).toMatchObject({ ok: false })
})

test('the limit counts bytes, not characters', () => {
  expect(makeCells('न'.repeat(1000), 'L', false)).toMatchObject({
    ok: false,
    message: expect.stringMatching(/^The text is 3.?000 bytes/),
  })
})

test('a logo gets the strongest error correction, a larger code and a hole in the middle', () => {
  expect(levelFor(style, false)).toBe('M')
  expect(levelFor(style, true)).toBe('H')
  expect(cellsOf('a', 'H').count).toBe(21)
  const cells = cellsOf('a', 'H', true)
  expect(cells.count).toBe(25)
  expect(draw(cells, style, false).logo).toBeUndefined()
  const { width, logo } = draw(cells, style, true)
  expect(width).toBe(33)
  expect(logo).toEqual({ at: 14.5, width: 4 })
})

test('the small markers are where the standard puts them', () => {
  const centers = (version: number) => alignmentCenters(version * 4 + 17)
  expect(centers(1)).toEqual([])
  expect(centers(2)).toEqual([6, 18])
  expect(centers(7)).toEqual([6, 22, 38])
  expect(centers(32)).toEqual([6, 34, 60, 86, 112, 138])
  expect(centers(40)).toEqual([6, 30, 58, 86, 114, 142, 170])
})

test('the SVG has the chosen colours, and no background when transparent', () => {
  const drawing = draw(cellsOf('a'), style, false)
  const svg = toSvg(drawing, { ...style, foreground: '#112233', background: '#ddeeff' }, null)
  expect(svg).toContain('viewBox="0 0 29 29"')
  expect(svg).toContain('fill="#112233"')
  expect(svg).toContain('<rect width="29" height="29" fill="#ddeeff"/>')
  expect(toSvg(drawing, { ...style, transparent: true }, null)).not.toContain('<rect')
})

test('warns about styles that are hard to scan', () => {
  const warn = (changes: Partial<QrStyle>, width = 33) =>
    findWarnings({ ...style, ...changes }, width).join(' ')
  expect(warn({})).toBe('')
  expect(warn({ foreground: '#cccccc' })).toContain('too similar')
  expect(warn({ foreground: '#ffffff', background: '#000000' })).toContain('lighter')
  expect(warn({ foreground: '#ffffff', background: '#000000', transparent: true })).toContain(
    'too similar',
  )
  expect(warn({ transparent: true })).toBe('Put a transparent code on a light, even background.')
  expect(warn({ margin: 1 })).toContain('margin')
  expect(warn({ size: 256 }, 185)).toContain('larger PNG')
})
