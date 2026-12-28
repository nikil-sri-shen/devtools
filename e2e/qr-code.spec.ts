import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true })
const select = (page: Page, name: string) => page.getByRole('combobox', { name, exact: true })
const preview = (page: Page) => page.getByRole('img', { name: 'QR code of the text' })
const errorMessage = (page: Page) => page.locator('.message[role=alert]')
const readerPath = createRequire(import.meta.url).resolve('jsqr')

// A solid square, the worst case for the cells under it.
const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#c2185b"/></svg>`

test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

test.beforeEach(async ({ page }) => {
  // Runs before the page. The security headers block a script tag that is added later.
  await page.addInitScript({ path: readerPath })
  await page.goto('/qr-code')
})

/** The preview is the SVG, and the PNG is drawn from the same shapes. */
async function scanPreview(page: Page) {
  const source = (await preview(page).getAttribute('src')) ?? ''
  const svg = decodeURIComponent(source.slice(source.indexOf(',') + 1))
  return scan(page, Buffer.from(svg), 'image/svg+xml')
}

/** Reads an image like a phone would, on a white page. */
function scan(page: Page, image: Buffer, type = 'image/png') {
  return page.evaluate(
    async (url) => {
      const image = new Image()
      image.src = url
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const context = canvas.getContext('2d')!
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0)
      const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height)
      type Reader = (
        data: Uint8ClampedArray,
        width: number,
        height: number,
        options: object,
      ) => { data: string } | null
      const { jsQR } = window as unknown as { jsQR: Reader }
      const text = jsQR(data, width, height, { inversionAttempts: 'dontInvert' })?.data
      return { text, width, height }
    },
    `data:${type};base64,${image.toString('base64')}`,
  )
}

async function download(page: Page, name: 'PNG' | 'SVG') {
  const downloading = page.waitForEvent('download')
  await button(page, name).click()
  return readFile(await (await downloading).path())
}

async function addLogo(page: Page) {
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(LOGO) })
  await expect(button(page, 'Remove logo')).toBeVisible()
}

for (const [name, text, logo] of [
  ['a short text', 'hi', false],
  ['a short text and a logo', 'hi', true],
  ['a link and a logo', 'https://example.com/नमस्ते?q=👋', true],
  ['a long text and a logo', 'long text '.repeat(60), true],
] as const) {
  test(`every shape can be scanned, with ${name}`, async ({ page }) => {
    await field(page, 'Text or link').fill(text)
    await expect(preview(page)).toBeVisible()
    if (logo) await addLogo(page)
    for (const dots of ['Square', 'Rounded', 'Circles', 'Smooth']) {
      for (const corners of ['Square', 'Rounded', 'Circle']) {
        await select(page, 'Dots').selectOption(dots)
        await select(page, 'Corner markers').selectOption(corners)
        expect((await scanPreview(page)).text, `${dots}, ${corners}`).toBe(text)
      }
    }
    const png = await scan(page, await download(page, 'PNG'))
    expect(png).toEqual({ text, width: 1024, height: 1024 })
    expect((await scan(page, await download(page, 'SVG'), 'image/svg+xml')).text).toBe(text)
  })
}

test('colours, transparency, size and copying', async ({ page }) => {
  await expect(button(page, 'PNG')).toBeDisabled()
  await expect(button(page, 'Copy image')).toBeDisabled()
  await button(page, 'Sample').click()
  await expect(preview(page)).toBeVisible()
  await field(page, 'Code colour').fill('#7a0044')
  await field(page, 'Background colour').fill('#ffeecc')
  await select(page, 'PNG size').selectOption('512 × 512')
  const text = 'https://example.com/hello'
  expect(await scan(page, await download(page, 'PNG'))).toEqual({ text, width: 512, height: 512 })
  await expect(page.locator('.message')).toHaveCount(0)

  await field(page, 'Code colour').fill('#ffddaa')
  await expect(page.getByText('The colours are too similar')).toBeVisible()
  await field(page, 'Code colour').fill('#000000')
  await field(page, 'Transparent background').check()
  await expect(page.getByText('Put a transparent code on')).toBeVisible()
  await button(page, 'Copy image').click()
  await expect(button(page, 'Copied')).toBeVisible()
  const copied = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read()
    const bytes = new Uint8Array(await (await item!.getType('image/png')).arrayBuffer())
    return Array.from(bytes)
  })
  expect((await scan(page, Buffer.from(copied))).text).toBe(text)
})

test('a text that is too long, and a file that is not an image, are explained', async ({
  page,
}) => {
  await field(page, 'Text or link').fill('x'.repeat(2332))
  await expect(page.getByText(/^The text is 2.332 bytes/)).toBeVisible()
  await expect(field(page, 'Text or link')).toHaveClass('invalid')
  await expect(preview(page)).toHaveCount(0)
  await select(page, 'Error correction').selectOption('L (7%)')
  await expect(preview(page)).toBeVisible()

  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('no') })
  await expect(errorMessage(page)).toContainText('"a.png" is not an image')
  await expect(button(page, 'Remove logo')).toHaveCount(0)
  await addLogo(page)
  await expect(errorMessage(page)).toHaveCount(0)
  await expect(select(page, 'Error correction')).toBeDisabled()
  await expect(page.getByText('Without a logo there is more room.')).toBeVisible()
})

test('the style is remembered, but the text and the logo never leave the page or get stored', async ({
  page,
}) => {
  const seen: string[] = []
  page.on('request', (request) => {
    // The preview is an image inside the page, and not a request to a server.
    if (!request.url().startsWith('data:')) seen.push(request.url(), request.postData() ?? '')
  })
  page.on('console', (message) => seen.push(message.text()))
  await field(page, 'Text or link').fill('marker123')
  await addLogo(page)
  await button(page, 'Dots').click()
  await expect(button(page, 'Dots')).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('link', { name: 'UUID generator' }).click()
  await page.getByRole('link', { name: 'QR code generator' }).click()
  await expect(field(page, 'Text or link')).toHaveValue('marker123')
  await expect(button(page, 'Remove logo')).toBeVisible()

  const stored = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, document.cookie]),
  )
  expect(stored).not.toContain('data:image')
  expect([...seen, stored].filter((text) => text.includes('marker123'))).toEqual([])
  await page.reload()
  await expect(field(page, 'Text or link')).toHaveValue('')
  await expect(button(page, 'Remove logo')).toHaveCount(0)
  await expect(select(page, 'Corner markers')).toHaveValue('circle')
})
