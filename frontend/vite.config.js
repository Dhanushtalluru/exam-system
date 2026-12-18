import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// The browser only talks to this server. It forwards /api to the backend on the same computer,
// so only ONE port (5173 for development, 4173 for preview) ever needs to be shared.
const proxy = { '/api': { target: 'http://127.0.0.1:8080', changeOrigin: true } };
export default defineConfig({
  plugins: [react()],
  // host: true listens on every network card, allowedHosts: true accepts tunnel and domain names
  server: { host: true, port: 5173, allowedHosts: true, proxy },
  preview: { host: true, port: 4173, allowedHosts: true, proxy }
});