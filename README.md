# BanglaGuard AI Detector

BanglaGuard is a web system + phone app for estimating whether submitted Bangla text is AI-generated, human-written, or mixed. It is designed as a Turnitin-style screening prototype: it gives an overall AI-likelihood percentage, highlights suspicious segments in different colors, and explains the signals behind the result.

> Important: AI text detection is probabilistic. This system must be used as a screening and review assistant, not as final proof against a student or writer.

## What is included

```txt
bangla-ai-detector/
├── apps/
│   ├── web/              # Next.js web app + server API
│   │   ├── app/          # UI pages and API routes
│   │   ├── components/   # Detector UI
│   │   ├── lib/          # Gemini detector, schema, Bangla text utilities
│   │   └── public/       # PWA manifest/icon
│   └── mobile/           # Expo React Native phone app
│       ├── App.js
│       └── src/
├── .env.example
├── .gitignore
├── package.json
├── PROJECT_PLAN.md
└── README.md
```

## Chosen stack

### Web/server

- **Next.js**: single deployable web system and backend API.
- **Vercel**: recommended hosting for the web app and API routes.
- **Gemini API**: primary model for Bangla AI-text likelihood analysis.
- **Structured JSON output**: Gemini returns fixed JSON so the UI can render score, signals, and segment highlights safely.

### Phone app

- **Expo React Native**: Android/iOS app.
- The app calls the deployed web API.
- The Gemini API key is never placed inside the phone app.

## Core features

- Bangla text submission.
- Overall AI percentage.
- Human percentage.
- Verdict: `Likely AI`, `Mixed`, `Likely Human`, or `Uncertain`.
- Confidence level.
- Colored segment highlighting.
- Segment-by-segment AI likelihood.
- Bangla explanation for each suspicious segment.
- Detection signals.
- Print/export report.
- Mobile app with API URL input.
- Server-side API key protection.
- Demo fallback mode for UI testing when Gemini key is missing.

## Local web setup

### 1. Install dependencies

```bash
cd bangla-ai-detector/apps/web
npm install
```

### 2. Create environment file

Create `apps/web/.env.local`:

```env
GEMINI_API_KEY=your_google_ai_studio_api_key_here
GEMINI_MODEL=gemini-3.5-flash
DEMO_FALLBACK=true
MAX_TEXT_CHARS=12000
```

`DEMO_FALLBACK=true` allows the UI to run with heuristic-only results if the Gemini API fails. For a real demo, use a valid Gemini API key.

### 3. Run locally

```bash
npm run dev
```

Open:

```txt
http://localhost:3000
```

Health endpoint:

```txt
http://localhost:3000/api/health
```

## Deploy web app to Vercel

1. Create a GitHub repository and push this project.
2. Go to Vercel.
3. Import the `apps/web` directory as the project root.
4. Add environment variables:

```env
GEMINI_API_KEY=your_google_ai_studio_api_key_here
GEMINI_MODEL=gemini-3.5-flash
DEMO_FALLBACK=false
MAX_TEXT_CHARS=12000
```

5. Deploy.
6. Your API will be available at:

```txt
https://your-project.vercel.app/api/analyze
```

## Phone app setup

### 1. Install Expo dependencies

```bash
cd bangla-ai-detector/apps/mobile
npm install
```

### 2. Run Expo

```bash
npm run start
```

Then scan the QR code with Expo Go.

Inside the phone app, paste your deployed web URL, for example:

```txt
https://your-project.vercel.app
```

Do not paste `/api/analyze`; the app adds that automatically.

## API contract

### Request

`POST /api/analyze`

```json
{
  "text": "বাংলা লেখা এখানে..."
}
```

### Response

```json
{
  "ok": true,
  "created_at": "2026-06-27T00:00:00.000Z",
  "language": {
    "banglaChars": 500,
    "letterChars": 520,
    "banglaPercent": 96,
    "latinPercent": 4
  },
  "result": {
    "overall_ai_percent": 74,
    "overall_human_percent": 26,
    "verdict": "Likely AI",
    "confidence": "medium",
    "summary_bn": "...",
    "summary_en": "...",
    "signals": [],
    "segments": []
  }
}
```

## How detection works in this MVP

1. The server sanitizes and validates the Bangla text.
2. Text is split into Bangla-aware segments.
3. Basic stylometric features are computed locally:
   - word count,
   - sentence count,
   - average sentence length,
   - lexical diversity,
   - repeated bigrams,
   - common polished connector phrases,
   - Bangla/Latin character ratio.
4. Gemini receives the original text, segments, and features.
5. Gemini returns structured JSON with overall and segment-level AI likelihood.
6. The frontend renders highlighted segments and report details.

## Why this design is suitable

- Gemini is used as the primary model as requested by faculty.
- The API key is hidden on the server.
- The web UI and phone app share the same backend.
- Vercel deployment is simpler than maintaining a VPS for an early faculty demo.
- The architecture can later be extended into a proper research-grade classifier with a Bangla AI/human dataset.

## Future research upgrade path

For a stronger final-year/research version, add:

1. Dataset collection:
   - human Bangla essays,
   - Gemini-generated Bangla,
   - ChatGPT-generated Bangla,
   - paraphrased Bangla,
   - translated Bangla,
   - mixed human+AI writing.
2. Fine-tuned classifier:
   - BanglaBERT / XLM-R / mDeBERTa-based classifier.
3. Calibrated probability:
   - temperature scaling,
   - confidence interval,
   - false positive evaluation.
4. Plagiarism similarity module:
   - source matching and citation risk.
5. Admin dashboard:
   - class submissions,
   - teacher review notes,
   - appeal workflow.

## Warning for academic use

Never use this system as the only basis for punishment. Bangla AI detection is difficult because formal Bangla writing, coaching-center style paragraphs, and exam-style essays can look AI-like. Always include human review and allow the student/writer to explain their writing process.
