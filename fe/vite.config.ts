import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Dùng chung file .env ở thư mục gốc repo với BE (chỉ biến VITE_* được đưa vào FE).
  envDir: '..',
  plugins: [
    react(),
    tailwindcss(),
  ],
})
