import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      // Proxy for OpenRouteService
      '/api/ors': {
        target: 'https://api.openrouteservice.org',
        changeOrigin: true,
        // FIX: The forward slash in the regex was not escaped, causing a parsing error.
        rewrite: (path) => path.replace(/^\/api\/ors/, ''),
      },
    },
  },
})