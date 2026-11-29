import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The lab only binds to this computer and never talks to the project's API.
export default defineConfig({
  plugins: [react()],
  // The generated park geometry makes one large module; the lab is never deployed.
  build: { chunkSizeWarningLimit: 800 },
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
  preview: { host: '127.0.0.1', port: 5174, strictPort: true },
});
