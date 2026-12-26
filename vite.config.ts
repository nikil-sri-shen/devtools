import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // Monaco is about 4 MB. It is loaded only by the tool pages that use it.
  build: { chunkSizeWarningLimit: 4500 },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
