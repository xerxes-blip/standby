/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
})
