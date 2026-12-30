import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  worker: { format: 'es' },
  // Two pages: the city game, and the real geography of Muvattupuzha.
  build: { target: 'es2022', chunkSizeWarningLimit: 3000, rollupOptions: { input: { main: 'index.html', geography: 'geography.html' } } },
});
