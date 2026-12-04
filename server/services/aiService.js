const { serverConfig } = require('../config');
const { logger } = require('../utils/logger');

const DEFAULT_GEMINI_GENERATION_FALLBACKS = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];
const DEFAULT_GEMINI_CHAT_FALLBACKS = ['gemini-4-hydrogen', 'gemini-3.8-flash'];
const DEFAULT_GROQ_FALLBACKS = ['openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];
const MAX_MODELS_PER_PROVIDER = 3;

// Fail-closed allowlist: only models verified to have a free tier are permitted unless AI_ALLOW_PAID_MODELS=true.
const APPROVED_FREE_MODELS = Object.freeze({
    gemini: Object.freeze({
        text: new Set([
            'gemini-3.8-flash',
            'gemini-4-hydrogen',
            'gemini-3.5-flash-lite',
        ]),
        embedding: new Set([
            'gemini-embedding-001',
        ]),
    }),
    groq: Object.freeze({
        text: new Set([
            'openai/gpt-oss-120b',
            'openai/gpt-oss-20b',
            'qwen/qwen3.8-27b',
        ]),
    }),
});

const normalizeModelName = (modelName) => (
    typeof modelName === 'string'
        ? modelName.trim().replace(/^models\//i, '')
        : ''
);

const isApprovedFreeModel = (provider, modelName, capability = 'text') => {
    const normalized = normalizeModelName(modelName).toLowerCase();
    if (!normalized) return false;
    const allowlist = APPROVED_FREE_MODELS[provider]?.[capability];
    return Boolean(allowlist && allowlist.has(normalized));
};

const isPaidOnlyModel = (modelName, provider = 'gemini', capability = 'text') => (
    !isApprovedFreeModel(provider, modelName, capability)
);

const getErrorStatus = (error) => {
    const raw = error?.status ?? error?.statusCode ?? error?.response?.status ?? null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

const getErrorMessage = (error) => {
    if (!error) return 'Unknown AI provider error.';
    if (typeof error === 'string') return error;
    return error.message || 'Unknown AI provider error.';
};

const classifyAiError = (error) => {
    if (error?.category) {
        return {
            category: error.category,
            status: getErrorStatus(error),
            retryModel: error.category === 'model_unavailable' || error.category === 'quota' || error.category === 'transient',
            failoverProvider: error.category !== 'bad_request',
        };
    }

    const status = getErrorStatus(error);
    const message = getErrorMessage(error).toLowerCase();

    if (
        status === 401
        || status === 403
        || /api[_ ]key[_ ]invalid|invalid api key|api key not valid|unauthorized|permission_denied|incorrect api key|invalid authentication|forbidden/.test(message)
    ) {
        return { category: 'auth', status: status || 401, retryModel: false, failoverProvider: true };
    }

    if (
        status === 413
        || /context[_ ]length|request too large|payload too large|reduce the length|maximum context length/.test(message)
    ) {
        return { category: 'bad_request', status: status || 413, retryModel: false, failoverProvider: true };
    }

    if (
        status === 429
        || /\b429\b|resource_exhausted|quota|rate[_ ]limit|too many requests|requests per day|tokens per minute/.test(message)
    ) {
        return { category: 'quota', status: 429, retryModel: true, failoverProvider: true };
    }

    if (
        status === 404
        || /not found|model_not_found|decommissioned|deprecated|unsupported model|is not supported for/.test(message)
    ) {
        return { category: 'model_unavailable', status: status || 404, retryModel: true, failoverProvider: true };
    }

    if (
        status === 400
        || status === 422
        || /token limit|invalid argument|bad request|paid-only model/.test(message)
    ) {
        return { category: 'bad_request', status: status || 400, retryModel: false, failoverProvider: true };
    }

    return { category: 'transient', status: status || 503, retryModel: true, failoverProvider: true };
};

const createAiError = (message, { code = 'AI_UNAVAILABLE', statusCode = 503, category = 'transient', cause = null } = {}) => {
    const err = new Error(message);
    err.code = code;
    err.statusCode = statusCode;
    err.category = category;
    if (cause) err.cause = cause;
    return err;
};

const mapAiErrorToHttp = (error, fallbackMessage = 'Failed to generate study materials. Please try again in a moment.') => {
    const code = error?.code || '';
    const statusCode = getErrorStatus(error);
    const message = getErrorMessage(error);

    if (statusCode === 429 || code === 'AI_QUOTA_EXHAUSTED') {
        return {
            status: 429,
            error: 'Free-tier AI rate limit reached. Please wait a minute and try again.',
        };
    }

    if (statusCode === 502 || code === 'AI_INVALID_PAYLOAD' || code === 'AI_EMPTY_RESPONSE' || code === 'AI_INVALID_EMBEDDING' || code === 'AI_EMBEDDING_DIMENSION_MISMATCH') {
        return {
            status: 502,
            error: 'The AI returned invalid study data. Please try again.',
        };
    }

    if (
        statusCode === 503
        || statusCode === 504
        || code === 'AI_UNAVAILABLE'
        || code === 'AI_NOT_CONFIGURED'
        || code === 'AI_AUTH_ERROR'
        || code === 'AI_TIMEOUT'
        || code === 'AI_PAID_MODEL_BLOCKED'
        || /high demand|503|timeout|timed out|all ai providers failed|overloaded/i.test(message)
    ) {
        return {
            status: 503,
            error: 'The AI study engine is currently busy. Please wait a moment and try again.',
        };
    }

    return {
        status: 500,
        error: fallbackMessage,
    };
};

const sanitizeHistory = (history, latestUserMessage) => {
    if (!Array.isArray(history)) return [];

    const sanitized = history
        .filter((entry) => (
            entry
            && typeof entry.content === 'string'
            && entry.content.trim()
            && (entry.role === 'user' || entry.role === 'assistant')
        ))
        .slice(-10)
        .map((entry) => ({
            role: entry.role,
            content: entry.content.trim(),
        }));

    const normalizedLatestMessage = typeof latestUserMessage === 'string'
        ? latestUserMessage.trim()
        : '';

    if (normalizedLatestMessage) {
        const lastEntry = sanitized[sanitized.length - 1];
        if (lastEntry?.role === 'user' && lastEntry.content === normalizedLatestMessage) {
            sanitized.pop();
        }
    }

    return sanitized;
};

const normalizeEmbeddingVector = (values, expectedDimensions = 768) => {
    if (!Array.isArray(values) || values.length === 0) {
        throw createAiError('Embedding provider returned an empty vector.', {
            code: 'AI_INVALID_EMBEDDING',
            statusCode: 502,
            category: 'transient',
        });
    }

    if (values.length < expectedDimensions) {
        throw createAiError(
            `Embedding returned ${values.length} dimensions, which is smaller than configured ${expectedDimensions}.`,
            {
                code: 'AI_EMBEDDING_DIMENSION_MISMATCH',
                statusCode: 502,
                category: 'bad_request',
            }
        );
    }

    const truncated = values.length > expectedDimensions
        ? values.slice(0, expectedDimensions)
        : values;

    let sumSquares = 0;
    for (let i = 0; i < truncated.length; i += 1) {
        const value = Number(truncated[i]);
        if (!Number.isFinite(value)) {
            throw createAiError('Embedding vector contains non-finite values.', {
                code: 'AI_INVALID_EMBEDDING',
                statusCode: 502,
                category: 'transient',
            });
        }
        sumSquares += value * value;
    }

    const norm = Math.sqrt(sumSquares);
    if (!Number.isFinite(norm) || norm === 0) {
        throw createAiError('Embedding vector has zero magnitude.', {
            code: 'AI_INVALID_EMBEDDING',
            statusCode: 502,
            category: 'transient',
        });
    }

    return truncated.map((value) => Number(value) / norm);
};

const withTimeout = (promise, ms = 20000, label = 'AI Operation') => {
    let timer;
    const timeoutPromise = new Promise((_, reject) => {
        timer = setTimeout(() => {
            reject(createAiError(`${label} timed out after ${Math.round(ms / 1000)}s`, {
                code: 'AI_TIMEOUT',
                statusCode: 504,
                category: 'transient',
            }));
        }, ms);
        timer.unref?.();
    });

    return Promise.race([promise, timeoutPromise]).finally(() => {
        if (timer) clearTimeout(timer);
    });
};

const resolveModelChain = ({
    provider = 'gemini',
    capability = 'text',
    primary,
    configuredFallbacks = [],
    builtInDefaults = [],
    allowPaidModels = false,
    unavailableModels = new Set(),
    cooldowns = new Map(),
    now = Date.now(),
    maxModels = MAX_MODELS_PER_PROVIDER,
    warnedPaidModels = new Set(),
}) => {
    const candidates = [primary, ...configuredFallbacks, ...builtInDefaults];
    const deduped = [];
    const seen = new Set();

    for (const rawModel of candidates) {
        const model = normalizeModelName(rawModel);
        if (!model || seen.has(model)) continue;
        seen.add(model);

        if (!allowPaidModels && !isApprovedFreeModel(provider, model, capability)) {
            if (!warnedPaidModels.has(`${provider}:${capability}:${model}`)) {
                warnedPaidModels.add(`${provider}:${capability}:${model}`);
                logger.warn(`Blocking unapproved or paid-only ${provider} ${capability} model "${model}" because AI_ALLOW_PAID_MODELS is disabled.`);
            }
            continue;
        }

        if (unavailableModels.has(model)) continue;

        const cooldownUntil = cooldowns.get(model) || 0;
        if (cooldownUntil > now) continue;

        deduped.push(model);
        if (deduped.length >= maxModels) break;
    }

    return deduped;
};

const createDefaultClients = (aiConfig) => {
    let geminiClient = null;
    let groqClient = null;

    if (aiConfig.geminiApiKey) {
        const { GoogleGenerativeAI } = require('@google/generative-ai');
        geminiClient = new GoogleGenerativeAI(aiConfig.geminiApiKey);
    }

    if (aiConfig.groqApiKey) {
        const Groq = require('groq-sdk');
        groqClient = new Groq({ apiKey: aiConfig.groqApiKey });
    }

    return { geminiClient, groqClient };
};

const createAiService = ({ config = serverConfig, geminiClient, groqClient } = {}) => {
    const aiConfig = config.ai;
    const clients = (geminiClient !== undefined || groqClient !== undefined)
        ? { geminiClient: geminiClient ?? null, groqClient: groqClient ?? null }
        : createDefaultClients(aiConfig);

    const providerState = {
        gemini: {
            configured: Boolean(clients.geminiClient),
            available: Boolean(clients.geminiClient),
            lastError: null,
            disabledReason: null,
            cooldownUntil: 0,
        },
        groq: {
            configured: Boolean(clients.groqClient),
            available: Boolean(clients.groqClient),
            lastError: null,
            disabledReason: null,
            cooldownUntil: 0,
        },
    };

    const unavailableModels = {
        gemini: new Set(),
        groq: new Set(),
    };

    const modelCooldowns = {
        gemini: new Map(),
        groq: new Map(),
    };

    const warnedPaidModels = new Set();
    const providerTimers = { gemini: null, groq: null };

    const isProviderReady = (provider) => {
        const state = providerState[provider];
        if (!state.configured || state.disabledReason === 'auth') return false;
        if (state.cooldownUntil > Date.now()) return false;
        return state.available;
    };

    const scheduleProviderRecovery = (provider) => {
        if (providerTimers[provider]) {
            clearTimeout(providerTimers[provider]);
        }

        const cooldownMs = aiConfig.quotaCooldownMs || 60000;
        providerState[provider].available = false;
        providerState[provider].cooldownUntil = Date.now() + cooldownMs;

        logger.warn(`${provider} entered ${Math.round(cooldownMs / 1000)}s cooldown after quota/availability failure.`);

        providerTimers[provider] = setTimeout(() => {
            if (providerState[provider].configured && providerState[provider].disabledReason !== 'auth') {
                providerState[provider].available = true;
                providerState[provider].cooldownUntil = 0;
                logger.info(`Auto-recovery: ${provider} cooldown expired.`);
            }
        }, cooldownMs);
        providerTimers[provider].unref?.();
    };

    const recordModelFailure = (provider, modelName, error) => {
        const classification = classifyAiError(error);
        const message = getErrorMessage(error);

        if (classification.category === 'model_unavailable') {
            unavailableModels[provider].add(normalizeModelName(modelName));
        } else if (classification.category === 'quota') {
            modelCooldowns[provider].set(
                normalizeModelName(modelName),
                Date.now() + (aiConfig.quotaCooldownMs || 60000)
            );
        } else if (classification.category === 'auth') {
            providerState[provider].available = false;
            providerState[provider].disabledReason = 'auth';
            providerState[provider].lastError = message;
        }

        return classification;
    };

    const recordProviderFailure = (provider, error) => {
        const classification = classifyAiError(error);
        const message = getErrorMessage(error);
        providerState[provider].lastError = message;

        if (classification.category === 'auth') {
            providerState[provider].available = false;
            providerState[provider].disabledReason = 'auth';
            logger.error(`${provider} disabled until restart due to authentication failure.`, { reason: message });
        } else if (classification.category === 'quota') {
            scheduleProviderRecovery(provider);
        }

        return classification;
    };

    const markProviderHealthy = (provider) => {
        providerState[provider].available = true;
        providerState[provider].disabledReason = null;
        providerState[provider].cooldownUntil = 0;
        providerState[provider].lastError = null;
    };

    const getAttemptTimeoutMs = (deadline, baseTimeoutMs) => {
        const remaining = deadline - Date.now();
        if (remaining < 1500) {
            return null;
        }
        return Math.min(baseTimeoutMs, remaining);
    };

    const runWithModelChain = async ({ provider, models, deadline, executeModel }) => {
        if (models.length === 0) {
            const hasKey = providerState[provider].configured;
            const hasCooldown = Array.from(modelCooldowns[provider].values()).some((until) => until > Date.now());

            if (!hasKey) {
                throw createAiError(`${provider} is not configured.`, {
                    code: 'AI_NOT_CONFIGURED',
                    statusCode: 503,
                    category: 'auth',
                });
            }
            if (providerState[provider].disabledReason === 'auth') {
                throw createAiError(`${provider} API key authentication failed.`, {
                    code: 'AI_AUTH_ERROR',
                    statusCode: 503,
                    category: 'auth',
                });
            }
            if (hasCooldown) {
                throw createAiError(`${provider} free-tier models are currently cooling down.`, {
                    code: 'AI_QUOTA_EXHAUSTED',
                    statusCode: 429,
                    category: 'quota',
                });
            }
            throw createAiError(`No approved free-tier ${provider} models are available (unapproved models require AI_ALLOW_PAID_MODELS=true).`, {
                code: 'AI_PAID_MODEL_BLOCKED',
                statusCode: 503,
                category: 'bad_request',
            });
        }

        let lastError = null;
        let sawQuota = false;

        for (const modelName of models) {
            const timeoutMs = getAttemptTimeoutMs(deadline, aiConfig.timeoutMs || 20000);
            if (!timeoutMs) {
                throw lastError || createAiError('AI request exceeded its time budget.', {
                    code: 'AI_TIMEOUT',
                    statusCode: 504,
                    category: 'transient',
                });
            }

            try {
                const text = await withTimeout(
                    executeModel(modelName),
                    timeoutMs,
                    `${provider} (${modelName})`
                );

                if (typeof text !== 'string' || !text.trim()) {
                    throw createAiError(`${provider} model ${modelName} returned an empty response.`, {
                        code: 'AI_EMPTY_RESPONSE',
                        statusCode: 502,
                        category: 'transient',
                    });
                }

                markProviderHealthy(provider);
                return { text, model: modelName };
            } catch (err) {
                const classification = recordModelFailure(provider, modelName, err);
                if (classification.category === 'quota') sawQuota = true;
                lastError = err;

                logger.warn(`${provider} model ${modelName} failed (${classification.category})`, {
                    reason: getErrorMessage(err),
                });

                if (!classification.retryModel) {
                    break;
                }
            }
        }

        if (sawQuota && classifyAiError(lastError).category !== 'auth') {
            lastError = createAiError(getErrorMessage(lastError), {
                code: 'AI_QUOTA_EXHAUSTED',
                statusCode: 429,
                category: 'quota',
                cause: lastError,
            });
        }

        throw lastError || createAiError(`All ${provider} models failed.`);
    };

    const getGeminiModels = (kind) => resolveModelChain({
        provider: 'gemini',
        capability: 'text',
        primary: kind === 'chat' ? aiConfig.geminiChatModel : aiConfig.geminiModel,
        configuredFallbacks: aiConfig.geminiFallbackModels,
        builtInDefaults: kind === 'chat' ? DEFAULT_GEMINI_CHAT_FALLBACKS : DEFAULT_GEMINI_GENERATION_FALLBACKS,
        allowPaidModels: aiConfig.allowPaidModels,
        unavailableModels: unavailableModels.gemini,
        cooldowns: modelCooldowns.gemini,
        warnedPaidModels,
    });

    const getGroqModels = (kind) => resolveModelChain({
        provider: 'groq',
        capability: 'text',
        primary: kind === 'chat' ? aiConfig.groqChatModel : aiConfig.groqModel,
        configuredFallbacks: aiConfig.groqFallbackModels,
        builtInDefaults: DEFAULT_GROQ_FALLBACKS,
        allowPaidModels: aiConfig.allowPaidModels,
        unavailableModels: unavailableModels.groq,
        cooldowns: modelCooldowns.groq,
        warnedPaidModels,
    });

    const buildGeminiModel = (modelName, systemInstruction, responseFormat) => {
        const modelOptions = { model: modelName };
        if (systemInstruction) {
            modelOptions.systemInstruction = {
                parts: [{ text: typeof systemInstruction === 'string' ? systemInstruction : String(systemInstruction) }],
            };
        }
        if (responseFormat === 'json') {
            modelOptions.generationConfig = {
                responseMimeType: 'application/json',
                temperature: 0.3,
            };
        }
        return clients.geminiClient.getGenerativeModel(modelOptions);
    };

    const tryGeminiText = async ({ prompt, systemInstruction, responseFormat = 'text', deadline }) => (
        runWithModelChain({
            provider: 'gemini',
            models: getGeminiModels('generation'),
            deadline,
            executeModel: async (modelName) => {
                const model = buildGeminiModel(modelName, systemInstruction, responseFormat);
                const result = await model.generateContent(prompt);
                const response = await result.response;
                return response.text();
            },
        })
    );

    const tryGroqText = async ({ prompt, systemInstruction, deadline }) => (
        runWithModelChain({
            provider: 'groq',
            models: getGroqModels('generation'),
            deadline,
            executeModel: async (modelName) => {
                const completion = await clients.groqClient.chat.completions.create({
                    messages: [
                        ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
                        { role: 'user', content: prompt },
                    ],
                    model: modelName,
                    temperature: 0.4,
                    max_tokens: 2500,
                });
                return completion.choices[0]?.message?.content || '';
            },
        })
    );

    const tryGeminiChat = async ({ message, history, systemInstruction, deadline }) => {
        const sanitizedHistory = sanitizeHistory(history, message);
        return runWithModelChain({
            provider: 'gemini',
            models: getGeminiModels('chat'),
            deadline,
            executeModel: async (modelName) => {
                const model = buildGeminiModel(modelName, systemInstruction, 'text');
                const chat = model.startChat({
                    history: sanitizedHistory.map((entry) => ({
                        role: entry.role === 'user' ? 'user' : 'model',
                        parts: [{ text: entry.content }],
                    })),
                });
                const result = await chat.sendMessage(message);
                const response = await result.response;
                return response.text();
            },
        });
    };

    const tryGroqChat = async ({ message, history, systemInstruction, deadline }) => {
        const sanitizedHistory = sanitizeHistory(history, message);
        return runWithModelChain({
            provider: 'groq',
            models: getGroqModels('chat'),
            deadline,
            executeModel: async (modelName) => {
                const completion = await clients.groqClient.chat.completions.create({
                    messages: [
                        ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
                        ...sanitizedHistory.map((entry) => ({
                            role: entry.role,
                            content: entry.content,
                        })),
                        { role: 'user', content: message },
                    ],
                    model: modelName,
                    temperature: 0.4,
                    max_tokens: 1536,
                });
                return completion.choices[0]?.message?.content || '';
            },
        });
    };

    const buildProviderFailure = (failures) => {
        if (failures.length === 0) {
            return createAiError('No AI providers are configured or currently available.', {
                code: 'AI_NOT_CONFIGURED',
                statusCode: 503,
                category: 'auth',
            });
        }

        const hasQuota = failures.some((entry) => entry.category === 'quota');
        const allQuotaOrSkipped = failures.every((entry) => entry.category === 'quota' || entry.category === 'skipped');
        const summary = failures.map((entry) => `${entry.provider}: ${entry.message}`).join(' | ');

        if (hasQuota && allQuotaOrSkipped) {
            return createAiError(`AI free-tier quota exhausted. ${summary}`, {
                code: 'AI_QUOTA_EXHAUSTED',
                statusCode: 429,
                category: 'quota',
            });
        }

        return createAiError(`All AI providers failed. ${summary}`, {
            code: 'AI_UNAVAILABLE',
            statusCode: 503,
            category: 'transient',
        });
    };

    const executeAcrossProviders = async ({ operationName, runGemini, runGroq }) => {
        const deadline = Date.now() + (aiConfig.requestBudgetMs || 35000);
        const failures = [];

        if (clients.geminiClient) {
            if (isProviderReady('gemini')) {
                try {
                    const result = await runGemini(deadline);
                    return { text: result.text, provider: 'Gemini', model: result.model };
                } catch (error) {
                    const classification = recordProviderFailure('gemini', error);
                    failures.push({
                        provider: 'Gemini',
                        category: classification.category,
                        message: getErrorMessage(error),
                    });
                    logger.warn(`Gemini ${operationName} failed, checking backup provider...`, {
                        category: classification.category,
                        reason: getErrorMessage(error),
                    });
                }
            } else {
                const category = providerState.gemini.disabledReason === 'auth' ? 'auth' : 'quota';
                failures.push({
                    provider: 'Gemini',
                    category,
                    message: providerState.gemini.lastError || 'Gemini temporarily in cooldown.',
                });
            }
        }

        if (clients.groqClient) {
            if (isProviderReady('groq')) {
                try {
                    const result = await runGroq(deadline);
                    return { text: result.text, provider: 'Groq', model: result.model };
                } catch (error) {
                    const classification = recordProviderFailure('groq', error);
                    failures.push({
                        provider: 'Groq',
                        category: classification.category,
                        message: getErrorMessage(error),
                    });
                }
            } else {
                const category = providerState.groq.disabledReason === 'auth' ? 'auth' : 'quota';
                failures.push({
                    provider: 'Groq',
                    category,
                    message: providerState.groq.lastError || 'Groq temporarily in cooldown.',
                });
            }
        }

        throw buildProviderFailure(failures);
    };

    const generateText = async ({ prompt, systemInstruction, responseFormat = 'text' }) => (
        executeAcrossProviders({
            operationName: 'generation',
            runGemini: (deadline) => tryGeminiText({ prompt, systemInstruction, responseFormat, deadline }),
            runGroq: (deadline) => tryGroqText({ prompt, systemInstruction, deadline }),
        })
    );

    const generateChatReply = async ({ message, history, systemInstruction }) => (
        executeAcrossProviders({
            operationName: 'chat',
            runGemini: (deadline) => tryGeminiChat({ message, history, systemInstruction, deadline }),
            runGroq: (deadline) => tryGroqChat({ message, history, systemInstruction, deadline }),
        })
    );

    const embedText = async (text) => {
        if (!clients.geminiClient) {
            throw createAiError('Gemini client not configured. Cannot generate embeddings.', {
                code: 'AI_NOT_CONFIGURED',
                statusCode: 503,
                category: 'auth',
            });
        }

        if (providerState.gemini.disabledReason === 'auth') {
            throw createAiError('Gemini authentication is invalid. Cannot generate embeddings.', {
                code: 'AI_AUTH_ERROR',
                statusCode: 503,
                category: 'auth',
            });
        }

        const embeddingModel = normalizeModelName(aiConfig.geminiEmbeddingModel || 'gemini-embedding-001');
        if (!aiConfig.allowPaidModels && !isApprovedFreeModel('gemini', embeddingModel, 'embedding')) {
            throw createAiError(`Unapproved or paid-only embedding model "${embeddingModel}" is blocked.`, {
                code: 'AI_PAID_MODEL_BLOCKED',
                statusCode: 503,
                category: 'bad_request',
            });
        }

        const cooldownUntil = modelCooldowns.gemini.get(embeddingModel) || 0;
        if (cooldownUntil > Date.now()) {
            throw createAiError('Gemini embedding quota is cooling down.', {
                code: 'AI_QUOTA_EXHAUSTED',
                statusCode: 429,
                category: 'quota',
            });
        }

        const expectedDims = aiConfig.geminiEmbeddingDimensions || 768;

        try {
            const model = clients.geminiClient.getGenerativeModel({ model: embeddingModel });
            const result = await withTimeout(
                model.embedContent({
                    content: { role: 'user', parts: [{ text }] },
                    outputDimensionality: expectedDims,
                }),
                aiConfig.embeddingTimeoutMs || 10000,
                `Gemini embedding (${embeddingModel})`
            );

            return normalizeEmbeddingVector(result?.embedding?.values, expectedDims);
        } catch (error) {
            const classification = recordModelFailure('gemini', embeddingModel, error);
            logger.error('Failed to generate embedding', {
                model: embeddingModel,
                category: classification.category,
                reason: getErrorMessage(error),
            });

            if (classification.category === 'quota') {
                throw createAiError('Gemini embedding free-tier quota reached.', {
                    code: 'AI_QUOTA_EXHAUSTED',
                    statusCode: 429,
                    category: 'quota',
                    cause: error,
                });
            }
            if (classification.category === 'auth') {
                throw createAiError('Gemini authentication failed for embeddings.', {
                    code: 'AI_AUTH_ERROR',
                    statusCode: 503,
                    category: 'auth',
                    cause: error,
                });
            }
            throw error;
        }
    };

    const embedBatch = async (texts, { concurrency = aiConfig.embeddingConcurrency || 2 } = {}) => {
        if (!Array.isArray(texts) || texts.length === 0) return [];

        const results = new Array(texts.length).fill(null);
        const safeConcurrency = Math.max(1, Math.min(Number(concurrency) || 2, 5));
        let nextIndex = 0;
        let stopBatch = false;

        const worker = async () => {
            while (!stopBatch) {
                const currentIndex = nextIndex;
                nextIndex += 1;
                if (currentIndex >= texts.length) break;

                const content = typeof texts[currentIndex] === 'string' ? texts[currentIndex].trim() : '';
                if (!content) continue;

                try {
                    results[currentIndex] = await embedText(content);
                } catch (err) {
                    const { category } = classifyAiError(err);
                    logger.warn('Failed to generate embedding in batch', {
                        index: currentIndex,
                        category,
                        reason: getErrorMessage(err),
                    });
                    if (category === 'auth' || category === 'quota') {
                        stopBatch = true;
                        break;
                    }
                }
            }
        };

        await Promise.all(Array.from({ length: Math.min(safeConcurrency, texts.length) }, () => worker()));
        return results;
    };

    const probePrimaryProvider = async () => {
        if (!clients.geminiClient) {
            logger.warn('Gemini is not configured. Groq will be used when available.');
            return;
        }

        if (process.env.AI_SKIP_STARTUP_PROBE === 'true') {
            return;
        }

        try {
            const deadline = Date.now() + (aiConfig.timeoutMs || 20000);
            const result = await tryGeminiChat({
                message: 'Reply with OK.',
                history: [],
                systemInstruction: 'You are a health check.',
                deadline,
            });
            logger.info(`Gemini probe succeeded (${result.model}).`);
        } catch (error) {
            const classification = recordProviderFailure('gemini', error);
            logger.warn('Gemini probe failed. Requests will fall back to Groq when possible.', {
                category: classification.category,
                reason: getErrorMessage(error),
            });
        }
    };

    const getAIStatus = () => ({
        gemini: {
            configured: providerState.gemini.configured,
            available: isProviderReady('gemini'),
            lastError: providerState.gemini.lastError,
            disabledReason: providerState.gemini.disabledReason,
            allowPaidModels: Boolean(aiConfig.allowPaidModels),
            models: {
                generation: getGeminiModels('generation')[0] || null,
                chat: getGeminiModels('chat')[0] || null,
                embedding: (aiConfig.allowPaidModels || isApprovedFreeModel('gemini', aiConfig.geminiEmbeddingModel, 'embedding'))
                    ? normalizeModelName(aiConfig.geminiEmbeddingModel)
                    : null,
                embeddingDimensions: aiConfig.geminiEmbeddingDimensions,
            },
        },
        groq: {
            configured: providerState.groq.configured,
            available: isProviderReady('groq'),
            lastError: providerState.groq.lastError,
            disabledReason: providerState.groq.disabledReason,
            allowPaidModels: Boolean(aiConfig.allowPaidModels),
            models: {
                generation: getGroqModels('generation')[0] || null,
                chat: getGroqModels('chat')[0] || null,
            },
        },
    });

    return {
        generateChatReply,
        generateText,
        getAIStatus,
        probePrimaryProvider,
        sanitizeHistory,
        embedText,
        embedBatch,
    };
};

const defaultService = createAiService({ config: serverConfig });

module.exports = {
    ...defaultService,
    APPROVED_FREE_MODELS,
    createAiService,
    classifyAiError,
    isApprovedFreeModel,
    isPaidOnlyModel,
    mapAiErrorToHttp,
    normalizeEmbeddingVector,
    resolveModelChain,
    sanitizeHistory,
};
