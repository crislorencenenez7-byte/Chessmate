import fs from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  define: {
    __CHESSMATE_VERSION__: JSON.stringify(
      JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version
    ),
  },
  base: '/premium/',
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    proxy: {
      '/api': { target: 'http://127.0.0.1:3000', changeOrigin: true },
      '/socket.io': { target: 'http://127.0.0.1:3000', ws: true, changeOrigin: true },
    },
  },
  build: {
    outDir: '../public/premium',
    emptyOutDir: true,
  },
})
