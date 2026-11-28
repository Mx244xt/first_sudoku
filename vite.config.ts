import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const rootDir = fileURLToPath(new URL('.', import.meta.url));

// React 版アプリは app/ 配下に置き、現行の src/（Vanilla JS 版）とは
// 併存させる。ビルド成果物は dist/ に出す（フェーズ3で配信先を切替）。
export default defineConfig({
  root: 'app',
  // S3 のルートから配信されるため、相対パスでアセットを参照する
  base: './',
  plugins: [react()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: fileURLToPath(new URL('./app/index.html', import.meta.url)),
        sudoku: fileURLToPath(new URL('./app/sudoku.html', import.meta.url)),
      },
    },
  },
  test: {
    // Vitest はリポジトリルートから app/ 配下のテストを拾う
    root: rootDir,
    environment: 'jsdom',
    include: ['app/**/*.test.{ts,tsx}'],
  },
});
