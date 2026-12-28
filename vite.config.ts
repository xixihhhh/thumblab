import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    // Localize the site before bundling without changing the published CLI fixtures.
    {
      name: 'thumblab-web-copy',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/engine/samples.ts')) {
          return source
            .replace('Stop Using Soft Drop Shadows: 5 Typography Rules That Convert', 'Five ways to make thumbnail text easier to read')
            .replace('别再滥用模糊阴影了：让封面点击率翻倍的 5 条排版铁律', '让封面文字更易读的 5 个排版技巧');
        }
        if (id.endsWith('/src/engine/vision-sim.ts')) {
          return source.replace('剥离色相仅检验明暗层次：高点击率封面在纯灰度下依然一眼抓主次。', '去掉颜色后，检查标题和主体的明暗层次是否清晰。');
        }
      },
    },
  ],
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
