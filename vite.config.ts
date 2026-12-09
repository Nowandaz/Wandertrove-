/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Only unit/component tests here; the Playwright specs in e2e/ run with `npm run e2e`.
  test: { environment: 'node', include: ['src/**/*.test.{ts,tsx}'] },
})
