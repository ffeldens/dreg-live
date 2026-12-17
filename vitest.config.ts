import { defineConfig } from 'vitest/config'
import path from 'node:path'

export default defineConfig({
  // Permite renderizar paginas .tsx nos testes (runtime automatico, como no Next).
  esbuild: { jsx: 'automatic' },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      'server-only': path.resolve(__dirname, './src/test-stubs/server-only.ts'),
    },
  },
})
