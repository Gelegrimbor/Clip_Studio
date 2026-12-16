import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { healthRouter } from './server/routes/health.ts';
import { analyzeRouter } from './server/routes/analyze.ts';
import { apiErrorHandler } from './server/middleware/errorHandler.ts';
import { APP_CONFIG } from './src/config/app.config.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use('/api', healthRouter);
  app.use('/api', analyzeRouter);

  // Return genuine 404 when sample.mp4 is not present in /public so the UI can hide "Use sample"
  app.use(APP_CONFIG.SAMPLE_VIDEO_PATH, (req, res, next) => {
    const sampleFile = path.resolve(__dirname, 'public', 'sample.mp4');
    if (!fs.existsSync(sampleFile)) {
      res.status(404).end();
      return;
    }
    if (req.method === 'HEAD') {
      const stat = fs.statSync(sampleFile);
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Length', String(stat.size));
      res.status(200).end();
      return;
    }
    next();
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.use(apiErrorHandler);

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Clip Studio server listening on http://localhost:${PORT}`);
  });
}

startServer();
