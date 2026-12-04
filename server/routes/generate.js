const express = require('express');
const { addGenerationJob, getGenerationQueue } = require('../queue/jobs');
const { generateText, mapAiErrorToHttp } = require('../services/aiService');
const { parseStructuredGeneration } = require('../utils/aiPayloads');
const { isFatalRedisError } = require('../utils/redis');
const authMiddleware = require('../middleware/auth');
const { logger } = require('../utils/logger');

const router = express.Router();

router.use(authMiddleware);

async function runSyncGeneration({ prompt, system, contentType }) {
  const isStructured = contentType === 'flashcards' || contentType === 'quiz';
  const generation = await generateText({
    prompt: prompt.trim(),
    systemInstruction: system,
    responseFormat: isStructured ? 'json' : 'text',
  });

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

  return {
    content: [{ text: generation.text }],
    provider: generation.provider,
    contentType,
    data,
  };
}

router.post('/', async (req, res) => {
  try {
    const {
      prompt,
      system = 'You are a helpful study assistant.',
      contentType = 'text',
    } = req.body;

    if (typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'Prompt is required.' });
    }

    const queue = getGenerationQueue();

    if (!queue) {
      logger.warn('Synchronous fallback used for generation (Redis unavailable)');
      const payload = await runSyncGeneration({ prompt, system, contentType });
      return res.json(payload);
    }

    const userId = req.user.id;

    try {
      const jobId = await addGenerationJob(
        userId,
        prompt.trim(),
        system,
        contentType,
      );

      return res.status(202).json({
        jobId,
        status: 'queued',
        message: 'Content generation job has been enqueued.',
      });
    } catch (error) {
      if (isFatalRedisError(error) || /queue is unavailable/i.test(error.message)) {
        logger.warn('Queue failed during enqueue; using synchronous fallback', {
          reason: error.message,
        });
        const payload = await runSyncGeneration({ prompt, system, contentType });
        return res.json(payload);
      }

      throw error;
    }
  } catch (error) {
    logger.error('Generation route failed', { reason: error.message, code: error.code });
    const mapped = mapAiErrorToHttp(error, 'Failed to generate study materials. Please try again in a moment.');
    res.status(mapped.status).json({ error: mapped.error });
  }
});

module.exports = router;
