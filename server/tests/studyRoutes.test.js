const request = require('supertest');
const express = require('express');

jest.mock('../middleware/auth', () => (req, _res, next) => {
    req.user = { id: 'user-1234', email: 'test@example.com' };
    next();
});

jest.mock('../middleware/rateLimiter', () => ({
    globalLimiter: (_req, _res, next) => next(),
    aiLimiter: (_req, _res, next) => next()
}));

const mockEmbedText = jest.fn();
const mockGenerateText = jest.fn();
jest.mock('../services/aiService', () => ({
    embedText: (...args) => mockEmbedText(...args),
    embedBatch: async (texts) => Promise.all(texts.map((text) => mockEmbedText(text).catch(() => null))),
    generateText: (...args) => mockGenerateText(...args),
    mapAiErrorToHttp: jest.requireActual('../services/aiService').mapAiErrorToHttp
}));

const mockSupabaseFrom = jest.fn();
jest.mock('../utils/db', () => ({
    from: (...args) => mockSupabaseFrom(...args)
}));

const studyRoutes = require('../routes/study');

const app = express();
app.use(express.json());
app.use('/api/study', studyRoutes);

const sampleQuiz = [
    {
        question: 'What does CAP stand for?',
        options: [
            'Consistency, Availability, Partition tolerance',
            'Cache, API, Persistence',
            'Compute, Auth, Proxy',
            'Concurrency, Atomicity, Paging'
        ],
        correctIndex: 0,
        explanation: 'CAP theorem.'
    }
];

describe('Study quiz persistence and deck loading safety', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('PUT /api/study/deck/:id/quiz inserts new quiz before deleting old rows and avoids embeddings', async () => {
        const callOrder = [];

        mockSupabaseFrom.mockImplementation((table) => {
            if (table === 'decks') {
                return {
                    select: () => ({
                        eq: () => ({
                            single: jest.fn().mockResolvedValue({
                                data: { id: 'deck-1', user_id: 'user-1234', question_count: 1 },
                                error: null
                            })
                        })
                    }),
                    update: (payload) => {
                        callOrder.push(['decks.update', payload]);
                        return {
                            eq: () => ({
                                eq: jest.fn().mockResolvedValue({ error: null })
                            })
                        };
                    }
                };
            }

            if (table === 'quiz_questions') {
                return {
                    select: () => ({
                        eq: jest.fn().mockResolvedValue({
                            data: [{ id: 'old-q-1' }],
                            error: null
                        })
                    }),
                    insert: (rows) => {
                        callOrder.push(['quiz_questions.insert', rows.length]);
                        return {
                            select: jest.fn().mockResolvedValue({
                                data: [{ id: 'new-q-1' }],
                                error: null
                            })
                        };
                    },
                    delete: () => ({
                        eq: () => ({
                            in: jest.fn().mockImplementation((_col, ids) => {
                                callOrder.push(['quiz_questions.delete', ids]);
                                return Promise.resolve({ error: null });
                            })
                        })
                    })
                };
            }

            throw new Error(`Unexpected table: ${table}`);
        });

        const res = await request(app)
            .put('/api/study/deck/deck-1/quiz')
            .send({ quiz: sampleQuiz });

        expect(res.statusCode).toBe(200);
        expect(res.body).toEqual({
            success: true,
            deckId: 'deck-1',
            questionCount: 1,
            message: 'Quiz saved to study set!'
        });
        expect(mockEmbedText).not.toHaveBeenCalled();
        expect(callOrder).toEqual([
            ['quiz_questions.insert', 1],
            ['decks.update', { question_count: 1 }],
            ['quiz_questions.delete', ['old-q-1']]
        ]);
    });

    test('PUT /api/study/deck/:id/quiz preserves existing quiz rows if inserting new rows fails', async () => {
        const deleteSpy = jest.fn();

        mockSupabaseFrom.mockImplementation((table) => {
            if (table === 'decks') {
                return {
                    select: () => ({
                        eq: () => ({
                            single: jest.fn().mockResolvedValue({
                                data: { id: 'deck-1', user_id: 'user-1234', question_count: 2 },
                                error: null
                            })
                        })
                    })
                };
            }

            if (table === 'quiz_questions') {
                return {
                    select: () => ({
                        eq: jest.fn().mockResolvedValue({
                            data: [{ id: 'old-q-1' }, { id: 'old-q-2' }],
                            error: null
                        })
                    }),
                    insert: () => ({
                        select: jest.fn().mockResolvedValue({
                            data: null,
                            error: { message: 'constraint violation on quiz_questions' }
                        })
                    }),
                    delete: deleteSpy
                };
            }

            throw new Error(`Unexpected table: ${table}`);
        });

        const res = await request(app)
            .put('/api/study/deck/deck-1/quiz')
            .send({ quiz: sampleQuiz });

        expect(res.statusCode).toBe(500);
        expect(res.body.error).toBe('Failed to save quiz to study set.');
        expect(res.body.error).not.toContain('constraint');
        expect(deleteSpy).not.toHaveBeenCalled();
    });

    test('PUT /api/study/deck/:id/quiz rolls back newly inserted quiz rows if deleting old rows fails', async () => {
        const deletedIds = [];

        mockSupabaseFrom.mockImplementation((table) => {
            if (table === 'decks') {
                return {
                    select: () => ({
                        eq: () => ({
                            single: jest.fn().mockResolvedValue({
                                data: { id: 'deck-1', user_id: 'user-1234', question_count: 1 },
                                error: null
                            })
                        })
                    }),
                    update: () => ({
                        eq: () => ({
                            eq: jest.fn().mockResolvedValue({ error: null })
                        })
                    })
                };
            }

            if (table === 'quiz_questions') {
                return {
                    select: () => ({
                        eq: jest.fn().mockResolvedValue({
                            data: [{ id: 'old-q-1' }],
                            error: null
                        })
                    }),
                    insert: () => ({
                        select: jest.fn().mockResolvedValue({
                            data: [{ id: 'new-q-1' }],
                            error: null
                        })
                    }),
                    delete: () => ({
                        eq: () => ({
                            in: jest.fn().mockImplementation((_col, ids) => {
                                deletedIds.push(ids);
                                if (ids.includes('old-q-1')) {
                                    return Promise.resolve({ error: { message: 'delete failure' } });
                                }
                                return Promise.resolve({ error: null });
                            })
                        })
                    })
                };
            }

            throw new Error(`Unexpected table: ${table}`);
        });

        const res = await request(app)
            .put('/api/study/deck/deck-1/quiz')
            .send({ quiz: sampleQuiz });

        expect(res.statusCode).toBe(500);
        expect(deletedIds).toEqual([['old-q-1'], ['new-q-1']]);
    });

    test('GET /api/study/deck/:id selects explicit flashcard columns and skips malformed rows', async () => {
        let flashcardSelectArg = '';

        mockSupabaseFrom.mockImplementation((table) => {
            if (table === 'decks') {
                return {
                    select: () => ({
                        eq: () => ({
                            single: jest.fn().mockResolvedValue({
                                data: { id: 'deck-1', user_id: 'user-1234', title: 'Distributed Systems' },
                                error: null
                            })
                        })
                    })
                };
            }

            if (table === 'flashcards') {
                return {
                    select: (cols) => {
                        flashcardSelectArg = cols;
                        return {
                            eq: jest.fn().mockResolvedValue({
                                data: [
                                    { id: 'c1', deck_id: 'deck-1', front: 'Q1', back: 'A1' },
                                    { id: 'c2', deck_id: 'deck-1', front: 'Broken', back: '' }
                                ],
                                error: null
                            })
                        };
                    }
                };
            }

            if (table === 'quiz_questions') {
                return {
                    select: () => ({
                        eq: () => ({
                            order: jest.fn().mockResolvedValue({
                                data: [
                                    {
                                        id: 'q1',
                                        deck_id: 'deck-1',
                                        prompt: 'Valid?',
                                        options: ['A', 'B', 'C', 'D'],
                                        correct_index: 0,
                                        explanation: 'Yes'
                                    },
                                    {
                                        id: 'q2',
                                        deck_id: 'deck-1',
                                        prompt: 'Malformed',
                                        options: ['Only two', 'Options'],
                                        correct_index: 0,
                                        explanation: 'Bad'
                                    }
                                ],
                                error: null
                            })
                        })
                    })
                };
            }

            throw new Error(`Unexpected table: ${table}`);
        });

        const res = await request(app).get('/api/study/deck/deck-1');

        expect(res.statusCode).toBe(200);
        expect(flashcardSelectArg).not.toContain('*');
        expect(flashcardSelectArg).not.toContain('embedding');
        expect(res.body.flashcards).toHaveLength(1);
        expect(res.body.quiz).toHaveLength(1);
    });
});
