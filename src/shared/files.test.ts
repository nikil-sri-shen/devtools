import { expect, test } from 'vitest'
import { readTextFile } from './files'

const file = (content: BlobPart) => new File([content], 'data.json')

test('reads UTF-8 text', async () => {
  expect(await readTextFile(file('नमस्ते 👋'))).toBe('नमस्ते 👋')
})

test.each([
  ['bytes that are not UTF-8', new Uint8Array([0xff, 0xfe, 0x7b])],
  ['zero bytes', new Uint8Array([0x7b, 0x00, 0x7d])],
])('rejects %s', async (_, bytes) => {
  await expect(readTextFile(file(bytes))).rejects.toThrow('"data.json" is not a UTF-8 text file.')
})
