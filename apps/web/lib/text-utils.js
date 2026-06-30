const BANGLA_RANGE = /[\u0980-\u09FF]/g;
const WORD_RE = /[\u0980-\u09FFA-Za-z0-9]+/g;

export function sanitizeText(input = '') {
  return String(input)
    .replace(/\u0000/g, '')
    .replace(/\r\n/g, '\n')
    .trim();
}

export function countBanglaChars(text) {
  return (text.match(BANGLA_RANGE) || []).length;
}

export function detectLanguageMix(text) {
  const bangla = countBanglaChars(text);
  const letters = (text.match(/[\u0980-\u09FFA-Za-z]/g) || []).length;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  const banglaPercent = letters ? Math.round((bangla / letters) * 100) : 0;
  const latinPercent = letters ? Math.round((latin / letters) * 100) : 0;
  return { banglaChars: bangla, letterChars: letters, banglaPercent, latinPercent };
}

export function tokenizeWords(text) {
  return text.match(WORD_RE) || [];
}

function splitParagraphIntoSentences(para) {
  const matches = para.match(/[^।!?\?\.]+[।!?\?\.]?|[^।!?\?\.]+$/gu) || [];
  return matches.map((s) => s.trim()).filter(Boolean);
}

function mergeShortSegments(items, minChars = 45) {
  const merged = [];
  let buffer = '';

  for (const item of items) {
    if (!buffer) {
      buffer = item;
      continue;
    }

    if (buffer.length < minChars || item.length < 18) {
      buffer = `${buffer} ${item}`.trim();
    } else {
      merged.push(buffer);
      buffer = item;
    }
  }

  if (buffer) merged.push(buffer);
  return merged;
}

export function splitIntoSegments(text, maxSegments = 24) {
  const clean = sanitizeText(text);
  const paragraphs = clean.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const rough = [];

  for (const para of paragraphs.length ? paragraphs : [clean]) {
    rough.push(...splitParagraphIntoSentences(para));
  }

  const sentenceLevel = mergeShortSegments(rough.length ? rough : [clean]);
  const segments = sentenceLevel.map((s, i) => ({ id: `S${i + 1}`, text: s }));

  if (segments.length <= maxSegments) return segments;

  const merged = [];
  let id = 1;
  const groupSize = Math.ceil(segments.length / maxSegments);
  for (let i = 0; i < segments.length; i += groupSize) {
    merged.push({
      id: `S${id++}`,
      text: segments.slice(i, i + groupSize).map((s) => s.text).join(' ')
    });
  }
  return merged;
}

export function computeStylometricFeatures(text) {
  const clean = sanitizeText(text);
  const words = tokenizeWords(clean);
  const sentences = splitIntoSegments(clean, 80).map((s) => s.text);
  const uniqueWords = new Set(words.map((w) => w.toLowerCase()));
  const lengths = sentences.map((s) => tokenizeWords(s).length).filter(Boolean);
  const avgSentenceWords = lengths.length ? lengths.reduce((a, b) => a + b, 0) / lengths.length : 0;
  const sentenceVariance = lengths.length
    ? lengths.reduce((sum, len) => sum + Math.pow(len - avgSentenceWords, 2), 0) / lengths.length
    : 0;

  const commonAIConnectors = [
    'উল্লেখযোগ্য', 'পরিশেষে', 'সর্বোপরি', 'তাছাড়া', 'অতএব', 'ফলে', 'এছাড়াও',
    'পরবর্তীতে', 'অন্যদিকে', 'গুরুত্বপূর্ণ', 'কার্যকর', 'প্রাসঙ্গিক', 'সমন্বিত',
    'সামগ্রিকভাবে', 'নিঃসন্দেহে', 'প্রেক্ষাপটে', 'উপসংহারে'
  ];
  const connectorHits = commonAIConnectors.filter((w) => clean.includes(w));
  const punctuationCount = (clean.match(/[।,;:!?\-—()]/g) || []).length;
  const repeatedBigrams = countRepeatedBigrams(words);
  const language = detectLanguageMix(clean);

  return {
    charCount: clean.length,
    wordCount: words.length,
    sentenceCount: sentences.length,
    uniqueWordRatio: words.length ? Number((uniqueWords.size / words.length).toFixed(3)) : 0,
    avgSentenceWords: Number(avgSentenceWords.toFixed(2)),
    sentenceVariance: Number(sentenceVariance.toFixed(2)),
    punctuationPer100Words: words.length ? Number(((punctuationCount / words.length) * 100).toFixed(2)) : 0,
    repeatedBigrams,
    connectorHits,
    language
  };
}

function countRepeatedBigrams(words) {
  const seen = new Map();
  for (let i = 0; i < words.length - 1; i++) {
    const key = `${words[i].toLowerCase()} ${words[i + 1].toLowerCase()}`;
    seen.set(key, (seen.get(key) || 0) + 1);
  }
  let repeats = 0;
  for (const count of seen.values()) if (count > 1) repeats += count - 1;
  return repeats;
}

function labelFromScore(score) {
  if (score >= 70) return 'likely_ai';
  if (score >= 40) return 'mixed';
  if (score >= 26) return 'uncertain';
  return 'likely_human';
}

export function heuristicFallbackScore(text, segments) {
  const f = computeStylometricFeatures(text);
  let score = 35;
  if (f.uniqueWordRatio < 0.47 && f.wordCount > 120) score += 14;
  if (f.avgSentenceWords > 22) score += 10;
  if (f.sentenceVariance < 18 && f.sentenceCount > 5) score += 12;
  if (f.connectorHits.length >= 4) score += 12;
  if (f.repeatedBigrams > 4) score += 8;
  if (f.punctuationPer100Words > 18) score += 6;
  score = Math.max(5, Math.min(92, score));

  return {
    overall_ai_percent: Math.round(score),
    overall_human_percent: 100 - Math.round(score),
    verdict: score >= 70 ? 'Likely AI' : score >= 45 ? 'Mixed' : score >= 26 ? 'Uncertain' : 'Likely Human',
    confidence: 'low',
    summary_bn: 'ডেমো fallback চালু আছে, তাই Gemini API ছাড়া heuristic ভিত্তিক সম্ভাব্যতা দেখানো হচ্ছে। এই ফলাফল শুধু UI/ডেমো পরীক্ষার জন্য।',
    summary_en: 'Demo fallback is active. The score is heuristic-only because Gemini API was unavailable.',
    signals: [
      { name: 'sentence_uniformity', score: Math.min(100, Math.round(100 - f.sentenceVariance)), explanation_bn: 'বাক্যের দৈর্ঘ্য কতটা একরকম তা দেখা হয়েছে।' },
      { name: 'connector_pattern', score: Math.min(100, f.connectorHits.length * 15), explanation_bn: `সাধারণ AI-ধাঁচের সংযোগকারী শব্দ: ${f.connectorHits.join(', ') || 'কম'}` },
      { name: 'lexical_diversity', score: Math.round((1 - f.uniqueWordRatio) * 100), explanation_bn: 'শব্দের পুনরাবৃত্তি ও বৈচিত্র্য দেখা হয়েছে।' }
    ],
    segments: segments.map((s, index) => {
      const local = computeStylometricFeatures(s.text);
      const localScore = Math.max(3, Math.min(95, score + (local.connectorHits.length * 8) - ((index % 4) * 3)));
      return {
        id: s.id,
        ai_percent: Math.round(localScore),
        label: labelFromScore(localScore),
        reason_bn: 'Fallback heuristic অনুযায়ী segment-এর ভাষার ধরণ, পুনরাবৃত্তি ও বাক্যগঠন review করা হয়েছে।'
      };
    }),
    revision_advice_bn: ['এই রিপোর্টকে final accusation হিসেবে ব্যবহার করবেন না।', 'যেসব segment লাল/কমলা হয়েছে সেগুলো manually review করুন।'],
    integrity_notes_bn: ['AI detector কখনো ১০০% নিশ্চিত নয়; teacher review দরকার।'],
    model_name: 'heuristic-fallback'
  };
}
