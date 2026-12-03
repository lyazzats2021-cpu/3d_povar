import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  plugins: [
    {
      name: 'three-license-notice',
      apply: 'build',
      transformIndexHtml(html) {
        const notice = readFileSync(new URL('../LICENSE', import.meta.resolve('three')), 'utf8');
        return html.replace('</html>', '<!--\n' + notice + '-->\n</html>');
      },
    },
    viteSingleFile(),
  ],
  build: { sourcemap: false },
});
