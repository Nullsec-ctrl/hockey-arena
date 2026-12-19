import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,   // слушать все сетевые интерфейсы: сайт доступен в локальной сети
    proxy: {
      '/api': 'http://localhost:3001',   // всё, что начинается с /api, уходит на Express
    },
  },
})
