import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The stack of docker-compose.yml. `changeOrigin` stays off: Logto builds addresses from the host.
const logto = { target: 'http://localhost:3001', changeOrigin: false }

export default defineConfig({
  // tanstackRouter must run before react(): it writes routeTree.gen.ts.
  plugins: [tanstackRouter({ target: 'react' }), react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  // The Content-Security-Policy only allows fonts from files, not inlined ones.
  build: { assetsInlineLimit: 0 },
  server: {
    port: 5175,
    strictPort: true,
    // The same routes as docker/nginx.conf.template.
    proxy: { '/api': logto, '/oidc': logto, '/.well-known': logto, '/consent': logto },
  },
})
