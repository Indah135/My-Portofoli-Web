import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [react()],
  // GitHub Pages memakai subpath, sedangkan dev server berjalan dari root.
  base: command === 'build' ? '/Learning-Creat-My-Website-Portofolio/' : '/',
  build: {
    outDir: 'docs',
  },
}));
