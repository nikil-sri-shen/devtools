import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true })

/** Drops a file at a part of the width of the element, from 0 to 1. */
async function drop(page: Page, name: string, at: number, content: number[]) {
  await region(page, name).evaluate(
    (element, { at, content }) => {
      const dataTransfer = new DataTransfer()
      dataTransfer.items.add(new File([new Uint8Array(content)], 'data.bin'))
      const box = element.getBoundingClientRect()
      const clientX = box.left + box.width * at
      element.dispatchEvent(
        new DragEvent('drop', { dataTransfer, clientX, bubbles: true, cancelable: true }),
      )
    },
    { at, content },
  )
}
const bytes = (text: string) => [...Buffer.from(text)]

test('every tool but the token decoder fits in the window', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  for (const path of [
    '/json-viewer',
    '/json-compare',
    '/text-compare',
    '/base64',
    '/url',
    '/qr-code',
    '/timestamp',
    '/uuid',
  ]) {
    await page.goto(path)
    if (path === '/uuid') await button(page, 'Generate').click()
    else await button(page, 'Sample').click()
    if (path === '/json-compare') {
      await button(page, 'Compare').click()
      await expect(page.getByText('4 differences')).toBeVisible()
    }
    const overflow = () => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
    await expect.poll(overflow, path).toBeLessThanOrEqual(0)
  }
})

test('after comparing, the differences get more height than the inputs', async ({ page }) => {
  await page.goto('/json-compare')
  await button(page, 'Sample').click()
  const height = async (name: string) => (await region(page, name).boundingBox())?.height ?? 0
  const before = await height('Left')
  await button(page, 'Compare').click()
  await expect(page.getByText('4 differences')).toBeVisible()
  expect(await height('Left')).toBeLessThan(before / 2)
  expect(await height('Differences')).toBeGreaterThan((await height('Left')) * 1.5)
})

test('the line between two panels moves with the mouse and the keyboard', async ({ page }) => {
  await page.goto('/base64')
  const width = async () => Math.round((await region(page, 'Input').boundingBox())?.width ?? 0)
  const line = page.getByRole('separator')
  const start = await width()
  const box = await line.boundingBox()
  if (!box) throw new Error('No line')
  const y = box.y + box.height / 2
  await page.mouse.move(box.x + 6, y)
  await page.mouse.down()
  await page.mouse.move(box.x + 106, y)
  await page.mouse.up()
  expect(Math.abs((await width()) - start - 100)).toBeLessThan(3)
  await page.mouse.move(box.x - 200, y)
  expect(Math.abs((await width()) - start - 100)).toBeLessThan(3)

  await line.dblclick()
  expect(await width()).toBe(start)
  await line.press('End')
  await expect(line).toHaveAttribute('aria-valuenow', '80')
  await page.getByRole('link', { name: 'JWT decoder' }).click()
  await page.getByRole('link', { name: 'Base64' }).click()
  await expect(line).toHaveAttribute('aria-valuenow', '80')
})

test('a dropped file goes to the panel under it', async ({ page }) => {
  await page.goto('/text-compare')
  await expect(page.locator('.monaco-diff-editor')).toBeVisible()
  await drop(page, 'Texts', 0.75, bytes('right file'))
  await expect(page.locator('.editor.modified')).toContainText('right file')
  await drop(page, 'Texts', 0.25, bytes('left file'))
  await expect(page.locator('.editor.original')).toContainText('left file')

  await page.goto('/base64')
  await drop(page, 'Input', 0.5, [0xff, 0xfe, 0x00, 0xfb])
  await expect(page.getByLabel('Base64 output')).toHaveValue('//4A+w==')

  await page.goto('/json-compare')
  await drop(page, 'Right', 0.5, bytes('[1 2]'))
  await region(page, 'Right').getByRole('button', { name: 'Error on line 1' }).click()
  await expect(button(page, 'Compare')).toBeDisabled()
})

test('the parts of a token are marked in their place', async ({ page }) => {
  await page.goto('/jwt-decoder')
  await page.getByLabel('Token', { exact: true }).fill('Bearer e30.e30.abc')
  await expect(page.locator('.marked-copy span')).toHaveText(['e30', 'e30', 'abc'])
})
