import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'docs',
    emptyOutDir: false,
    sourcemap: false,
    target: 'es2022',
  },
  server: {
    port: 4173,
    strictPort: false,
  },
});
