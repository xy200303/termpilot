import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  main: {
    build: {
      minify: 'esbuild',
      rollupOptions: {
        external: ['node:sqlite']
      }
    }
  },
  preload: {
    build: {
      minify: 'esbuild'
    }
  },
  renderer: {
    resolve: {
      alias: {
        '@': resolve('src/renderer/src')
      }
    },
    build: {
      minify: 'esbuild',
      modulePreload: {
        polyfill: false
      }
    },
    plugins: [react(), tailwindcss()]
  }
})
