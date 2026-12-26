import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Builds public/sw.js after the bundle is ready.
 * The list of hashed bundle files is written into the service worker, so the
 * installed app can open offline after the first visit.
 */
function serviceWorkerPlugin(): Plugin {
  return {
    name: 'spendly-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = new Set<string>([
        '/',
        '/index.html',
        '/site.webmanifest',
        '/favicon.svg',
        '/icons/icon-192.png',
        '/icons/icon-512.png',
        '/icons/maskable-192.png',
        '/icons/maskable-512.png',
        '/icons/apple-touch-icon.png',
      ])
      for (const fileName of Object.keys(bundle)) {
        if (/\.(js|css|woff2?|png|svg|ico)$/.test(fileName)) {
          files.add('/' + fileName)
        }
      }
      const template = readFileSync(
        path.resolve(__dirname, 'src/pwa/service-worker.js'),
        'utf8'
      )
      const source = template
        .replace('__PRECACHE__', JSON.stringify([...files]))
        .replace('__BUILD_ID__', JSON.stringify(Date.now().toString(36)))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorkerPlugin()],
  // Tauri shows the Rust and Vite output together. Do not clear its output.
  clearScreen: false,
  server: {
    // Must match build.devUrl in src-tauri/tauri.conf.json.
    port: 5173,
    strictPort: true,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    target: 'es2020',
    sourcemap: false,
    cssCodeSplit: true,
    modulePreload: false,
    chunkSizeWarningLimit: 900,
    reportCompressedSize: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('@supabase')) return 'supabase'
          if (
            id.includes('jspdf') ||
            id.includes('html2canvas') ||
            id.includes('canvg') ||
            id.includes('dompurify') ||
            id.includes('purify')
          ) {
            return 'pdf'
          }
          if (
            id.includes('recharts') ||
            id.includes('d3-') ||
            id.includes('victory') ||
            id.includes('decimal.js')
          ) {
            return 'charts'
          }
          if (id.includes('lucide-react')) return 'icons'
          if (
            id.includes('react-router') ||
            id.includes('react-dom') ||
            id.includes('/react/') ||
            id.includes('scheduler')
          ) {
            return 'react'
          }
        },
      },
    },
  },
})
