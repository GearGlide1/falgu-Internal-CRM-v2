import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The app talks to the existing Express API. In development Vite proxies /api to it,
// so no address has to be configured. In production set VITE_API_URL to the API address.
export default defineConfig({
  plugins: [react()],
  server: { host: '0.0.0.0', port: 5173, allowedHosts: true, proxy: { '/api': { target: process.env.VITE_API_URL || 'http://localhost:8080', changeOrigin: true } } },
  preview: { host: '0.0.0.0', port: 4173, allowedHosts: true, proxy: { '/api': { target: process.env.VITE_API_URL || 'http://localhost:8080', changeOrigin: true } } },
  build: { target: 'es2020', sourcemap: false }
});
