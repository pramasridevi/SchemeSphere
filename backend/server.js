import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import GovernmentScheme from './models/GovernmentScheme.js';
import { officialSchemeCatalog } from './data/schemeCatalog.js';
import authRoutes from './routes/auth.js';
import profileRoutes from './routes/profile.js';
import schemeRoutes from './routes/schemes.js';
import assistantRoutes from './routes/assistant.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const configuredOrigins = [
  ...(process.env.CLIENT_URL || '').split(','),
  ...(process.env.CORS_ORIGINS || '').split(','),
  ...(process.env.NODE_ENV === 'production' ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173']),
].map((origin) => origin.trim().replace(/\/+$/, '')).filter(Boolean);
const allowedOrigins = [...new Set(configuredOrigins)];
app.locals.mongoReady = false;
app.locals.mongoStatus = process.env.MONGODB_URI ? 'connecting' : 'not_configured';

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
}));

// Body Parser Middleware
app.use(express.json());

// Healthcheck Route
app.get('/api/health', (req, res) => {
  res.json({
    status: req.app.locals.mongoReady ? 'ok' : 'degraded',
    service: 'SchemeSphere API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    database: req.app.locals.mongoStatus,
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/schemes', schemeRoutes);
app.use('/api/assistant', assistantRoutes);

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[SchemeSphere Server Error]', err);
  res.status(500).json({ error: 'Internal server error' });
});

let mongoConnectionPromise;
let schemeCatalogSeeded = false;

export async function connectMongo() {
  if (!process.env.MONGODB_URI) {
    app.locals.mongoReady = false;
    app.locals.mongoStatus = 'not_configured';
    return false;
  }

  try {
    if (mongoose.connection.readyState !== 1) {
      mongoConnectionPromise ||= mongoose.connect(process.env.MONGODB_URI);
      await mongoConnectionPromise;
    }
    if (!schemeCatalogSeeded) {
      await GovernmentScheme.bulkWrite(officialSchemeCatalog.map((scheme) => ({
        updateOne: {
          filter: { schemeId: scheme.schemeId },
          update: { $set: scheme },
          upsert: true,
        },
      })));
      schemeCatalogSeeded = true;
    }
    app.locals.mongoReady = true;
    app.locals.mongoStatus = 'ready';
    console.log(`[SchemeSphere MongoDB] Connected and synchronized ${officialSchemeCatalog.length} official scheme records.`);
    return true;
  } catch (error) {
    app.locals.mongoStatus = 'unavailable';
    mongoConnectionPromise = undefined;
    console.error('[SchemeSphere MongoDB] Connection or scheme-catalog setup failed:', error.message);
    return false;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  app.listen(PORT, () => {
    console.log('=======================================================');
    console.log(`SchemeSphere Backend API Server Running on port ${PORT}`);
    console.log(`Healthcheck: http://localhost:${PORT}/api/health`);
    console.log(`Auth Endpoints: http://localhost:${PORT}/api/auth/*`);
    console.log(`Allowed Client Origins: ${allowedOrigins.join(', ') || '(none configured)'}`);
    console.log('=======================================================');
  });
  void connectMongo();
}

export default app;
