const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

// Neon may need a few seconds to wake an idle compute. Prisma 6 defaults to a
// five-second connection timeout, which can expire before the compute is ready.
// Keep this runtime setting in code so it also applies when .env is not reloaded.
if (process.env.DATABASE_URL) {
  const timeoutParam = /([?&])connect_timeout=[^&#]*/i;
  process.env.DATABASE_URL = timeoutParam.test(process.env.DATABASE_URL)
    ? process.env.DATABASE_URL.replace(timeoutParam, '$1connect_timeout=30')
    : `${process.env.DATABASE_URL}${process.env.DATABASE_URL.includes('?') ? '&' : '?'}connect_timeout=30`;
}

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const passport = require('./src/config/passport');
const prisma = require('./db');
const authRoutes = require('./src/routes/authRoutes');
const userRoutes = require('./src/routes/userRoutes');
const publicUserRoutes = require('./src/routes/publicUserRoutes');
const dashboardRouter = require('./routes/dashboard/dashboardRouter');
const leaderboardRouter = require('./routes/leaderboard/leaderboardRouter');
const missionRouter = require('./routes/mission/missionRouter');
const analyticsRouter = require('./routes/analytics/analyticsRouter');
const { FRONTEND_URL } = require('./src/config/env');

const app = express();
const PORT = process.env.PORT || 5000;

// Behind a reverse proxy (nginx, Vercel, Render...) set TRUST_PROXY=true so
// req.ip reflects the real client instead of the proxy IP. Never trust the
// header when the server is directly exposed.
if (process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
}

// Baseline security headers (COOP/COEP for CheerpX are set further below).
app.use(
  helmet({
    // CSP is disabled here because this is a pure JSON API consumed by the
    // Vite-served frontend; a restrictive default would add no value.
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// CORS: only the deployed frontend may call the API. Requests without an
// Origin header (curl, same-origin, mobile apps) are allowed; browsers always
// send Origin on cross-site requests, so the allowlist is enforced there.
const corsOrigin = (origin, callback) => {
  if (!origin) return callback(null, true);
  const allowed = new Set(
    [FRONTEND_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'].filter(Boolean)
  );
  if (allowed.has(origin)) return callback(null, true);
  return callback(new Error(`Origin ${origin} is not allowed by CORS`));
};
app.use(
  cors({
    origin: corsOrigin,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86400,
  })
);

app.use(express.json());
app.use(passport.initialize());

// Cross-Origin Isolation & Security Headers (Required by CheerpX SharedArrayBuffer)
app.use((req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  next();
});

// Liveness health check for platform probes (no database query)
app.get('/api/health/live', (req, res) => {
  res.status(200).json({
    status: 'ok',
    message: 'Tux Tutor API is alive',
    timestamp: new Date().toISOString(),
  });
});

// Basic health check (no internal error details leaked)
app.get('/api/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: 'ok',
      message: 'Tux Tutor API & Database are healthy',
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(500).json({
      status: 'error',
      message: 'Database connection failed',
    });
  }
});

// Authentication Routes
app.use('/api/auth', authRoutes);

// User Profile Routes
app.use('/api/user', userRoutes);
app.use('/api/users', publicUserRoutes);

// Dashboard Routes
app.use('/api/dashboard', dashboardRouter);

// All-time leaderboard (ranked by XP on the backend)
app.use('/api/leaderboard', leaderboardRouter);

// Mission Workspace Routes
app.use('/api/missions', missionRouter);
app.use('/api/admin/analytics', analyticsRouter);

// Global Error Handler
app.use((err, req, res, _next) => {
  if (err?.message?.includes('not allowed by CORS')) {
    return res.status(403).json({ success: false, error: 'Origin not allowed.' });
  }
  console.error('[Unhandled Error]:', err);
  res.status(500).json({
    success: false,
    error: 'An internal server error occurred.',
  });
});

// Start Server
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT);
}

module.exports = app;
