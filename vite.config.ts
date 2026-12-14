import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// GitHub Pages project sites live below /<repository>/, while local and
// server-backed deployments use the domain root.
const base = process.env.QENGINE_GITHUB_PAGES === 'true' ? '/QEngine/' : '/';

export default defineConfig({
  base,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      'react/jsx-runtime': 'preact/jsx-runtime',
      react: 'preact/compat',
    },
  },
  build: {
    sourcemap: process.env.QENGINE_BUNDLE_ANALYSIS === '1',
    target: 'es2020',
    assetsInlineLimit: 4096,
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
});
