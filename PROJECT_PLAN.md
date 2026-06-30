# BanglaGuard Project Plan

## Product goal

Build an online Bangla AI-generated text detector similar to a simplified Turnitin AI report. The system should accept Bangla text, estimate how much of it may be AI-written, highlight suspicious passages, and provide explanations for teachers/reviewers.

## Product positioning

BanglaGuard is not a plagiarism checker in the first phase. It is an AI-writing likelihood detector. Plagiarism/source matching can be added later.

## Minimum viable product

### Web system

- Landing/dashboard style interface.
- Bangla text input.
- Gemini-powered analysis.
- Overall AI percentage.
- Highlighted AI-likely text in red/orange.
- Segment review table.
- Detection signals.
- Print/export report.

### Phone app

- Paste/type Bangla text.
- Call the deployed server API.
- Show overall percentage.
- Show highlighted segments.
- Store API URL locally.

## Recommended deployment

### Best starting option: Vercel + Gemini API

Why:

- Easy deployment.
- Server API routes protect the Gemini API key.
- Same backend can serve web and phone app.
- Good for faculty demo.
- No VPS maintenance.

### Not recommended for this current project

- GitHub Pages only: cannot protect Gemini API key and cannot run secure server API.
- Ollama only: user said it should not run locally; Ollama is mainly local/self-hosted.
- Putting API key in mobile app: unsafe because APK can be reverse engineered.

## Architecture

```txt
Web browser / phone app
        |
        | HTTPS POST /api/analyze
        v
Next.js server API on Vercel
        |
        | Gemini API key stays server-side
        v
Gemini structured-output analysis
        |
        v
JSON report: score + highlights + explanations
```

## Detection strategy

### Phase 1: Gemini-primary detector

Gemini reads:

- full Bangla text,
- segment list,
- computed stylometric features,
- strict academic-integrity instruction,
- JSON schema.

It returns:

- global AI percent,
- human percent,
- confidence,
- verdict,
- segment-level percent,
- Bangla explanations,
- review advice.

### Phase 2: Hybrid detector

Add a real trained classifier:

- BanglaBERT or XLM-R model,
- sentence-level classifier,
- Gemini only for explanation and report formatting.

### Phase 3: Turnitin-like extension

Add:

- source similarity search,
- document upload,
- teacher accounts,
- student submissions,
- report history,
- exportable PDF,
- appeal/review workflow.

## UI design direction

Use SouthStack-inspired design:

- dark panels,
- glowing accent badges,
- left input panel,
- right report panel,
- status badges,
- rounded cards,
- professional technical dashboard feel.

But functionality is fully separate from SouthStack.

## Color meaning

- Red: likely AI.
- Orange: mixed / suspicious.
- Green: likely human.
- Yellow: uncertain.

## Limitations

- AI detectors can produce false positives.
- Formal Bangla and polished academic Bangla may look AI-like.
- Gemini itself is not a trained forensic detector.
- The MVP should be presented as screening/probability, not proof.

## Faculty demo story

1. Paste a Bangla paragraph.
2. Click Analyze.
3. System sends text to server.
4. Server calls Gemini with strict schema.
5. Report shows AI percentage.
6. Suspicious sentences are highlighted.
7. Teacher can review segment explanations.
8. Phone app can perform the same check from mobile.

## Next development tasks

1. Add document upload: `.txt`, `.docx`, `.pdf`.
2. Add login/admin dashboard.
3. Add submission history.
4. Add PDF report export.
5. Build Bangla AI/human dataset.
6. Fine-tune classifier.
7. Evaluate with accuracy, precision, recall, F1, AUROC, false positive rate.
8. Add plagiarism/source similarity module.
