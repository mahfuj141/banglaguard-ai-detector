import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import { normalizeDetectorResult } from './schema.js';
import {
  computeStylometricFeatures,
  splitIntoSegments,
  heuristicFallbackScore
} from './text-utils.js';

const GEMINI_FLASH_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const GEMINI_FLASH_LITE_MODEL = process.env.GEMINI_BACKUP_MODEL || 'gemini-2.5-flash-lite';
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'qwen/qwen3-235b-a22b:free';
const GROQ_MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

const MAX_OUTPUT_TOKENS = Number(process.env.GEMINI_MAX_OUTPUT_TOKENS || process.env.MAX_OUTPUT_TOKENS || 4096);
const MAX_SEGMENTS = Number(process.env.MAX_SEGMENTS || 16);
const CACHE_TTL_MS = Number(process.env.RESULT_CACHE_TTL_MS || 10 * 60 * 1000);
const REQUEST_TIMEOUT_MS = Number(process.env.AI_PROVIDER_TIMEOUT_MS || 45000);

const resultCache = new Map();

class ProviderFailure extends Error {
  constructor({ provider, model, reason, message, statusCode = 502 }) {
    super(message || `${provider} failed`);
    this.name = 'ProviderFailure';
    this.provider = provider;
    this.model = model;
    this.reason = reason;
    this.statusCode = statusCode;
  }
}

class ModelUnavailableError extends Error {
  constructor(message, attempts = []) {
    super(message);
    this.name = 'ModelUnavailableError';
    this.statusCode = 503;
    this.attempts = attempts;
  }
}

function compactError(error) {
  const raw = String(error?.message || error || 'unknown error');
  return raw.length > 240 ? `${raw.slice(0, 240)}...` : raw;
}

function classifyProviderError(error) {
  const msg = String(error?.message || error || '').toLowerCase();
  const status = Number(error?.status || error?.statusCode || 0);

  if (
    status === 429 ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('too many requests') ||
    msg.includes('rate_limit_exceeded')
  ) {
    return 'quota';
  }

  if (status === 401 || status === 403 || msg.includes('api key') || msg.includes('unauthorized') || msg.includes('forbidden')) {
    return 'auth';
  }

  if (status === 404 || msg.includes('model') || msg.includes('not found') || msg.includes('not supported')) {
    return 'model';
  }

  if (msg.includes('malformed json') || msg.includes('json') || msg.includes('empty response')) {
    return 'json';
  }

  if (status >= 500 || msg.includes('timeout') || msg.includes('network') || msg.includes('fetch failed')) {
    return 'temporary';
  }

  return 'unknown';
}

function makeCacheKey(text, chainSignature) {
  return crypto.createHash('sha256').update(`${chainSignature}\n${text}`).digest('hex');
}

function getCached(key) {
  const item = resultCache.get(key);
  if (!item) return null;
  if (Date.now() - item.createdAt > CACHE_TTL_MS) {
    resultCache.delete(key);
    return null;
  }
  return item.value;
}

function setCached(key, value) {
  resultCache.set(key, { createdAt: Date.now(), value });
}

export function buildPrompt({ text, segments, features, modelName }) {
  return `
You are BanglaGuard, a Bangla AI-writing likelihood detector.
Return ONLY valid JSON. No markdown. No extra text.

Goal:
Estimate whether the submitted Bangla text is AI-generated, human-written, mixed, or uncertain.
This is probabilistic screening, not proof.

Important calibration:
- Fully AI-generated Bangla school/composition/report-style text often has polished neutral tone, generic claims, balanced paragraph structure, repeated cause-effect language, low personal detail, and uniform sentence rhythm.
- If most segments show those patterns, overall_ai_percent should usually be high, often 70-90.
- Natural human text often has personal/situational details, uneven phrasing, small imperfections, local context, or distinctive voice.
- Do not label formal Bangla as AI only because it is formal. Look for multiple combined signals.
- Score each segment independently so the UI can color AI-like and human-like sentences separately.
- Do NOT assign a segment score only from the overall score. Each sentence must have its own evidence-based score.
- If the full text is likely AI but one sentence has specific human details or natural uneven phrasing, give that sentence a lower score.
- If one paragraph looks human but another looks AI-polished, use Mixed and color only the suspicious segments.

Output rules:
- JSON must be one single object.
- Use double quotes only.
- No trailing commas.
- No raw newlines inside string values.
- Keep explanations short.
- The segments array MUST contain exactly ${segments.length} items.
- Use exactly these segment ids in order: ${segments.map((s) => s.id).join(', ')}.

Helper features, not final proof:
${JSON.stringify(features)}

Segments:
${segments.map((s) => `${s.id}: ${s.text}`).join('\n')}

Full submitted text:
"""
${text}
"""

Return this exact JSON object shape:
{
  "overall_ai_percent": 0,
  "overall_human_percent": 100,
  "verdict": "Likely Human",
  "confidence": "medium",
  "summary_bn": "বাংলায় সংক্ষিপ্ত ব্যাখ্যা",
  "summary_en": "Short English explanation",
  "signals": [
    {"name":"sentence_uniformity","score":0,"explanation_bn":"সংক্ষিপ্ত বাংলা ব্যাখ্যা"},
    {"name":"generic_wording","score":0,"explanation_bn":"সংক্ষিপ্ত বাংলা ব্যাখ্যা"},
    {"name":"personal_detail_absence","score":0,"explanation_bn":"সংক্ষিপ্ত বাংলা ব্যাখ্যা"}
  ],
  "segments": [
    {"id":"S1","ai_percent":0,"label":"likely_human","reason_bn":"সংক্ষিপ্ত বাংলা কারণ"}
  ],
  "revision_advice_bn": ["লাল/কমলা অংশ human review করুন।"],
  "integrity_notes_bn": ["এই স্কোর চূড়ান্ত প্রমাণ নয়; শিক্ষক বা মানব রিভিউ প্রয়োজন।"],
  "model_name": "${modelName}"
}

Allowed verdict: "Likely AI", "Mixed", "Likely Human", "Uncertain".
Allowed confidence: "high", "medium", "low".
Allowed label: "likely_ai", "mixed", "likely_human", "uncertain".
Threshold: 70-100 likely_ai, 40-69 mixed, 26-39 uncertain, 0-25 likely_human.
All percentages must be integers from 0 to 100. overall_human_percent must equal 100 - overall_ai_percent.
`;
}

function stripJsonFence(value) {
  return String(value || '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
}

function getBalancedJsonCandidate(value) {
  const text = stripJsonFence(value);
  const first = text.indexOf('{');
  if (first === -1) return text;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = first; i < text.length; i += 1) {
    const ch = text[i];

    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (ch === '{') depth += 1;
    if (ch === '}') depth -= 1;
    if (depth === 0) return text.slice(first, i + 1);
  }

  return text.slice(first);
}

function cleanLikelyJson(value) {
  return getBalancedJsonCandidate(value)
    .replace(/^\uFEFF/, '')
    .replace(/,\s*([}\]])/g, '$1')
    .replace(/}\s*\n\s*{/g, '},{')
    .replace(/}\s*,\s*{/g, '},{')
    .trim();
}

function parseJsonStrict(value, provider, model) {
  const direct = stripJsonFence(value);
  try {
    return JSON.parse(direct);
  } catch {
    // try cleaned candidate below
  }

  const cleaned = cleanLikelyJson(value);
  try {
    return JSON.parse(cleaned);
  } catch (error) {
    throw new ProviderFailure({
      provider,
      model,
      reason: 'json',
      statusCode: 502,
      message: `${provider} returned malformed JSON. ${error?.message || ''}`.trim()
    });
  }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function readErrorBody(response) {
  try {
    const text = await response.text();
    return text || `${response.status} ${response.statusText}`;
  } catch {
    return `${response.status} ${response.statusText}`;
  }
}

async function callGemini({ model, prompt, providerLabel = 'Gemini' }) {
  if (!process.env.GEMINI_API_KEY) {
    throw new ProviderFailure({
      provider: providerLabel,
      model,
      reason: 'auth',
      statusCode: 401,
      message: `${providerLabel} skipped: GEMINI_API_KEY is missing.`
    });
  }

  const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  try {
    const response = await client.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0,
        maxOutputTokens: MAX_OUTPUT_TOKENS
      }
    });

    const rawText = response.text;
    if (!rawText || !String(rawText).trim()) {
      throw new Error('empty response');
    }
    return parseJsonStrict(rawText, providerLabel, model);
  } catch (error) {
    if (error instanceof ProviderFailure) throw error;
    const reason = classifyProviderError(error);
    throw new ProviderFailure({
      provider: providerLabel,
      model,
      reason,
      statusCode: reason === 'quota' ? 429 : 502,
      message: `${providerLabel} ${model} failed: ${compactError(error)}`
    });
  }
}

async function callOpenRouter({ model, prompt }) {
  if (!process.env.OPENROUTER_API_KEY) {
    throw new ProviderFailure({
      provider: 'OpenRouter',
      model,
      reason: 'auth',
      statusCode: 401,
      message: 'OpenRouter skipped: OPENROUTER_API_KEY is missing.'
    });
  }

  const response = await fetchWithTimeout('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': process.env.APP_PUBLIC_URL || 'http://localhost:3000',
      'X-Title': 'BanglaGuard AI Detector'
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: 'Return only valid JSON for the BanglaGuard detector. No markdown.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0,
      max_tokens: MAX_OUTPUT_TOKENS
    })
  });

  if (!response.ok) {
    const body = await readErrorBody(response);
    const reason = classifyProviderError({ message: body, status: response.status });
    throw new ProviderFailure({
      provider: 'OpenRouter',
      model,
      reason,
      statusCode: response.status,
      message: `OpenRouter ${model} failed: ${compactError(body)}`
    });
  }

  const data = await response.json();
  const rawText = data?.choices?.[0]?.message?.content || data?.choices?.[0]?.text;
  if (!rawText || !String(rawText).trim()) {
    throw new ProviderFailure({
      provider: 'OpenRouter',
      model,
      reason: 'json',
      statusCode: 502,
      message: `OpenRouter ${model} returned an empty response.`
    });
  }

  return parseJsonStrict(rawText, 'OpenRouter', model);
}

async function callGroq({ model, prompt }) {
  if (!process.env.GROQ_API_KEY) {
    throw new ProviderFailure({
      provider: 'Groq',
      model,
      reason: 'auth',
      statusCode: 401,
      message: 'Groq skipped: GROQ_API_KEY is missing.'
    });
  }

  const response = await fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: 'Return only valid JSON for the BanglaGuard detector. No markdown.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0,
      max_tokens: MAX_OUTPUT_TOKENS,
      response_format: { type: 'json_object' }
    })
  });

  if (!response.ok) {
    const body = await readErrorBody(response);
    const reason = classifyProviderError({ message: body, status: response.status });
    throw new ProviderFailure({
      provider: 'Groq',
      model,
      reason,
      statusCode: response.status,
      message: `Groq ${model} failed: ${compactError(body)}`
    });
  }

  const data = await response.json();
  const rawText = data?.choices?.[0]?.message?.content || data?.choices?.[0]?.text;
  if (!rawText || !String(rawText).trim()) {
    throw new ProviderFailure({
      provider: 'Groq',
      model,
      reason: 'json',
      statusCode: 502,
      message: `Groq ${model} returned an empty response.`
    });
  }

  return parseJsonStrict(rawText, 'Groq', model);
}

function getProviderChain() {
  const chain = [
    {
      provider: 'Gemini',
      model: GEMINI_FLASH_MODEL,
      enabled: Boolean(process.env.GEMINI_API_KEY),
      run: (prompt) => callGemini({ model: GEMINI_FLASH_MODEL, prompt, providerLabel: 'Gemini Flash' })
    }
  ];

  if (GEMINI_FLASH_LITE_MODEL && GEMINI_FLASH_LITE_MODEL !== GEMINI_FLASH_MODEL) {
    chain.push({
      provider: 'Gemini',
      model: GEMINI_FLASH_LITE_MODEL,
      enabled: Boolean(process.env.GEMINI_API_KEY),
      run: (prompt) => callGemini({ model: GEMINI_FLASH_LITE_MODEL, prompt, providerLabel: 'Gemini Flash-Lite' })
    });
  }

  chain.push(
    {
      provider: 'OpenRouter',
      model: OPENROUTER_MODEL,
      enabled: Boolean(process.env.OPENROUTER_API_KEY),
      run: (prompt) => callOpenRouter({ model: OPENROUTER_MODEL, prompt })
    },
    {
      provider: 'Groq',
      model: GROQ_MODEL,
      enabled: Boolean(process.env.GROQ_API_KEY),
      run: (prompt) => callGroq({ model: GROQ_MODEL, prompt })
    }
  );

  return chain;
}

export function getConfiguredProviderSummary() {
  return getProviderChain().map((item, index) => ({
    order: index + 1,
    provider: item.provider,
    model: item.model,
    configured: item.enabled
  }));
}

async function runProviderChain({ prompt }) {
  const chain = getProviderChain();
  const attempts = [];

  for (const item of chain) {
    if (!item.enabled) {
      attempts.push({ provider: item.provider, model: item.model, status: 'skipped', reason: 'missing_api_key' });
      continue;
    }

    try {
      const parsed = await item.run(prompt);
      return { parsed, usedProvider: item.provider, usedModel: item.model, attempts };
    } catch (error) {
      const reason = error?.reason || classifyProviderError(error);
      attempts.push({
        provider: item.provider,
        model: item.model,
        status: 'failed',
        reason,
        message: compactError(error)
      });
      console.warn(`[BanglaGuard] ${item.provider} ${item.model} failed, trying next provider:`, error?.message || error);
    }
  }

  const configuredCount = chain.filter((item) => item.enabled).length;
  const message = configuredCount
    ? 'All configured AI providers failed or hit quota/rate limits. No reliable AI score can be produced right now.'
    : 'No AI provider is configured. Add GEMINI_API_KEY, OPENROUTER_API_KEY, or GROQ_API_KEY.';

  throw new ModelUnavailableError(message, attempts);
}

export async function analyzeBanglaText({ text }) {
  const segments = splitIntoSegments(text, MAX_SEGMENTS);
  const features = computeStylometricFeatures(text);
  const chainSignature = getProviderChain().map((p) => `${p.provider}:${p.model}:${p.enabled}`).join('|');
  const cacheKey = makeCacheKey(text, chainSignature);
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const prompt = buildPrompt({ text, segments, features, modelName: GEMINI_FLASH_MODEL });

  try {
    const { parsed, usedProvider, usedModel, attempts } = await runProviderChain({ prompt });
    parsed.model_name = `${usedProvider}: ${usedModel}`;
    const normalized = normalizeDetectorResult(parsed, segments, parsed.model_name);
    normalized.provider_chain = attempts;
    setCached(cacheKey, normalized);
    return normalized;
  } catch (error) {
    // Production trust rule: never convert provider quota/model errors into fake percentages.
    if (error?.name === 'ModelUnavailableError') {
      throw error;
    }

    // Optional developer-only UI fallback. Keep DEMO_FALLBACK=false for real project/demo.
    if (process.env.DEMO_FALLBACK === 'true') {
      const fallback = heuristicFallbackScore(text, segments);
      fallback.summary_bn = `AI provider failed, তাই emergency heuristic fallback দেখানো হচ্ছে। Error: ${error?.message || 'unknown'}`;
      fallback.model_name = 'heuristic-fallback-after-provider-error';
      const normalized = normalizeDetectorResult(fallback, segments, fallback.model_name);
      setCached(cacheKey, normalized);
      return normalized;
    }

    throw error;
  }
}
