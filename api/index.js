
import app from '../server/src/server.js';
import { connectDB } from '../server/src/config/db.js';
import { validateEnv, config } from '../server/src/config/env.js';


export default async function handler(req, res) {
  const origin = req.headers.origin;
  const isProd = config.nodeEnv === 'production' || process.env.NODE_ENV === 'production';
  const rawOrigins = [
    config.clientUrl,
    process.env.CLIENT_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : null,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
    !isProd ? 'http://localhost:5173' : null,
    !isProd ? 'http://127.0.0.1:5173' : null,
    !isProd ? 'http://localhost:3000' : null,
    !isProd ? 'http://127.0.0.1:3000' : null
  ];
  const allowedOriginList = [...new Set(
    rawOrigins
      .flatMap(u => (u ? u.split(',').map(s => s.trim().replace(/\/$/, '')) : []))
      .filter(Boolean)
  )];

  if (origin && allowedOriginList.includes(origin.replace(/\/$/, ''))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 200;
    return res.end();
  }

  try {
    validateEnv();
    await connectDB();
    return app(req, res);
  } catch (error) {
    const reason = /^[A-Z_]+$/.test(error.message) ? error.message : error.code || error.name;
    console.error('Database unavailable', reason);
    res.setHeader('Cache-Control', 'no-store');
    res.statusCode = 503;
    res.setHeader('Content-Type','application/json');
    return res.end(JSON.stringify({ success:false, message:'Service temporarily unavailable.' }));
  }
}
