import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { env, isSupabaseConfigured } from './config/env';
import { claimingRouter } from './routes/claiming.routes';
import { editorialBoardRouter } from './routes/editorialBoard.routes';
import { portraitsRouter } from './routes/portraits.routes';
import { schoolPapersRouter } from './routes/schoolPapers.routes';
import { studentsRouter } from './routes/students.routes';
import { yearbooksRouter } from './routes/yearbooks.routes';

const app = express();

app.use(
  cors({
    origin: env.FRONTEND_ORIGIN.split(',').map((origin) => origin.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '16mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'norminian-publication-backend',
    supabaseConfigured: isSupabaseConfigured,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/students', studentsRouter);
app.use('/api/claiming', claimingRouter);
app.use('/api/portraits', portraitsRouter);
app.use('/api/yearbooks', yearbooksRouter);
app.use('/api/school-papers', schoolPapersRouter);
app.use('/api/editorial-board', editorialBoardRouter);

app.use((err: Error & { statusCode?: number }, _req: Request, res: Response, _next: NextFunction) => {
  const statusCode = err.statusCode && err.statusCode >= 400 ? err.statusCode : 500;
  res.status(statusCode).json({
    error: err.message || 'Internal server error',
  });
});

app.listen(env.PORT, () => {
  console.log(
    `[Norminian Publication Backend] Listening on http://localhost:${env.PORT} (Supabase configured: ${isSupabaseConfigured})`
  );
});
