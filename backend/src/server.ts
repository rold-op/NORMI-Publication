import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { env, isSupabaseConfigured } from './config/env';
import {
  createRateLimiter,
  csrfProtectionMiddleware,
  securityHeadersMiddleware,
} from './middleware/securityMiddleware';
import { claimingRouter } from './routes/claiming.routes';
import { editorialBoardRouter } from './routes/editorialBoard.routes';
import { jobsRouter } from './routes/jobs.routes';
import { portraitsRouter } from './routes/portraits.routes';
import { schoolPapersRouter } from './routes/schoolPapers.routes';
import { studentsRouter } from './routes/students.routes';
import { yearbooksRouter } from './routes/yearbooks.routes';
import { silentSyncService } from './services/silentSync.service';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const allowedOrigins = env.FRONTEND_ORIGIN.split(',')
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0 && origin !== '*');

app.use(securityHeadersMiddleware);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Request-Id'],
  })
);
app.use(express.json({ limit: '16mb' }));
app.use(csrfProtectionMiddleware(allowedOrigins));

const standardApiLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 120,
});

const heavyActionLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 25,
  message: 'Rate limit exceeded for heavy upload/background job endpoint. Try again shortly.',
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'norminian-publication-backend',
    supabaseConfigured: isSupabaseConfigured,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/students', standardApiLimiter, studentsRouter);
app.use('/api/claiming', standardApiLimiter, claimingRouter);
app.use('/api/portraits', heavyActionLimiter, portraitsRouter);
app.use('/api/yearbooks', standardApiLimiter, yearbooksRouter);
app.use('/api/school-papers', standardApiLimiter, schoolPapersRouter);
app.use('/api/editorial-board', standardApiLimiter, editorialBoardRouter);
app.use('/api/jobs', heavyActionLimiter, jobsRouter);

app.use((err: Error & { statusCode?: number }, _req: Request, res: Response, _next: NextFunction) => {
  const statusCode = err.statusCode && err.statusCode >= 400 ? err.statusCode : 500;
  const isProd5xx = env.NODE_ENV === 'production' && statusCode >= 500;
  if (statusCode >= 500) {
    console.error('[API Error]', err.message);
  }
  res.status(statusCode).json({
    error: isProd5xx ? 'Internal server error' : err.message || 'Internal server error',
  });
});

app.listen(env.PORT, () => {
  silentSyncService.start();
  console.log(
    `[Norminian Publication Backend] Listening on http://localhost:${env.PORT} (Supabase configured: ${isSupabaseConfigured})`
  );
});
