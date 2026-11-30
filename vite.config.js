import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// GitHub Pages memakai subpath repository, sedangkan Vercel dan dev server
// menyajikan aplikasi dari root domain. VERCEL disediakan otomatis oleh Vercel.
export default defineConfig(({ command }) => {
  const isVercelBuild = Boolean(process.env.VERCEL);
  const isGitHubPagesBuild = command === 'build' && !isVercelBuild;

  return {
    plugins: [react()],
    base: isGitHubPagesBuild ? '/Learning-Creat-My-Website-Portofolio/' : '/',
    build: {
      outDir: 'docs',
    },
  };
});
