// Calls Google Gemini (Vertex AI or Gemini API, see credentials.js). Tries the main model, then each
// fallback model, each with its own timeout. Returns the text plus which model answered.
const { aiSetup } = require('./credentials');

let client;
let clientFor;
const clientOf = (setup) => {
  if (client && clientFor === setup) return client;
  // Loaded on first use, so the API (and the tests) start without it.
  const { GoogleGenAI } = require('@google/genai');
  client = new GoogleGenAI(setup.clientOptions);
  clientFor = setup;
  return client;
};

// Short, safe reason for logs / the saved run (no keys, no prompt text).
const reasonOf = (e) => {
  if (!e) return 'unknown error';
  if (e.name === 'AbortError' || e.timedOut) return 'timed out';
  const status = e.status || e.code;
  return String((status ? status + ' ' : '') + (e.message || e)).slice(0, 300);
};

/**
 * generate({ system, prompt, json, temperature, maxOutputTokens, timeoutMs }) →
 *   { text, model, usage: { input, output }, tried: [{ model, error }] }
 * Throws (with .tried) when every model failed or AI is not set up.
 * `deps.setup` / `deps.client` let tests run without Google.
 */
const generate = async ({ system, prompt, json = false, temperature, maxOutputTokens, timeoutMs = 90000 }, deps = {}) => {
  const setup = deps.setup || aiSetup();
  if (!setup) throw Object.assign(new Error('AI is not configured'), { notConfigured: true, tried: [] });
  const ai = deps.client || clientOf(setup);
  const tried = [];
  for (const model of setup.models) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), timeoutMs);
    try {
      const res = await ai.models.generateContent({
        model,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          ...(system ? { systemInstruction: system } : {}),
          ...(json ? { responseMimeType: 'application/json' } : {}),
          ...(temperature != null ? { temperature } : {}),
          ...(maxOutputTokens ? { maxOutputTokens } : {}),
          abortSignal: abort.signal,
        },
      });
      const text = String(res.text || '').trim();
      if (!text) throw new Error('empty answer' + (res.candidates && res.candidates[0] ? ' (' + res.candidates[0].finishReason + ')' : ''));
      const u = res.usageMetadata || {};
      return { text, model, usage: { input: u.promptTokenCount || 0, output: u.candidatesTokenCount || 0 }, tried };
    } catch (e) {
      tried.push({ model, error: abort.signal.aborted ? 'timed out' : reasonOf(e) });
    } finally {
      clearTimeout(timer);
    }
  }
  throw Object.assign(new Error('All AI models failed: ' + tried.map((t) => `${t.model}: ${t.error}`).join('; ')), { tried });
};

module.exports = { generate };
