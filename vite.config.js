import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { nodePolyfills } from 'vite-plugin-node-polyfills'

function offlineDownloadsWorker() {
  return {
    name: 'fit-mirror-offline-downloads',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const assets = Object.keys(bundle).filter(name => /\.(?:js|css)$/.test(name)).sort().map(name => `/${name}`);
        const version = createHash('sha256').update(JSON.stringify(assets)).digest('hex').slice(0, 12);
        const source = readFileSync(new URL('./src/offline-worker.js', import.meta.url), 'utf8')
          .replace("'__OFFLINE_ASSETS__'", JSON.stringify(assets))
          .replace('__OFFLINE_VERSION__', version);
        this.emitFile({ type: 'asset', fileName: 'offline-worker.js', source });
      },
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    offlineDownloadsWorker(),
    // Required for @solana/web3.js — polyfills Buffer, process, crypto in browser
    nodePolyfills({
      globals: { Buffer: true, global: true, process: true },
      protocolImports: true,
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    include: ['@solana/web3.js', '@solana/spl-token'],
    esbuildOptions: { target: 'esnext' },
  },
  build: {
    target: 'esnext',
  },
});
