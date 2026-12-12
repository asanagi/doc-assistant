import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: __dirname,
  base: '/app/',
  build: {
    outDir: resolve(__dirname, '../dist/app'),
    emptyOutDir: true,
  },
});
