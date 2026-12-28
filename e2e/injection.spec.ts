import { expect, test, type Page } from '@playwright/test'

// Each part calls alert() if the browser treats it as HTML or as a script.
const HOSTILE = `<img src=x onerror=alert(1)><script>alert(2)</script><svg onload=alert(3)>`
const HOSTILE_JSON = `{"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":1}},${JSON.stringify(HOSTILE)}:${JSON.stringify(HOSTILE)}}`

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true })
const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')

async function openFile(page: Page, content: string | Buffer, index = 0) {
  await page
    .locator('input[type=file]')
    .nth(index)
    .setInputFiles({
      name: '<img src=x onerror=alert(4)>.json',
      mimeType: 'text/plain',
      buffer: Buffer.from(content),
    })
}

/** Each one shows the hostile text on the page. */
const tools: Record<string, (page: Page) => Promise<void>> = {
  '/json-formatter': async (page) => {
    await openFile(page, HOSTILE_JSON)
    await button(page, 'Format').click()
    await expect(region(page, 'JSON')).toContainText('onerror=alert(1)')
    // Error messages can contain input too.
    await openFile(page, `{"a":1,${HOSTILE}`)
    await page.locator('.squiggly-error').hover({ force: true })
    await expect(page.locator('.monaco-hover-content').first()).toBeVisible()
    await openFile(page, Buffer.from([0xff]))
    await expect(page.locator('.message[role=alert]').first()).toContainText('onerror=alert(4)')
  },
  '/json-viewer': async (page) => {
    await openFile(page, HOSTILE_JSON)
    const row = page.getByRole('treeitem').filter({ hasText: 'onerror=alert(1)' })
    await row.click()
    await expect(page.locator('.tree-path')).toContainText('onerror=alert(1)')
  },
  '/json-compare': async (page) => {
    await openFile(page, HOSTILE_JSON, 0)
    await openFile(page, '{"a":1}', 1)
    await button(page, 'Compare').click()
    await expect(region(page, 'Differences')).toContainText('onerror=alert(1)')
  },
  '/text-compare': async (page) => {
    await openFile(page, HOSTILE, 0)
    await expect(page.locator('.editor.original')).toContainText('onerror=alert(1)')
  },
  '/base64': async (page) => {
    await page.getByRole('combobox', { name: 'Mode' }).selectOption('Decode')
    await field(page, 'Base64 to decode').fill(Buffer.from(HOSTILE).toString('base64'))
    await expect(field(page, 'Decoded text')).toHaveValue(HOSTILE)
  },
  '/url': async (page) => {
    await field(page, 'Text or URL').fill(`https://example.com/?q=${encodeURIComponent(HOSTILE)}`)
    await expect(page.getByRole('cell', { name: HOSTILE })).toBeVisible()
  },
  '/qr-code': async (page) => {
    await field(page, 'Text or link').fill(HOSTILE)
    await expect(page.getByRole('img', { name: 'QR code of the text' })).toBeVisible()
    await openFile(page, HOSTILE)
    await expect(page.locator('.message[role=alert]')).toContainText('onerror=alert(4)')
    await page.locator('input[type=file]').setInputFiles({
      name: 'logo.svg',
      mimeType: 'image/svg+xml',
      buffer: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9" onload="alert(5)"><script>alert(6)</script></svg>',
      ),
    })
    await expect(button(page, 'Remove logo')).toBeVisible()
  },
  '/jwt-decoder': async (page) => {
    const token = `${encode({ alg: HOSTILE })}.${encode({ name: HOSTILE, exp: HOSTILE })}.a`
    await field(page, 'Token').fill(token)
    await expect(region(page, 'Payload')).toContainText('onerror=alert(1)')
    await expect(page.locator('.signature')).toContainText('onerror=alert(1)')
  },
  '/timestamp': async (page) => {
    await field(page, 'Unix time or ISO 8601 date').fill(HOSTILE)
    await expect(field(page, 'Unix time or ISO 8601 date')).toHaveClass('invalid')
  },
  [`/${encodeURIComponent(HOSTILE)}`]: async (page) => {
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Page not found')
  },
}

for (const [path, showHostileText] of Object.entries(tools)) {
  test(`hostile text stays text in ${decodeURIComponent(path).slice(0, 20)}`, async ({ page }) => {
    const alerts: string[] = []
    page.on('dialog', (dialog) => {
      alerts.push(dialog.message())
      void dialog.dismiss()
    })
    await page.goto(path, { waitUntil: 'networkidle' })
    await showHostileText(page)
    // An injected image fails to load, and then runs its script, a moment later.
    await page.waitForTimeout(300)
    expect(alerts).toEqual([])
    await expect(page.locator('img[src=x], svg[onload]')).toHaveCount(0)
    expect(await page.evaluate(() => 'polluted' in {})).toBe(false)
  })
}
