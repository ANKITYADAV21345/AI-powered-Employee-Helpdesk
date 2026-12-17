const { GoogleGenerativeAI } = require('@google/generative-ai');
const env = require('../config/env');

let cachedClient = null;

function isConfigured() {
  return Boolean(env.gemini.apiKey && env.gemini.apiKey.length > 10);
}

function getClient() {
  if (!isConfigured()) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenerativeAI(env.gemini.apiKey);
  }
  return cachedClient;
}

async function generateText(prompt, systemInstruction = '', options = {}) {
  const started = Date.now();
  const client = getClient();
  if (!client) {
    return {
      ok: false,
      text: null,
      model: null,
      latencyMs: Date.now() - started,
      error: 'GEMINI_API_KEY is not configured.',
    };
  }

  const candidateModels = Array.from(
    new Set([
      options.model || env.gemini.model,
      'gemini-3.1-flash-lite',
      'gemini-3-flash-preview',
      'gemini-flash-latest',
    ])
  );

  let lastError = 'Gemini API request failed.';
  for (const modelName of candidateModels) {
    try {
      const model = client.getGenerativeModel({
        model: modelName,
        ...(systemInstruction ? { systemInstruction } : {}),
      });

      const result = await model.generateContent({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: options.temperature ?? 0.25,
          maxOutputTokens: options.maxOutputTokens ?? 1200,
        },
      });

      const text = result?.response?.text?.() || '';
      if (text.trim()) {
        return {
          ok: true,
          text: text.trim(),
          model: modelName,
          latencyMs: Date.now() - started,
          error: null,
        };
      }
      lastError = 'Gemini returned an empty response.';
    } catch (err) {
      lastError = err?.message || lastError;
      // Only fall through to next model if model is 404/deprecated/unavailable
      if (!/(404|not found|no longer available|not supported)/i.test(lastError)) {
        break;
      }
    }
  }

  return {
    ok: false,
    text: null,
    model: candidateModels[0],
    latencyMs: Date.now() - started,
    error: lastError,
  };
}

async function generateJson(prompt, systemInstruction = '', options = {}) {
  const started = Date.now();
  const client = getClient();
  if (!client) {
    return {
      ok: false,
      data: null,
      model: null,
      latencyMs: Date.now() - started,
      error: 'GEMINI_API_KEY is not configured.',
    };
  }

  const candidateModels = Array.from(
    new Set([
      options.model || env.gemini.model,
      'gemini-3.1-flash-lite',
      'gemini-3-flash-preview',
      'gemini-flash-latest',
    ])
  );

  let lastError = 'Gemini JSON generation failed.';
  for (const modelName of candidateModels) {
    try {
      const model = client.getGenerativeModel({
        model: modelName,
        ...(systemInstruction ? { systemInstruction } : {}),
      });

      const result = await model.generateContent({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: options.temperature ?? 0.15,
          maxOutputTokens: options.maxOutputTokens ?? 1000,
          responseMimeType: 'application/json',
        },
      });

      const raw = (result?.response?.text?.() || '').trim();
      const cleaned = raw
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();

      const parsed = JSON.parse(cleaned);
      return {
        ok: true,
        data: parsed,
        model: modelName,
        latencyMs: Date.now() - started,
        error: null,
      };
    } catch (err) {
      lastError = err?.message || lastError;
      if (!/(404|not found|no longer available|not supported)/i.test(lastError)) {
        break;
      }
    }
  }

  return {
    ok: false,
    data: null,
    model: candidateModels[0],
    latencyMs: Date.now() - started,
    error: lastError,
  };
}

async function embedText(text) {
  const client = getClient();
  if (!client) {
    return {
      ok: false,
      embedding: null,
      model: null,
      error: 'GEMINI_API_KEY is not configured.',
    };
  }

  const candidateModels = Array.from(
    new Set([env.gemini.embeddingModel, 'text-embedding-004', 'gemini-embedding-001'])
  );

  let lastError = 'Embedding generation failed.';
  for (const modelName of candidateModels) {
    try {
      const model = client.getGenerativeModel({ model: modelName });
      const res = await model.embedContent(text);
      const values = res?.embedding?.values;
      if (Array.isArray(values) && values.length > 0) {
        return {
          ok: true,
          embedding: values,
          model: modelName,
          error: null,
        };
      }
    } catch (err) {
      lastError = err?.message || lastError;
    }
  }

  return {
    ok: false,
    embedding: null,
    model: env.gemini.embeddingModel,
    error: lastError,
  };
}

module.exports = {
  isConfigured,
  generateText,
  generateJson,
  embedText,
};
