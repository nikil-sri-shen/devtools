import { expect, test } from '@playwright/test'
import { securityHeaders } from '../deploy/headers.ts'

test('every page sends the security headers and works with them', async ({ page }) => {
  const blocked: string[] = []
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) blocked.push(message.text())
  })
  await page.goto('/')
  const links = await page
    .locator('main a[href^="/"]')
    .evaluateAll((all) => all.map((link) => link.getAttribute('href')!))
  const paths = [...new Set(['/', ...links])]
  expect(paths.length).toBeGreaterThanOrEqual(11)
  for (const path of paths) {
    // Not from the page: Chrome leaves out Strict-Transport-Security on http://localhost.
    const headers = (await page.request.get(path)).headers()
    for (const [name, value] of Object.entries(securityHeaders)) {
      expect(headers[name.toLowerCase()], `${name} on ${path}`).toBe(value)
    }
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForLoadState('networkidle')
  }
  expect(blocked).toEqual([])
})

test('the policy blocks added scripts and requests', async ({ page }) => {
  await page.goto('/')
  const result = await page.evaluate(async () => {
    const script = document.createElement('script')
    script.textContent = 'window.injected = true'
    document.head.append(script)
    const request = await fetch('/icon.svg').then(
      () => 'sent',
      () => 'blocked',
    )
    return { ran: 'injected' in window, request }
  })
  expect(result).toEqual({ ran: false, request: 'blocked' })
})
