import fs from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const execAsync = promisify(exec);

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 25 * 1024 * 1024) {
        reject(new Error('Payload terlalu besar'));
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Format JSON tidak valid'));
      }
    });
    req.on('error', reject);
  });
}

function syncPublicDataPlugin() {
  return {
    name: 'sync-public-portfolio-data',
    configureServer(server) {
      const rootDir = server.config.root;
      const publicDataPath = path.resolve(rootDir, 'public/portfolio-data.json');

      server.middlewares.use('/__sync-public-data', async (req, res, next) => {
        if (req.method !== 'POST') return next();
        res.setHeader('Content-Type', 'application/json');
        try {
          const body = await readJsonBody(req);
          if (!body || typeof body !== 'object') {
            res.statusCode = 400;
            res.end(JSON.stringify({ status: 'error', message: 'Data tidak valid' }));
            return;
          }
          fs.mkdirSync(path.dirname(publicDataPath), { recursive: true });
          fs.writeFileSync(publicDataPath, JSON.stringify(body, null, 2), 'utf8');
          res.statusCode = 200;
          res.end(JSON.stringify({ status: 'success', path: 'public/portfolio-data.json' }));
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ status: 'error', message: err.message }));
        }
      });

      server.middlewares.use('/__publish-public', async (req, res, next) => {
        if (req.method !== 'POST') return next();
        res.setHeader('Content-Type', 'application/json');
        try {
          const body = await readJsonBody(req);
          if (body && typeof body === 'object' && body.profile) {
            fs.mkdirSync(path.dirname(publicDataPath), { recursive: true });
            fs.writeFileSync(publicDataPath, JSON.stringify(body, null, 2), 'utf8');
          }

          await execAsync('npm run build', { cwd: rootDir });

          await execAsync('git add public/portfolio-data.json docs', { cwd: rootDir });
          const { stdout: diffOut } = await execAsync(
            'git diff --cached --name-only',
            { cwd: rootDir }
          );

          if (!diffOut.trim()) {
            res.statusCode = 200;
            res.end(JSON.stringify({
              status: 'success',
              built: true,
              pushed: true,
              message: 'Build selesai! Tidak ada perubahan baru yang perlu dikirim ke GitHub.',
            }));
            return;
          }

          await execAsync('git commit -m "Update portfolio data from Admin"', { cwd: rootDir });
          try {
            await execAsync('git push', { cwd: rootDir });
            res.statusCode = 200;
            res.end(JSON.stringify({
              status: 'success',
              built: true,
              pushed: true,
              message: 'Berhasil! Perubahan sudah di-build & dikirim ke GitHub. Link public akan otomatis terbarui dalam ~1 menit.',
            }));
          } catch (pushErr) {
            res.statusCode = 200;
            res.end(JSON.stringify({
              status: 'partial',
              built: true,
              pushed: false,
              message: `Build & commit lokal berhasil, namun git push gagal: ${pushErr.message}. Jalankan "git push" secara manual.`,
            }));
          }
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ status: 'error', message: err.message }));
        }
      });
    },
  };
}

// GitHub Pages memakai subpath repository, sedangkan Vercel dan dev server
// menyajikan aplikasi dari root domain. VERCEL disediakan otomatis oleh Vercel.
export default defineConfig(({ command }) => {
  const isVercelBuild = Boolean(process.env.VERCEL);
  const isGitHubPagesBuild = command === 'build' && !isVercelBuild;

  return {
    plugins: [react(), syncPublicDataPlugin()],
    base: isGitHubPagesBuild ? '/Learning-Creat-My-Website-Portofolio/' : '/',
    build: {
      outDir: 'docs',
    },
  };
});
