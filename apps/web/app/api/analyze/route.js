import { NextResponse } from 'next/server';
import { analyzeBanglaText } from '../../../lib/detector.js';
import { sanitizeText, detectLanguageMix } from '../../../lib/text-utils.js';

export const runtime = 'nodejs';

const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS = Number(process.env.LOCAL_MAX_REQUESTS_PER_MINUTE || 20);
const buckets = new Map();

function getIp(req) {
  const fwd = req.headers.get('x-forwarded-for');
  return fwd ? fwd.split(',')[0].trim() : 'local';
}

function isRateLimited(ip) {
  const now = Date.now();
  const current = buckets.get(ip) || { count: 0, resetAt: now + WINDOW_MS };
  if (now > current.resetAt) {
    buckets.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  current.count += 1;
  buckets.set(ip, current);
  return current.count > MAX_REQUESTS;
}

function statusFromError(error) {
  if (error?.statusCode) return error.statusCode;
  const msg = String(error?.message || '');
  if (msg.includes('quota') || msg.includes('rate limit') || msg.includes('RESOURCE_EXHAUSTED')) return 429;
  if (msg.includes('malformed JSON') || msg.includes('empty response')) return 502;
  return 500;
}

export async function POST(req) {
  try {
    const ip = getIp(req);
    if (isRateLimited(ip)) {
      return NextResponse.json({ error: 'Too many local requests. Try again after one minute.' }, { status: 429 });
    }

    const body = await req.json();
    const text = sanitizeText(body?.text || '');
    const maxChars = Number(process.env.MAX_TEXT_CHARS || 12000);

    if (text.length < 80) {
      return NextResponse.json({ error: 'Please submit at least 80 characters of Bangla text for a meaningful result.' }, { status: 400 });
    }
    if (text.length > maxChars) {
      return NextResponse.json({ error: `Text is too long. Maximum allowed characters: ${maxChars}.` }, { status: 400 });
    }

    const language = detectLanguageMix(text);
    if (language.banglaPercent < 35) {
      return NextResponse.json({
        error: 'This detector is tuned for Bangla. Please submit mostly Bangla text.',
        language
      }, { status: 400 });
    }

    const result = await analyzeBanglaText({ text });
    return NextResponse.json({
      ok: true,
      created_at: new Date().toISOString(),
      language,
      result
    });
  } catch (error) {
    console.error('/api/analyze error', error);
    const status = statusFromError(error);
    return NextResponse.json({
      ok: false,
      error: error?.message || 'Analysis failed.',
      error_type: error?.name || 'Error',
      attempts: Array.isArray(error?.attempts) ? error.attempts : undefined
    }, { status });
  }
}
