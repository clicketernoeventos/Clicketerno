import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// El resultado se arma en ../captain y esa carpeta SE COMMITEA: Cloudflare
// publica archivos ya hechos (no corre ningún build). Ver DISENO.md.
export default defineConfig({
  base: '/captain/',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: '../captain',
    emptyOutDir: false,          // no borrar los archivos de versiones anteriores: un teléfono con la página vieja abierta los sigue pidiendo
    target: 'es2020',
    assetsInlineLimit: 0,        // la CSP del sitio no deja data: en scripts; fuentes y fotos van como archivos
    chunkSizeWarningLimit: 700,
  },
  server: { port: 5199 },
})
