import { expect, test } from '@playwright/test'
import { expectNoFreeze, recordPauses } from './pauses'

test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

const goToEnd = process.platform === 'darwin' ? 'Meta+ArrowDown' : 'Control+End'

test('12 MB on one line is shown up to its end, without freezing', async ({ page }) => {
  const item = '{"id":1,"name":"user","tags":["a","b"],"address":{"city":"X"}}'
  const text = `[${Array(200_000).fill(item).join(',')},"LASTVALUE"]`
  expect(text.length).toBeGreaterThan(12_000_000)
  await page.goto('/json-formatter', { waitUntil: 'networkidle' })
  await recordPauses(page)

  const input = page.getByRole('region', { name: 'Input' })
  const output = page.getByRole('region', { name: 'Output' })
  await page.evaluate((value) => navigator.clipboard.writeText(value), text)
  await input.locator('.view-lines').click()
  await page.keyboard.press('ControlOrMeta+v')
  await expect(input).toContainText('"name":"user"')
  await expectNoFreeze(page, '12 MB paste')

  await page.getByRole('button', { name: 'Format', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Download' })).toBeEnabled({ timeout: 15_000 })
  await expectNoFreeze(page, '12 MB format', 2000)
  await page.getByRole('button', { name: 'Minify', exact: true }).click()
  await expect(output).toContainText('[{"id":1,"name":"user"')
  await expectNoFreeze(page, '12 MB minify', 2000)

  await output.locator('.view-lines').click()
  await page.keyboard.press(goToEnd)
  await expectNoFreeze(page, 'go to the end of 12 MB on one line')
  const last = output.locator('.view-line', { hasText: 'LASTVALUE' })
  await expect(last).toBeInViewport()
  await last.click()
  await last.hover()
  // Monaco shows its messages after a moment.
  await page.waitForTimeout(700)
  await expect(page.getByText(/for performance reasons/)).toHaveCount(0)
  await expect(page.locator('.mtkoverflow')).toHaveCount(0)
  await expectNoFreeze(page, 'click at the end of 12 MB on one line')
  await page.screenshot({ path: process.env.SHOT ?? 'test-results/long-line.png' })
})

test('a click at the end of a long line does not freeze Text compare', async ({ page }) => {
  await page.goto('/text-compare', { waitUntil: 'networkidle' })
  await page
    .locator('input[type=file]')
    .nth(1)
    .setInputFiles({
      name: 'long.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('long text '.repeat(1_200_000)),
    })
  const side = page.locator('.editor.modified')
  await expect(side).toContainText('long text')
  await expect(page.getByText('1 difference')).toBeVisible({ timeout: 10_000 })
  await recordPauses(page)
  const note = side.locator('.mtkoverflow')
  await note.evaluate((element) => element.scrollIntoView({ inline: 'center' }))
  const box = await note.boundingBox()
  if (!box) throw new Error('The note is not on the page')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(note).toHaveCount(1)
  await expectNoFreeze(page, 'click at the end of a long line in Text compare')
})
