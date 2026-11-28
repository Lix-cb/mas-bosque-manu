import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// host: true serves the panel on the local network (http://<laptop-ip>:5173), so
// other computers on the same Wi-Fi can open it during the field test.
export default defineConfig({
  plugins: [react()],
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
})
