import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { securityHeaders } from './deploy/headers.ts'

export default defineConfig({
  plugins: [react()],
  build: {
    // Monaco is about 4 MB. It is loaded only by the tool pages that use it.
    chunkSizeWarningLimit: 4500,
    // The first versions with light-dark(). For older ones the build replaces it with colours that
    // follow only the system, and not the theme chosen on the page.
    cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5'],
  },
  preview: { headers: securityHeaders },
  test: {
    environment: 'jsdom',
    include: ['{src,deploy}/**/*.test.{ts,tsx}'],
  },
})
