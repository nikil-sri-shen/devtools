import { defineConfig } from '@playwright/test'

const url = 'http://localhost:4173'

// Runs against the production build, so run `npm run build` first.
export default defineConfig({
  testDir: 'e2e',
  forbidOnly: true,
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: url },
  // No device preset: it reports Windows, which changes the editor's shortcuts on a Mac.
  projects: [{ name: 'chrome', use: { channel: 'chrome' } }],
  webServer: {
    command: 'npm run preview -- --port 4173 --strictPort',
    url,
    reuseExistingServer: false,
  },
})
