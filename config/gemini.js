const { GoogleGenerativeAI } = require('@google/generative-ai');

const isConfigured = () => Boolean(process.env.GEMINI_API_KEY);

const getRecipeModel = () => {
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
  // "gemini-flash-latest" is Google's rolling alias for the current stable
  // Flash model, so this keeps working when versioned models are retired.
  // Note: this project's free-tier key has zero quota for Pro models —
  // only Flash models are usable.
  return genAI.getGenerativeModel(
    {
      model: process.env.GEMINI_MODEL || 'gemini-flash-latest',
      generationConfig: {
        responseMimeType: 'application/json',
        // Low temperature: the feasibility verdict must be consistent and
        // rule-driven, not creative.
        temperature: 0.2,
      },
    },
    // Hard per-request timeout so a stuck Gemini call can never hang the
    // Express request — the client gets a clean retry message instead.
    { timeout: 45000 }
  );
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Calls Gemini with automatic retry on transient errors (503 capacity
 * spikes, 429 rate limits). Non-transient errors are thrown immediately.
 */
const generateWithRetry = async (model, prompt, { retries = 2, baseDelayMs = 1500 } = {}) => {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await model.generateContent(prompt);
    } catch (error) {
      lastError = error;
      const transient = /\b(503|429|UNAVAILABLE|overloaded|high demand|timeout|aborted)\b/i.test(error.message || '');
      if (!transient || attempt === retries) throw error;
      await sleep(baseDelayMs * (attempt + 1));
    }
  }
  throw lastError;
};

module.exports = { isConfigured, getRecipeModel, generateWithRetry };
