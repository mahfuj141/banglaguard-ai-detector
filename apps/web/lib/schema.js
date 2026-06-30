export const detectorJsonSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    overall_ai_percent: { type: 'integer', minimum: 0, maximum: 100 },
    overall_human_percent: { type: 'integer', minimum: 0, maximum: 100 },
    verdict: { type: 'string', enum: ['Likely AI', 'Mixed', 'Likely Human', 'Uncertain'] },
    confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
    summary_bn: { type: 'string' },
    summary_en: { type: 'string' },
    signals: {
      type: 'array',
      minItems: 3,
      maxItems: 8,
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          name: { type: 'string' },
          score: { type: 'integer', minimum: 0, maximum: 100 },
          explanation_bn: { type: 'string' }
        },
        required: ['name', 'score', 'explanation_bn']
      }
    },
    segments: {
      type: 'array',
      minItems: 1,
      maxItems: 30,
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          id: { type: 'string' },
          ai_percent: { type: 'integer', minimum: 0, maximum: 100 },
          label: { type: 'string', enum: ['likely_ai', 'mixed', 'likely_human', 'uncertain'] },
          reason_bn: { type: 'string' }
        },
        required: ['id', 'ai_percent', 'label', 'reason_bn']
      }
    },
    revision_advice_bn: {
      type: 'array',
      minItems: 1,
      maxItems: 8,
      items: { type: 'string' }
    },
    integrity_notes_bn: {
      type: 'array',
      minItems: 1,
      maxItems: 8,
      items: { type: 'string' }
    },
    model_name: { type: 'string' }
  },
  required: [
    'overall_ai_percent',
    'overall_human_percent',
    'verdict',
    'confidence',
    'summary_bn',
    'summary_en',
    'signals',
    'segments',
    'revision_advice_bn',
    'integrity_notes_bn',
    'model_name'
  ]
};

export function normalizeDetectorResult(raw, sourceSegments, modelName) {
  const safe = raw && typeof raw === 'object' ? raw : {};
  const ai = clampPercent(safe.overall_ai_percent ?? 0);
  const segMap = new Map((Array.isArray(safe.segments) ? safe.segments : []).map((s) => [s.id, s]));

  return {
    overall_ai_percent: ai,
    overall_human_percent: clampPercent(100 - ai),
    verdict: ['Likely AI', 'Mixed', 'Likely Human', 'Uncertain'].includes(safe.verdict) ? safe.verdict : verdictFromScore(ai),
    confidence: ['high', 'medium', 'low'].includes(safe.confidence) ? safe.confidence : 'low',
    summary_bn: String(safe.summary_bn || 'ফলাফল তৈরি হয়েছে, কিন্তু ব্যাখ্যা অসম্পূর্ণ।'),
    summary_en: String(safe.summary_en || 'Result generated, but explanation is incomplete.'),
    signals: normalizeSignals(safe.signals),
    segments: sourceSegments.map((source) => {
      const found = segMap.get(source.id) || {};
      const score = clampPercent(found.ai_percent ?? ai);
      return {
        id: source.id,
        text: source.text,
        ai_percent: score,
        label: ['likely_ai', 'mixed', 'likely_human', 'uncertain'].includes(found.label) ? found.label : labelFromScore(score),
        reason_bn: String(found.reason_bn || 'এই অংশের জন্য নির্দিষ্ট ব্যাখ্যা পাওয়া যায়নি।')
      };
    }),
    revision_advice_bn: Array.isArray(safe.revision_advice_bn) ? safe.revision_advice_bn.map(String).slice(0, 8) : [],
    integrity_notes_bn: Array.isArray(safe.integrity_notes_bn) ? safe.integrity_notes_bn.map(String).slice(0, 8) : [],
    model_name: String(safe.model_name || modelName || 'gemini')
  };
}

function normalizeSignals(signals) {
  if (!Array.isArray(signals) || !signals.length) {
    return [
      { name: 'model_judgement', score: 0, explanation_bn: 'Gemini structured judgement থেকে পর্যাপ্ত signal পাওয়া যায়নি।' },
      { name: 'language_pattern', score: 0, explanation_bn: 'ভাষার pattern manual review দরকার।' },
      { name: 'uncertainty', score: 100, explanation_bn: 'AI detection নিশ্চিত প্রমাণ নয়।' }
    ];
  }
  return signals.slice(0, 8).map((s) => ({
    name: String(s.name || 'signal'),
    score: clampPercent(s.score ?? 0),
    explanation_bn: String(s.explanation_bn || '')
  }));
}

function clampPercent(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function verdictFromScore(score) {
  if (score >= 75) return 'Likely AI';
  if (score >= 45) return 'Mixed';
  if (score <= 25) return 'Likely Human';
  return 'Uncertain';
}

function labelFromScore(score) {
  if (score >= 70) return 'likely_ai';
  if (score >= 40) return 'mixed';
  if (score <= 25) return 'likely_human';
  return 'uncertain';
}
