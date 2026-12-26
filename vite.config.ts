import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function applyFirebaseAppletConfigFallbacks(mode: string): void {
  if (process.env.NODE_ENV === 'test') return;
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) return;
  try {
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Record<string, unknown>;
    const existingEnv = loadEnv(mode, process.cwd(), '');
    const mappings: Array<[string, string]> = [
      ['VITE_FIREBASE_API_KEY', 'apiKey'],
      ['VITE_FIREBASE_AUTH_DOMAIN', 'authDomain'],
      ['VITE_FIREBASE_PROJECT_ID', 'projectId'],
      ['VITE_FIREBASE_APP_ID', 'appId'],
      ['VITE_FIREBASE_STORAGE_BUCKET', 'storageBucket'],
      ['VITE_FIREBASE_MESSAGING_SENDER_ID', 'messagingSenderId'],
      ['VITE_FIREBASE_DATABASE_ID', 'firestoreDatabaseId'],
    ];
    for (const [envKey, jsonKey] of mappings) {
      const configured = (process.env[envKey] ?? existingEnv[envKey] ?? '').trim();
      const fallback = typeof raw[jsonKey] === 'string' ? raw[jsonKey].trim() : '';
      if (!configured && fallback) {
        process.env[envKey] = fallback;
      }
    }
  } catch {
    // Leave explicit env vars untouched if local applet config cannot be parsed.
  }
}

// GitHub Pages project sites live below /<repository>/, while local and
// server-backed deployments use the domain root.
const base = process.env.QENGINE_GITHUB_PAGES === 'true' ? '/QEngine/' : '/';

export default defineConfig(({ mode }) => {
  applyFirebaseAppletConfigFallbacks(mode);
  return {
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
  };
});
