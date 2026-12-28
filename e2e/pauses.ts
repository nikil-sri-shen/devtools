import { expect, type Page } from '@playwright/test'

// GitHub's machines are up to four times slower than the Mac these limits were chosen on.
const slowness = process.env.CI ? 3 : 1

/** Starts recording how long the page's own thread is blocked. Call it after opening the page. */
export async function recordPauses(page: Page) {
  await page.evaluate(() => {
    const pauses: number[] = []
    Object.assign(window, { pauses })
    new PerformanceObserver((list) => {
      pauses.push(...list.getEntries().map(({ duration }) => duration))
    }).observe({ entryTypes: ['longtask'] })
  })
}

/** Prints the longest pause since the last call, and fails if the tab was frozen. */
export async function expectNoFreeze(page: Page, action: string, limit = 1000) {
  // The browser reports a pause a little after it ends.
  await page.waitForTimeout(200)
  const longest = await page.evaluate(() =>
    Math.max(0, ...(window as unknown as { pauses: number[] }).pauses.splice(0)),
  )
  console.log(`Longest pause, ${action}: ${Math.round(longest)} ms`)
  expect(longest, action).toBeLessThan(limit * slowness)
}
