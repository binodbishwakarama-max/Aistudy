const { Worker, UnrecoverableError } = require('bullmq');
const { getConnection, isRedisAvailable, onRedisReady } = require('../utils/redis');
const { QUEUE_NAME } = require('./jobs');
const { generateText, mapAiErrorToHttp } = require('../services/aiService');
const { parseStructuredGeneration } = require('../utils/aiPayloads');
const { logger } = require('../utils/logger');

let worker;

const startWorker = () => {
  const connection = getConnection();
  if (worker || !isRedisAvailable() || !connection) {
    return;
  }

  worker = new Worker(QUEUE_NAME, async (job) => {
    const { prompt, system, contentType, userId } = job.data;
    logger.info(`[Worker] Started job ${job.id} for user ${userId}`);

    await job.updateProgress(10);

    try {
      await job.updateProgress(30);

      const isStructured = contentType === 'flashcards' || contentType === 'quiz';
      const generation = await generateText({
        prompt: prompt.trim(),
        systemInstruction: system,
        responseFormat: isStructured ? 'json' : 'text',
      });

      await job.updateProgress(70);

      const data = parseStructuredGeneration({
        rawText: generation.text,
        contentType,
      });

      if (isStructured && (!Array.isArray(data) || data.length === 0)) {
        const invalidError = new Error(`AI returned invalid ${contentType} output.`);
        invalidError.statusCode = 502;
        invalidError.code = 'AI_INVALID_PAYLOAD';
        throw invalidError;
      }

      await job.updateProgress(100);

      logger.info(`[Worker] Completed job ${job.id} using provider: ${generation.provider}`);

      return {
        content: [{ text: generation.text }],
        provider: generation.provider,
        contentType,
        data,
      };
    } catch (error) {
      logger.error(`[Worker] Job ${job.id} failed`, { error: error.message, code: error.code });
      const mapped = mapAiErrorToHttp(error, 'Failed to generate study materials. Please try again in a moment.');
      const isPermanent = (
        error?.code === 'AI_AUTH_ERROR'
        || error?.code === 'AI_NOT_CONFIGURED'
        || error?.code === 'AI_QUOTA_EXHAUSTED'
        || error?.code === 'AI_PAID_MODEL_BLOCKED'
        || error?.category === 'bad_request'
      );
      if (isPermanent) {
        throw new UnrecoverableError(mapped.error);
      }
      throw new Error(mapped.error);
    }
  }, {
    connection,
    concurrency: 5,
  });

  worker.on('failed', (job, err) => {
    logger.error(`Job [${job?.id}] failed after attempts. Error: ${err.message}`);
  });

  logger.info('BullMQ background worker is running.');
};

const initializeWorker = () => {
  if (!getConnection()) {
    logger.warn('Skipping worker initialization: No Redis connection configured.');
    return;
  }

  onRedisReady(startWorker);
};

module.exports = { initializeWorker };
