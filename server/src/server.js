import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { validateEnv, config } from './config/env.js';
import { connectDB } from './config/db.js';
import { autoSeedIfEmpty } from './utils/seed.js';
import { startOutboxWorker, stopOutboxWorker } from './utils/outbox.js';

import authRoutes from './routes/authRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import roomRoutes from './routes/roomRoutes.js';
import tenantRoutes from './routes/tenantRoutes.js';
import invoiceRoutes from './routes/invoiceRoutes.js';
import expenseRoutes from './routes/expenseRoutes.js';
import complaintRoutes from './routes/complaintRoutes.js';
import noticeRoutes from './routes/noticeRoutes.js';
import messRoutes from './routes/messRoutes.js';
import visitorRoutes from './routes/visitorRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';


const app = express();

// Security & Utility Middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// Strict Environment-Based CORS Allowlist
const isProduction = config.nodeEnv === 'production' || process.env.NODE_ENV === 'production';

if (isProduction || process.env.VERCEL) {
  app.set('trust proxy', 1);
}

const productionOrigins = [
  config.clientUrl,
  process.env.CLIENT_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : null,
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,

];

const developmentOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000'
];

const rawOrigins = isProduction
  ? productionOrigins
  : [...productionOrigins, ...developmentOrigins];

const allowedOrigins = [...new Set(rawOrigins
  .flatMap(url => (url ? url.split(',').map(s => s.trim().replace(/\/$/, '')) : []))
  .filter(Boolean))];

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, curl, server-side tests)
    if (!origin) {
      return callback(null, true);
    }
    const cleanOrigin = origin.replace(/\/$/, '');
    if (allowedOrigins.includes(cleanOrigin)) {
      return callback(null, true);
    }
    return callback(new Error(`CORS Error: Origin ${origin} not allowed by Access-Control-Allow-Origin policy`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(morgan(config.nodeEnv === 'production' ? 'combined' : 'dev'));
// Allow larger JSON bodies only on upload-capable routes; protect all other routes at 1 MB.
app.use('/api/invoices', express.json({ limit: '6mb' }));
app.use('/api/complaints', express.json({ limit: '6mb' }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Rate Limiting
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // 30 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again after 15 minutes.'
  }
});

const aiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // 30 prompts per minute
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'AI query limit reached. Please wait a moment before sending another message.'
  }
});

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false
});

app.use('/api/', generalLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/register-pg', authLimiter);
app.use('/api/auth/change-password', authLimiter);
app.use('/api/ai', aiLimiter);

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/tenants', tenantRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/notices', noticeRoutes);
app.use('/api/mess', messRoutes);
app.use('/api/visitors', visitorRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/settings', settingsRoutes);


// Health Check Endpoint (Safe MongoDB Connection Verification)
app.get('/api/health', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  let isDbConnected = false;
  if (mongoose.connection.readyState === 1) {
    try {
      await mongoose.connection.db.command({ping:1},{maxTimeMS:2000});
      isDbConnected = true;
    } catch { /* Never include driver diagnostics in public health responses. */ }
  }
  const status = isDbConnected ? 'healthy' : 'unhealthy';
  const httpStatus = isDbConnected ? 200 : 503;

  return res.status(httpStatus).json({
    status,
    timestamp: new Date().toISOString(),
    service: 'PG Management System API',
    database: isDbConnected ? 'connected' : 'disconnected'
  });
});

// API Overview
app.get('/api', (req, res) => {
  res.json({
    success: true,
    message: '🏠 PG Management System Backend API',
    endpoints: {
      auth: '/api/auth',
      dashboard: '/api/dashboard',
      rooms: '/api/rooms',
      tenants: '/api/tenants',
      invoices: '/api/invoices',
      expenses: '/api/expenses',
      complaints: '/api/complaints',
      notices: '/api/notices',
      mess: '/api/mess',
      visitors: '/api/visitors',
      reports: '/api/reports',
      ai: '/api/ai',
      notifications: '/api/notifications'
    }
  });
});

// Root Route
app.get('/', (req, res) => {
  res.send('🏠 PG Management System Backend API is running.');
});

// 404 Route Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `API Route not found: ${req.method} ${req.originalUrl}`
  });
});

// Global Centralized Error Handler
app.use((err, req, res, next) => {
  // Check for CORS error
  if (err.message && err.message.includes('CORS Error')) {
    return res.status(403).json({
      success: false,
      message: err.message
    });
  }

  // Handle malformed JSON bodies cleanly
  if (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400 && 'body' in err)) {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON request body'
    });
  }

  // Handle oversized request bodies cleanly
  if (err.type === 'entity.too.large' || err.status === 413) {
    return res.status(413).json({
      success: false,
      message: 'Request payload is too large'
    });
  }

  // Handle Mongoose CastError (invalid ObjectId) cleanly
  if (err.name === 'CastError' && err.kind === 'ObjectId') {
    return res.status(400).json({
      success: false,
      message: 'Invalid ID format'
    });
  }

  const isProd = config.nodeEnv === 'production' || process.env.NODE_ENV === 'production';
  const statusCode = err.statusCode || (res.statusCode === 200 ? 500 : res.statusCode);
  
  console.error('Unhandled Error:', err.stack || err.message);

  const safeMessage = err.expose
    ? err.message
    : isProd && statusCode >= 500
      ? 'Internal server error. Please try again later.'
      : (err.message || 'Internal Server Error');

  res.status(statusCode).json({
    success: false,
    message: safeMessage,
    errors: err.errors || undefined,
    ...(!isProd && { stack: err.stack })
  });
});

export const startServer = async () => {
  try {
    validateEnv();
    await connectDB();
    if (!isProduction && config.demoMode) {
      await autoSeedIfEmpty();
    }
    startOutboxWorker();
    const server = app.listen(config.port, () => {
      console.log(`🚀 PG Management Server running on http://localhost:${config.port}`);
    });
    const shutdown = () => {
      stopOutboxWorker();
      server.close(() => process.exit(0));
    };
    process.once('SIGTERM', shutdown);
    process.once('SIGINT', shutdown);
    return server;
  } catch (error) {
    console.error('Server startup aborted', /^[A-Z_]+$/.test(error.message) ? error.message : error.code || error.name);
    process.exit(1);
  }
};

export default app;

if (process.env.NODE_ENV !== 'test' && config.nodeEnv !== 'test' && !process.env.VERCEL) {
  startServer();
}
