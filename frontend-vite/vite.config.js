import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    proxy: {
      '/api': { target: 'http://127.0.0.1:3101', changeOrigin: true },
      '/socket.io': { target: 'http://127.0.0.1:3101', ws: true, changeOrigin: true },
    },
  },
  build: {
    outDir: '../public/experimental-react',
    emptyOutDir: true,
  },
})
