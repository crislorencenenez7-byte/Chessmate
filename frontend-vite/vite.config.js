import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { fileURLToPath } from 'node:url'

const envDir = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, 'VITE_')
  const isAdvance = env.VITE_CHESSMATE_SERVER_CHANNEL === 'advance'

  return {
    base: './',
    envDir,
    plugins: [react()],
    server: {
      host: '0.0.0.0',
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:3000',
          changeOrigin: true,
        },
        '/socket.io': {
          target: 'http://127.0.0.1:3000',
          ws: true,
          changeOrigin: true,
        },
      },
    },
    build: {
      outDir: process.env.VERCEL ? 'dist' : (isAdvance ? '../public/experimental-react' : '../public'),
      emptyOutDir: true,
    },
  }
})
