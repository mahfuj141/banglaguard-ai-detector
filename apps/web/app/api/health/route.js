import { NextResponse } from 'next/server';
import { getConfiguredProviderSummary } from '../../../lib/detector.js';

export function GET() {
  const providers = getConfiguredProviderSummary();

  return NextResponse.json({
    ok: true,
    app: 'BanglaGuard AI Detector',
    primary: providers[0] || null,
    providers,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    openRouterConfigured: Boolean(process.env.OPENROUTER_API_KEY),
    groqConfigured: Boolean(process.env.GROQ_API_KEY),
    timestamp: new Date().toISOString()
  });
}
