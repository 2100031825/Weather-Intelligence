import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/weatherstack': {
        target: 'http://api.weatherstack.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/weatherstack/, ''),
      },
    },
  },
})
