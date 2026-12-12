import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import ui from '@nuxt/ui/vite'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path';

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [
    vue(),
    ui(),
    tailwindcss()
  ],
  server: {
    host: true,        // listen on 0.0.0.0, not just the container's localhost
    port: 5173,
    strictPort: true,  // fail instead of silently switching ports, so the forward stays correct
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src')
    },
  }
})
