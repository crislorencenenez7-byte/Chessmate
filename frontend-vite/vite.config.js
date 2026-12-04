import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// React preview builds are isolated from the live classic ChessMate homepage.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: '../public/experimental-react', emptyOutDir: true }
})
