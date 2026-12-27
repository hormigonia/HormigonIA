import { defineConfig } from 'vite';
import { transform } from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Minifica en `dist/` los scripts clásicos servidos desde `public/` sin tocar los originales legibles.
 */
function minifyPublicScriptsPlugin() {
  const targets = ['app_v2.js', 'ai.js', 'geotecnia.js', 'supabase-client.js'];
  return {
    name: 'minify-public-scripts',
    apply: 'build',
    async closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      for (const file of targets) {
        const fullPath = path.join(distDir, file);
        try {
          const code = await fs.readFile(fullPath, 'utf8');
          const res = await transform(code, {
            loader: 'js',
            minify: true,
            target: 'es2020',
            legalComments: 'none'
          });
          await fs.writeFile(fullPath, res.code, 'utf8');
        } catch (err) {
          console.warn(`[minify-public-scripts] Omitido ${file}:`, err?.message || err);
        }
      }
    }
  };
}

export default defineConfig({
  plugins: [minifyPublicScriptsPlugin()],
  server: {
    port: 5173,
    open: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        secure: false
      }
    }
  },
  build: {
    target: 'esnext',
    rollupOptions: {
      input: {
        main: 'index.html',
        tecnico: 'manual_tecnico.html',
        usuario: 'manual_usuario.html',
        privacidad: 'declaracion_privacidad.html'
      }
    }
  }
});
