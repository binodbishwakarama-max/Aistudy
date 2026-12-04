const assert = require('node:assert/strict');
const {
    classifyAiError,
    createAiService,
    isApprovedFreeModel,
    isPaidOnlyModel,
    mapAiErrorToHttp,
    normalizeEmbeddingVector,
    resolveModelChain,
    sanitizeHistory
} = require('../services/aiService');

const makeTestConfig = (overrides = {}) => ({
    ai: {
        geminiApiKey: 'test-gemini-key',
        groqApiKey: 'test-groq-key',
        geminiModel: 'gemini-3.8-flash',
        geminiChatModel: 'gemini-3.5-flash-lite',
        geminiFallbackModels: ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
        geminiEmbeddingModel: 'gemini-embedding-001',
        geminiEmbeddingDimensions: 768,
        groqModel: 'openai/gpt-oss-120b',
        groqChatModel: 'openai/gpt-oss-120b',
        groqFallbackModels: ['openai/gpt-oss-20b', 'qwen/qwen3.8-27b'],
        allowPaidModels: false,
        timeoutMs: 5000,
        requestBudgetMs: 15000,
        embeddingTimeoutMs: 5000,
        quotaCooldownMs: 60000,
        embeddingConcurrency: 2,
        ...overrides
    }
});

test('sanitizeHistory removes a duplicate trailing user message', () => {
    const history = sanitizeHistory([
        { role: 'assistant', content: 'Hello there' },
        { role: 'user', content: 'Explain mitosis' }
    ], 'Explain mitosis');

    assert.deepEqual(history, [
        { role: 'assistant', content: 'Hello there' }
    ]);
});

test('sanitizeHistory keeps earlier distinct messages and trims content', () => {
    const history = sanitizeHistory([
        { role: 'assistant', content: '  Hi  ' },
        { role: 'user', content: '  First question  ' },
        { role: 'user', content: 'Second question' }
    ], 'Third question');

    assert.deepEqual(history, [
        { role: 'assistant', content: 'Hi' },
        { role: 'user', content: 'First question' },
        { role: 'user', content: 'Second question' }
    ]);
});

test('isApprovedFreeModel and isPaidOnlyModel fail closed for unknown and paid models', () => {
    assert.equal(isApprovedFreeModel('gemini', 'gemini-3.8-flash', 'text'), true);
    assert.equal(isApprovedFreeModel('gemini', 'gemini-4-hydrogen', 'text'), true);
    assert.equal(isApprovedFreeModel('gemini', 'gemini-3.5-flash-lite', 'text'), true);
    assert.equal(isApprovedFreeModel('gemini', 'gemini-embedding-001', 'embedding'), true);
    assert.equal(isApprovedFreeModel('groq', 'openai/gpt-oss-120b', 'text'), true);
    assert.equal(isApprovedFreeModel('groq', 'openai/gpt-oss-20b', 'text'), true);
    assert.equal(isApprovedFreeModel('groq', 'qwen/qwen3.8-27b', 'text'), true);

    assert.equal(isPaidOnlyModel('gemini-4-carbon'), true);
    assert.equal(isPaidOnlyModel('gemini-1.5-pro'), true);
    assert.equal(isPaidOnlyModel('gemini-unknown-exp'), true);
    assert.equal(isPaidOnlyModel('unknown-vendor/paid-model', 'groq', 'text'), true);
    assert.equal(isApprovedFreeModel('gemini', 'gemini-embedding-001', 'text'), false);
    assert.equal(isApprovedFreeModel('gemini', 'text-embedding-004', 'embedding'), false);
});

test('resolveModelChain strips paid and unknown models when allowPaidModels is false', () => {
    const models = resolveModelChain({
        provider: 'gemini',
        capability: 'text',
        primary: 'gemini-4-carbon',
        configuredFallbacks: ['gemini-unknown-experimental', 'gemini-1.5-pro', 'gemini-4-hydrogen'],
        builtInDefaults: ['gemini-3.5-flash-lite'],
        allowPaidModels: false
    });

    assert.deepEqual(models, ['gemini-4-hydrogen', 'gemini-3.5-flash-lite']);

    const emptyUnknownOnly = resolveModelChain({
        provider: 'groq',
        capability: 'text',
        primary: 'groq/unknown-paid',
        configuredFallbacks: ['llama-3.3-70b-versatile'],
        builtInDefaults: [],
        allowPaidModels: false
    });
    assert.deepEqual(emptyUnknownOnly, []);
});

test('quota exhaustion never invokes unapproved models when allowPaidModels is false', async () => {
    const geminiCalls = [];
    const groqCalls = [];

    const service = createAiService({
        config: makeTestConfig({
            geminiModel: 'gemini-unknown-paid',
            geminiFallbackModels: ['gemini-3.8-flash'],
            groqModel: 'groq/unknown-paid',
            groqFallbackModels: ['openai/gpt-oss-120b'],
            allowPaidModels: false
        }),
        geminiClient: {
            getGenerativeModel: ({ model }) => ({
                generateContent: async () => {
                    geminiCalls.push(model);
                    const err = new Error('429 RESOURCE_EXHAUSTED');
                    err.status = 429;
                    throw err;
                },
                embedContent: async () => {
                    throw new Error('should not run');
                }
            })
        },
        groqClient: {
            chat: {
                completions: {
                    create: async ({ model }) => {
                        groqCalls.push(model);
                        const err = new Error('429 quota exceeded');
                        err.status = 429;
                        throw err;
                    }
                }
            }
        }
    });

    await assert.rejects(
        () => service.generateText({ prompt: 'Test', systemInstruction: 'Test' }),
        (err) => err.statusCode === 429 && err.code === 'AI_QUOTA_EXHAUSTED'
    );
    assert.equal(geminiCalls.includes('gemini-unknown-paid'), false);
    assert.equal(groqCalls.includes('groq/unknown-paid'), false);
    assert.equal(geminiCalls.includes('gemini-3.8-flash'), true);
    assert.equal(groqCalls.includes('openai/gpt-oss-120b'), true);

    const blockedEmbeddingService = createAiService({
        config: makeTestConfig({ geminiEmbeddingModel: 'unknown-embedding-009', allowPaidModels: false }),
        geminiClient: {
            getGenerativeModel: () => ({
                embedContent: async () => {
                    throw new Error('should never invoke unapproved embedding model');
                }
            })
        },
        groqClient: null
    });

    await assert.rejects(
        () => blockedEmbeddingService.embedText('Hello'),
        (err) => err.code === 'AI_PAID_MODEL_BLOCKED' && err.statusCode === 503
    );
});

test('normalizeEmbeddingVector truncates and L2-normalizes non-unit vectors', () => {
    const raw = new Array(3072).fill(0);
    raw[0] = 3;
    raw[1] = 4;

    const normalized = normalizeEmbeddingVector(raw, 768);
    assert.equal(normalized.length, 768);
    assert.ok(Math.abs(normalized[0] - 0.6) < 1e-6);
    assert.ok(Math.abs(normalized[1] - 0.8) < 1e-6);

    const magnitude = Math.hypot(...normalized);
    assert.ok(Math.abs(magnitude - 1) < 1e-6);
});

test('normalizeEmbeddingVector rejects undersized or zero vectors', () => {
    assert.throws(() => normalizeEmbeddingVector([1, 2, 3], 768), /smaller than configured 768/);
    assert.throws(() => normalizeEmbeddingVector(new Array(768).fill(0), 768), /zero magnitude/);
    assert.throws(() => normalizeEmbeddingVector([Number.NaN, ...new Array(767).fill(1)], 768), /non-finite/);
});

test('classifyAiError distinguishes auth, payload limit, quota, and unavailable models', () => {
    assert.equal(classifyAiError({ status: 400, message: 'API key not valid. Please pass a valid API key.' }).category, 'auth');
    assert.equal(classifyAiError({ status: 401, message: 'Unauthorized' }).category, 'auth');
    assert.equal(classifyAiError({ status: 413, message: 'Request too large for model' }).category, 'bad_request');
    assert.equal(classifyAiError({ status: 429, message: 'RESOURCE_EXHAUSTED quota exceeded' }).category, 'quota');
    assert.equal(classifyAiError({ status: 404, message: 'models/old-model is not found for API version v1beta' }).category, 'model_unavailable');
});

test('permanent auth error skips Gemini retries and fails over immediately to Groq', async () => {
    const geminiCalls = [];
    const groqCalls = [];

    const service = createAiService({
        config: makeTestConfig(),
        geminiClient: {
            getGenerativeModel: ({ model }) => ({
                generateContent: async () => {
                    geminiCalls.push(model);
                    const err = new Error('API key not valid.');
                    err.status = 400;
                    throw err;
                }
            })
        },
        groqClient: {
            chat: {
                completions: {
                    create: async ({ model }) => {
                        groqCalls.push(model);
                        return { choices: [{ message: { content: 'Groq OK' } }] };
                    }
                }
            }
        }
    });

    const result = await service.generateText({ prompt: 'Explain ATP', systemInstruction: 'Be brief' });
    assert.equal(result.provider, 'Groq');
    assert.equal(result.model, 'openai/gpt-oss-120b');
    assert.deepEqual(geminiCalls, ['gemini-3.8-flash']);
    assert.deepEqual(groqCalls, ['openai/gpt-oss-120b']);
    assert.equal(service.getAIStatus().gemini.available, false);
    assert.equal(service.getAIStatus().gemini.disabledReason, 'auth');
});

test('quota 429 rotates through free Gemini models before failing over to Groq and throws 429 when both exhausted', async () => {
    const geminiCalls = [];
    const groqCalls = [];

    const service = createAiService({
        config: makeTestConfig(),
        geminiClient: {
            getGenerativeModel: ({ model, generationConfig }) => ({
                generateContent: async () => {
                    geminiCalls.push({ model, responseMimeType: generationConfig?.responseMimeType || null });
                    const err = new Error('429 RESOURCE_EXHAUSTED');
                    err.status = 429;
                    throw err;
                }
            })
        },
        groqClient: {
            chat: {
                completions: {
                    create: async ({ model }) => {
                        groqCalls.push(model);
                        const err = new Error('429 rate limit exceeded');
                        err.status = 429;
                        throw err;
                    }
                }
            }
        }
    });

    await assert.rejects(
        () => service.generateText({ prompt: 'Create quiz', systemInstruction: 'JSON', responseFormat: 'json' }),
        (err) => err.statusCode === 429 && err.code === 'AI_QUOTA_EXHAUSTED'
    );

    assert.deepEqual(
        geminiCalls,
        [
            { model: 'gemini-3.8-flash', responseMimeType: 'application/json' },
            { model: 'gemini-4-hydrogen', responseMimeType: 'application/json' },
            { model: 'gemini-3.5-flash-lite', responseMimeType: 'application/json' }
        ]
    );
    assert.deepEqual(groqCalls, ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b']);
});

test('generateChatReply uses geminiChatModel (gemini-3.5-flash-lite) by default and caches 404 models', async () => {
    const chatModelsCalled = [];

    const service = createAiService({
        config: makeTestConfig(),
        geminiClient: {
            getGenerativeModel: ({ model }) => ({
                startChat: () => ({
                    sendMessage: async () => {
                        chatModelsCalled.push(model);
                        if (model === 'gemini-3.5-flash-lite') {
                            const err = new Error('404 not found');
                            err.status = 404;
                            throw err;
                        }
                        return { response: Promise.resolve({ text: () => 'Chat answer' }) };
                    }
                })
            })
        },
        groqClient: null
    });

    const first = await service.generateChatReply({
        message: 'Explain recursion',
        history: [],
        systemInstruction: 'Tutor'
    });
    assert.equal(first.text, 'Chat answer');
    assert.equal(first.model, 'gemini-4-hydrogen');

    const second = await service.generateChatReply({
        message: 'Give an example',
        history: [],
        systemInstruction: 'Tutor'
    });
    assert.equal(second.model, 'gemini-4-hydrogen');
    assert.deepEqual(chatModelsCalled, ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-4-hydrogen']);
});

test('embedText uses gemini-embedding-001 with outputDimensionality=768 and L2-normalizes output', async () => {
    const requests = [];
    const rawValues = new Array(768).fill(2);

    const service = createAiService({
        config: makeTestConfig(),
        geminiClient: {
            getGenerativeModel: ({ model }) => ({
                embedContent: async (req) => {
                    requests.push({ model, req });
                    return { embedding: { values: rawValues } };
                }
            })
        },
        groqClient: null
    });

    const vector = await service.embedText('Gradient descent minimizes loss.');
    assert.equal(requests.length, 1);
    assert.equal(requests[0].model, 'gemini-embedding-001');
    assert.equal(requests[0].req.outputDimensionality, 768);
    assert.equal(vector.length, 768);
    assert.ok(Math.abs(Math.hypot(...vector) - 1) < 1e-6);
});

test('embedBatch stops making requests once Gemini returns quota error', async () => {
    let calls = 0;

    const service = createAiService({
        config: makeTestConfig({ embeddingConcurrency: 1 }),
        geminiClient: {
            getGenerativeModel: () => ({
                embedContent: async () => {
                    calls += 1;
                    const err = new Error('429 RESOURCE_EXHAUSTED');
                    err.status = 429;
                    throw err;
                }
            })
        },
        groqClient: null
    });

    const results = await service.embedBatch(['card 1', 'card 2', 'card 3', 'card 4']);
    assert.equal(calls, 1);
    assert.deepEqual(results, [null, null, null, null]);
});

test('mapAiErrorToHttp returns safe HTTP statuses without leaking raw error text', () => {
    const quota = mapAiErrorToHttp({ statusCode: 429, code: 'AI_QUOTA_EXHAUSTED', message: 'secret header leaked' });
    assert.equal(quota.status, 429);
    assert.equal(quota.error.includes('secret'), false);

    const badPayload = mapAiErrorToHttp({ statusCode: 502, code: 'AI_INVALID_PAYLOAD', message: 'raw stack' });
    assert.equal(badPayload.status, 502);

    const busy = mapAiErrorToHttp({ statusCode: 503, code: 'AI_AUTH_ERROR', message: 'API key sk-123 failed' });
    assert.equal(busy.status, 503);
    assert.equal(busy.error.includes('sk-123'), false);
});
