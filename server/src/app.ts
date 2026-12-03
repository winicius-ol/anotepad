import fs from 'node:fs';
import path from 'node:path';
import express, { Express } from 'express';
import cookieParser from 'cookie-parser';
import { NotesDatabase } from './db';
import { createNotesRouter } from './routes/notes';
import { createAdminRouter } from './routes/admin';
import { createSiteAuthRouter, requireSiteAccess } from './routes/siteAuth';

export function createApp(db: NotesDatabase, clientDistDir?: string): Express {
  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/site-auth', createSiteAuthRouter(db));
  app.use('/api/notes', requireSiteAccess(db), createNotesRouter(db));
  app.use('/api/admin', createAdminRouter(db));

  if (clientDistDir && fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  return app;
}
