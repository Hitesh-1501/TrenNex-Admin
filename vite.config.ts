import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig(({ mode }) => ({
  // Tests use explicit fixtures; never inherit a developer's private staging file.
  envDir: mode === 'test' ? false : undefined,
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    maxWorkers: 4,
    setupFiles: ['./src/tests/setup.ts'],
    css: true,
    env: {
      VITE_PREVIEW_MODE: 'local',
      VITE_FIREBASE_APP_CHECK_ENABLED: 'false',
      VITE_FIREBASE_APP_CHECK_DEBUG: 'false',
    },
  },
}));
