import { defineConfig } from 'vite';
export default defineConfig({
  root: 'client',
  base: '/',
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0, sourcemap: false },
  test: { root: '.', include: ['test/unit/**/*.test.ts'], testTimeout: 110000 },
} as never);
