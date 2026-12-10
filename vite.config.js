// Vite-configuratie voor Energy Never Dies.
// Ontwikkelen: npm run dev  ·  Avond zelf: npm run show (build + preview, geen hot reload).
// Vast adres 127.0.0.1:5502: een veilige context voor de webcam en steeds dezelfde browseropslag.
import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));

const v4 = page => resolve(here, 'experience/v4', page);

export default defineConfig({
  root: '.',
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5502,
    strictPort: true,
    open: false,
    watch: { ignored: ['**/_site/**', '**/logs/**', '**/.git/**', '**/submission-backup/**'] }
  },
  preview: { host: '127.0.0.1', port: 5502, strictPort: true },
  optimizeDeps: { entries: ['experience/v4/*.html'] },
  worker: { format: 'es' },
  build: {
    target: 'esnext',
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        v4: v4('index.html'),
        control: v4('control.html'),
        output: v4('output.html'),
        mirror: v4('mirror.html'),
        lab: v4('lab.html'),
        projection: v4('projection-test.html'),
        phone: v4('phone/index.html')
      }
    }
  }
});
