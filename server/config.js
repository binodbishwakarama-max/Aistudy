require('dotenv').config();

const requiredEnv = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'];

const missingRequiredEnv = requiredEnv.filter((name) => !process.env[name]);

if (missingRequiredEnv.length > 0) {
    if (process.env.NODE_ENV === 'test') {
        process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://mock.supabase.co';
        process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'mock-service-role-key';
    } else {
        throw new Error(
            `Missing required environment variables: ${missingRequiredEnv.join(', ')}`
        );
    }
}

const { buildAllowedOrigins } = require('./utils/cors');

const parsePort = (value, fallback) => {
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const parseBoundedInt = (value, fallback, min, max) => {
    const parsed = Number.parseInt(value, 10);
    if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
        return fallback;
    }
    return parsed;
};

const parseModelList = (value, fallback) => {
    if (typeof value !== 'string' || !value.trim()) {
        return [...fallback];
    }
    const items = value
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean);
    return items.length > 0 ? items : [...fallback];
};

const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
const DEFAULT_GEMINI_CHAT_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_GEMINI_FALLBACK_MODELS = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];
const DEFAULT_GEMINI_EMBEDDING_MODEL = 'gemini-embedding-001';
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';
const DEFAULT_GROQ_FALLBACK_MODELS = ['openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];

const geminiModel = (process.env.GEMINI_MODEL || '').trim() || DEFAULT_GEMINI_MODEL;
const groqModel = (process.env.GROQ_MODEL || '').trim() || DEFAULT_GROQ_MODEL;

const serverConfig = {
    port: parsePort(process.env.PORT, 3000),
    cors: {
        allowedOrigins: buildAllowedOrigins()
    },
    supabase: {
        url: process.env.SUPABASE_URL,
        serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY
    },
    ai: {
        geminiApiKey: process.env.GEMINI_API_KEY || '',
        groqApiKey: process.env.GROQ_API_KEY || '',
        geminiModel,
        geminiChatModel: (process.env.GEMINI_CHAT_MODEL || '').trim() || DEFAULT_GEMINI_CHAT_MODEL,
        geminiFallbackModels: parseModelList(process.env.GEMINI_FALLBACK_MODELS, DEFAULT_GEMINI_FALLBACK_MODELS),
        geminiEmbeddingModel: (process.env.GEMINI_EMBEDDING_MODEL || '').trim() || DEFAULT_GEMINI_EMBEDDING_MODEL,
        geminiEmbeddingDimensions: parseBoundedInt(process.env.GEMINI_EMBEDDING_DIMENSIONS, 768, 128, 3072),
        groqModel,
        groqChatModel: (process.env.GROQ_CHAT_MODEL || '').trim() || groqModel,
        groqFallbackModels: parseModelList(process.env.GROQ_FALLBACK_MODELS, DEFAULT_GROQ_FALLBACK_MODELS),
        allowPaidModels: process.env.AI_ALLOW_PAID_MODELS === 'true',
        timeoutMs: parseBoundedInt(process.env.AI_TIMEOUT_MS, 20000, 3000, 60000),
        requestBudgetMs: parseBoundedInt(process.env.AI_REQUEST_BUDGET_MS, 35000, 5000, 90000),
        embeddingTimeoutMs: parseBoundedInt(process.env.AI_EMBEDDING_TIMEOUT_MS, 10000, 2000, 30000),
        quotaCooldownMs: parseBoundedInt(process.env.AI_QUOTA_COOLDOWN_MS, 60000, 5000, 600000),
        embeddingConcurrency: parseBoundedInt(process.env.AI_EMBEDDING_CONCURRENCY, 2, 1, 5)
    }
};

module.exports = { serverConfig };
