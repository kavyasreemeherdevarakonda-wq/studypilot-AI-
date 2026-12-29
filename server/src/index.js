import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { globalRateLimiter } from './middleware/rateLimiter.js';
import { requireAuth } from './middleware/requireAuth.js';
import { errorHandler } from './middleware/errorHandler.js';
import { isSupabaseConfigured } from './lib/supabaseAdmin.js';
import { isGeminiConfigured, GEMINI_MODEL } from './lib/gemini.js';

import profileRoutes from './routes/profile.js';
import subjectRoutes from './routes/subjects.js';
import taskRoutes from './routes/tasks.js';
import materialRoutes from './routes/materials.js';
import noteRoutes from './routes/notes.js';
import chatRoutes from './routes/chat.js';
import quizRoutes from './routes/quizzes.js';
import flashcardRoutes from './routes/flashcards.js';
import sessionRoutes from './routes/sessions.js';
import analyticsRoutes from './routes/analytics.js';

const app = express();
const PORT = Number(process.env.PORT) || 5000;

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS policy.`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use('/api', globalRateLimiter);

// Public health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'StudyPilot AI API',
    timestamp: new Date().toISOString(),
    config: {
      supabaseConfigured: isSupabaseConfigured,
      geminiConfigured: isGeminiConfigured,
      geminiModel: GEMINI_MODEL,
    },
  });
});

// Protected routes (Supabase Bearer JWT required)
app.use('/api/profile', requireAuth, profileRoutes);
app.use('/api/subjects', requireAuth, subjectRoutes);
app.use('/api/tasks', requireAuth, taskRoutes);
app.use('/api/materials', requireAuth, materialRoutes);
app.use('/api/notes', requireAuth, noteRoutes);
app.use('/api/chat', requireAuth, chatRoutes);
app.use('/api/quizzes', requireAuth, quizRoutes);
app.use('/api/flashcards', requireAuth, flashcardRoutes);
app.use('/api/sessions', requireAuth, sessionRoutes);
app.use('/api/analytics', requireAuth, analyticsRoutes);

// 404 handler for unknown API routes
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`StudyPilot AI API running on http://localhost:${PORT}`);
  if (!isSupabaseConfigured) {
    console.warn(
      'WARNING: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing in server/.env.'
    );
  }
  if (!isGeminiConfigured) {
    console.warn('WARNING: GEMINI_API_KEY is missing in server/.env. AI routes will reject requests until configured.');
  }
});
