import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  css: {
    postcss: {
      plugins: [],
    },
  },
  test: {
    environment: 'node',
    setupFiles: './src/testSetup.js',
    include: ['src/**/*.{test,spec}.{js,jsx}'],
    restoreMocks: true,
  },
})
