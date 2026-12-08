import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, 'public');

const REWRITE_MAP: Record<string, string> = {
  '/': '/index.html',
  '/index.html': '/index.html',
  '/how-it-works': '/how-it-works.html',
  '/features': '/features.html',
  '/faq': '/faq.html',
  '/history': '/history.html',
  '/feedback': '/feedback.html',
  '/support': '/support.html',
  '/about': '/about.html',
  '/privacy': '/privacy.html',
  '/terms': '/terms.html',
  '/delete': '/delete.html',
  '/delete-account': '/delete.html',
  '/404': '/404.html',
  '/admin': '/admin/index.html',
  '/admin/': '/admin/index.html',
  '/admin-panel': '/admin-panel/index.html',
  '/admin-panel/': '/admin-panel/index.html',
  '/auth': '/auth-action.html',
  '/auth/': '/auth-action.html',
  '/auth/action': '/auth-action.html',
  '/auth/action/': '/auth-action.html',
  '/__/auth/action': '/auth-action.html',
  '/__/auth/action/': '/auth-action.html',
};

function resolvePublicHtml(urlPathname: string): string | null {
  const cleanPath = urlPathname.replace(/\/+$/, '') || '/';

  if (REWRITE_MAP[urlPathname]) {
    return path.join(publicDir, REWRITE_MAP[urlPathname]);
  }
  if (REWRITE_MAP[cleanPath]) {
    return path.join(publicDir, REWRITE_MAP[cleanPath]);
  }
  if (cleanPath.startsWith('/__/auth/') || cleanPath.startsWith('/auth/')) {
    return path.join(publicDir, '/auth-action.html');
  }

  // Exact .html file in public/
  if (cleanPath.endsWith('.html')) {
    const exactFile = path.join(publicDir, cleanPath);
    if (fs.existsSync(exactFile) && fs.statSync(exactFile).isFile()) {
      return exactFile;
    }
  }

  // Clean URL support (e.g. /how-it-works -> /how-it-works.html)
  if (!path.extname(cleanPath)) {
    const htmlCandidate = path.join(publicDir, `${cleanPath}.html`);
    if (fs.existsSync(htmlCandidate) && fs.statSync(htmlCandidate).isFile()) {
      return htmlCandidate;
    }
    const dirIndexCandidate = path.join(publicDir, cleanPath, 'index.html');
    if (fs.existsSync(dirIndexCandidate) && fs.statSync(dirIndexCandidate).isFile()) {
      return dirIndexCandidate;
    }
  }

  return null;
}

function taskGullakStaticPlugin(): Plugin {
  const middleware = (req: any, res: any, next: any) => {
    if (!req.url || (req.method !== 'GET' && req.method !== 'HEAD')) {
      return next();
    }

    const [rawPath] = req.url.split('?');
    const pathname = decodeURIComponent(rawPath || '/');

    const htmlFile = resolvePublicHtml(pathname);
    if (htmlFile && fs.existsSync(htmlFile)) {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(fs.readFileSync(htmlFile));
      return;
    }

    next();
  };

  return {
    name: 'task-gullak-static-site',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
    closeBundle() {
      const distIndex = path.resolve(__dirname, 'dist/index.html');
      const pubIndex = path.join(publicDir, 'index.html');
      if (fs.existsSync(pubIndex) && fs.existsSync(path.dirname(distIndex))) {
        fs.copyFileSync(pubIndex, distIndex);
      }
    },
  };
}

export default defineConfig({
  plugins: [taskGullakStaticPlugin(), react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 3000,
  },
  build: {
    target: 'es2015',
    minify: 'esbuild',
    sourcemap: false,
    cssCodeSplit: true,
    assetsInlineLimit: 4096,
    rollupOptions: {
      output: {
        compact: true,
        entryFileNames: 'assets/[hash].js',
        chunkFileNames: 'assets/[hash].js',
        assetFileNames: 'assets/[hash].[ext]',
      },
    },
  },
  esbuild: {
    drop: ['console', 'debugger'],
    legalComments: 'none',
  },
});
