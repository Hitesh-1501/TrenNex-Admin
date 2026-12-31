import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

const source = fileURLToPath(new URL('./src', import.meta.url));
const fixture = fileURLToPath(
  new URL('./src/tests/browser/orders-fixture.service.ts', import.meta.url),
);

/** Separate local-only entry; the normal app build never imports these fixtures. */
export default defineConfig({
  envDir: false,
  plugins: [
    {
      name: 'orders-visual-fixture-only',
      enforce: 'pre',
      resolveId(id, importer) {
        if (
          id === '../services/orders.service' &&
          importer?.replaceAll('\\', '/').includes('/src/features/orders/')
        )
          return fixture;
        return null;
      },
    },
    react(),
    tailwindcss(),
  ],
  resolve: { alias: { '@': source } },
  server: { host: '127.0.0.1', port: 5175, strictPort: true },
});
