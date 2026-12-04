const request = require('supertest');
const express = require('express');

jest.mock('../middleware/auth', () => (req, _res, next) => {
    req.user = { id: 'user-1234', email: 'test@example.com' };
    next();
});

const mockGetGenerationQueue = jest.fn(() => null);
const mockAddGenerationJob = jest.fn();
jest.mock('../queue/jobs', () => ({
    getGenerationQueue: (...args) => mockGetGenerationQueue(...args),
    addGenerationJob: (...args) => mockAddGenerationJob(...args)
}));

const mockGenerateText = jest.fn();
jest.mock('../services/aiService', () => ({
    generateText: (...args) => mockGenerateText(...args),
    mapAiErrorToHttp: jest.requireActual('../services/aiService').mapAiErrorToHttp
}));

const generateRoutes = require('../routes/generate');

const app = express();
app.use(express.json());
app.use('/api/generate', generateRoutes);

describe('POST /api/generate', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockGetGenerationQueue.mockReturnValue(null);
    });

    test('passes responseFormat json for structured flashcards and returns validated payload', async () => {
        mockGenerateText.mockResolvedValue({
            text: JSON.stringify([{ question: 'What is HTTP?', answer: 'Stateless protocol', explanation: 'Web transport.' }]),
            provider: 'Gemini'
        });

        const res = await request(app)
            .post('/api/generate')
            .send({ prompt: 'Explain HTTP', contentType: 'flashcards' });

        expect(res.statusCode).toBe(200);
        expect(mockGenerateText).toHaveBeenCalledWith(expect.objectContaining({
            responseFormat: 'json'
        }));
        expect(Array.isArray(res.body.data)).toBe(true);
        expect(res.body.data).toHaveLength(1);
    });

    test('returns 502 instead of 200 null when structured flashcard output fails validation', async () => {
        mockGenerateText.mockResolvedValue({
            text: 'Here are some unformatted notes without JSON.',
            provider: 'Groq'
        });

        const res = await request(app)
            .post('/api/generate')
            .send({ prompt: 'Explain HTTP', contentType: 'flashcards' });

        expect(res.statusCode).toBe(502);
        expect(res.body.error).toBe('The AI returned invalid study data. Please try again.');
    });

    test('returns 429 when all free-tier AI quotas are exhausted without leaking internal details', async () => {
        const quotaErr = new Error('AI free-tier quota exhausted. Gemini: secret project xyz | Groq: tpm limit');
        quotaErr.statusCode = 429;
        quotaErr.code = 'AI_QUOTA_EXHAUSTED';
        mockGenerateText.mockRejectedValue(quotaErr);

        const res = await request(app)
            .post('/api/generate')
            .send({ prompt: 'Explain HTTP', contentType: 'quiz' });

        expect(res.statusCode).toBe(429);
        expect(res.body.error).not.toContain('secret project xyz');
    });
});
