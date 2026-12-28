import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'node:path';
import fs from 'node:fs';

import authRouter from './routes/auth.js';
import eventsRouter from './routes/events.js';
import checkoutRouter from './routes/checkout.js';
import meRouter from './routes/me.js';
import notificationsRouter from './routes/notifications.js';
import organizerRouter from './routes/organizer.js';
import adminRouter from './routes/admin.js';
import { notFound, errorHandler } from './middleware/error.js';

export function createApp() {
  const app = express();
  const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.set('trust proxy', 1);
  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || origins.includes('*') || origins.includes(origin)),
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

  app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'eventsphere-api', version: '2.0.0', time: new Date().toISOString() }));

  app.use('/api/auth', authRouter);
  app.use('/api/events', eventsRouter);
  app.use('/api/checkout', checkoutRouter);
  app.use('/api/me', meRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/organizer', organizerRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api', notFound);

  // Optional: serve the built frontend from the same server (set SERVE_CLIENT=../frontend/dist)
  if (process.env.SERVE_CLIENT) {
    const dist = path.resolve(process.cwd(), process.env.SERVE_CLIENT);
    if (fs.existsSync(dist)) {
      app.use(express.static(dist, { maxAge: '7d', index: false }));
      app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
    }
  }

  app.use(errorHandler);
  return app;
}
