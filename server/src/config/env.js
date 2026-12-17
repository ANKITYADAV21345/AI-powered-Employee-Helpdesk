const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'acepeople_ai',
    ssl: process.env.DB_SSL === 'true',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-acepeople-secret-change-in-production',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  gemini: {
    apiKey: (process.env.GEMINI_API_KEY || '').trim(),
    model: process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
    embeddingModel: process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001',
  },
  rag: {
    minSimilarity: Number(process.env.RAG_MIN_SIMILARITY || 0.30),
    topK: Number(process.env.RAG_TOP_K || 5),
  },
  workflows: {
    autoApproveLeaveMaxDays: Number(process.env.AUTO_APPROVE_LEAVE_MAX_DAYS || 3),
    autoApproveReimbursementMaxUsd: Number(process.env.AUTO_APPROVE_REIMBURSEMENT_MAX_USD || 250),
  },
};

module.exports = env;
