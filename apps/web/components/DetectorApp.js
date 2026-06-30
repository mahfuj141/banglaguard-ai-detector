'use client';

import { useMemo, useState } from 'react';

export default function DetectorApp() {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const stats = useMemo(() => {
    const words = text.trim().match(/[\u0980-\u09FFA-Za-z0-9]+/g) || [];
    const banglaChars = (text.match(/[\u0980-\u09FF]/g) || []).length;
    const readableChars = (text.match(/[\u0980-\u09FFA-Za-z0-9]/g) || []).length || 1;
    return {
      chars: text.length,
      words: words.length,
      banglaPercent: Math.min(100, Math.round((banglaChars / readableChars) * 100))
    };
  }, [text]);

  async function analyze() {
    setError('');
    setLoading(true);
    setResult(null);

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed');

      setResult(data);
      try {
        localStorage.setItem('banglaguard:lastResult', JSON.stringify(data));
      } catch {}
    } catch (err) {
      setError(err.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setText('');
    setResult(null);
    setError('');
  }

  return (
    <div className="app-shell">
      <div className="background-grid" />
      <div className="aurora aurora-one" />
      <div className="aurora aurora-two" />
      <div className="aurora aurora-three" />

      <header className="container hero-header">
        <div className="brand-block">
          <div className="logo-orb" aria-hidden="true">BG</div>
          <div>
            <p className="eyebrow">Bangla academic integrity scanner</p>
            <h1>BanglaGuard AI Detector</h1>
          </div>
        </div>
      </header>

      <main className="container workspace-grid">
        <section className="glass-panel editor-panel enter-left">
          <div className="panel-title-row">
            <div>
              <p className="panel-kicker">Input</p>
              <h2>Submit Bangla text</h2>
            </div>
            <div className="mini-stat">
              <b>{stats.banglaPercent}%</b>
              <span>Bangla ratio</span>
            </div>
          </div>

          <div className="text-shell">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="এখানে বাংলা লেখা paste করুন। Assignment, essay, report, paragraph বা সন্দেহজনক লেখা দিন..."
              spellCheck="false"
            />
            <div className="text-footer">
              <span>{stats.chars} characters</span>
              <span>{stats.words} words</span>
            </div>
          </div>

          <div className="actions clean-actions">
            <button className="btn primary magnetic" onClick={analyze} disabled={loading || text.trim().length < 80}>
              {loading ? (
                <span className="btn-loading"><i />Analyzing...</span>
              ) : (
                'Analyze AI likelihood'
              )}
            </button>
            <button className="btn secondary magnetic" onClick={() => window.print()} disabled={!result || loading}>
              Export report
            </button>
            <button className="btn ghost-danger magnetic" onClick={reset} disabled={loading}>
              Clear
            </button>
          </div>

          {error && <div className="error-card reveal-error">{error}</div>}

          <div className="trust-note">
            <span>!</span>
            <p>This system gives an AI-likelihood score, not legal or academic proof. Final decision should always include teacher/manual review.</p>
          </div>

          <InputInsightPanel stats={stats} text={text} result={result} loading={loading} />
        </section>

        <section className="glass-panel report-panel enter-right">
          <div className="panel-title-row report-title-row">
            <div>
              <p className="panel-kicker">Output</p>
              <h2>Detection report</h2>
            </div>
          </div>

          <div className="report-body">
            {loading ? <LoadingState /> : !result ? <EmptyState /> : <Report data={result} />}
          </div>
        </section>
      </main>

    </div>
  );
}

function InputInsightPanel({ stats, text, result, loading }) {
  const r = result?.result;
  const segments = r?.segments || [];
  const aiCount = segments.filter((s) => Number(s.ai_percent || 0) >= 70).length;
  const mixedCount = segments.filter((s) => Number(s.ai_percent || 0) >= 40 && Number(s.ai_percent || 0) < 70).length;
  const humanCount = segments.filter((s) => Number(s.ai_percent || 0) < 26).length;
  const top = segments.length ? [...segments].sort((a, b) => Number(b.ai_percent || 0) - Number(a.ai_percent || 0))[0] : null;

  return (
    <div className="input-insight-panel">
      <div className="insight-head">
        <div>
          <p className="panel-kicker">Live workspace</p>
          <h3>Review cockpit</h3>
        </div>
        <span className={`cockpit-badge ${loading ? 'scanning' : r ? 'ready' : ''}`}>{loading ? 'Scanning' : r ? 'Report ready' : 'Ready'}</span>
      </div>

      <div className="insight-grid">
        <div className="insight-card">
          <span className="insight-icon">অ</span>
          <b>{stats.words}</b>
          <small>Words submitted</small>
        </div>
        <div className="insight-card">
          <span className="insight-icon green">✓</span>
          <b>{stats.banglaPercent}%</b>
          <small>Bangla text ratio</small>
        </div>
        <div className="insight-card">
          <span className="insight-icon blue">↳</span>
          <b>{r ? segments.length : '—'}</b>
          <small>Sentence units</small>
        </div>
        <div className="insight-card">
          <span className="insight-icon orange">AI</span>
          <b>{r ? aiCount : '—'}</b>
          <small>Strong AI-like</small>
        </div>
      </div>

      {r ? (
        <div className="mini-map-card">
          <div className="mini-map-title">
            <b>Sentence color summary</b>
            <span>based on each sentence, not total score</span>
          </div>
          <div className="mini-map-strip" aria-label="Sentence heatmap preview">
            {segments.map((s, i) => (
              <i key={s.id} className={scoreClass(Number(s.ai_percent || 0))} style={{ '--i': i }} title={`${s.id}: ${s.ai_percent}% AI-like`} />
            ))}
          </div>
          <div className="mini-map-numbers">
            <span><b>{aiCount}</b> AI-like</span>
            <span><b>{mixedCount}</b> mixed</span>
            <span><b>{humanCount}</b> human-like</span>
          </div>
          {top && (
            <p className="top-sentence-preview"><b>Most suspicious:</b> {top.id} · {top.ai_percent}% AI-like</p>
          )}
        </div>
      ) : (
        <div className="mini-map-card empty-cockpit">
          <div className="mini-map-title">
            <b>What will appear here?</b>
            <span>After analysis this area becomes a sentence-level overview.</span>
          </div>
          <div className="empty-workflow">
            <span>1. Split text into sentences</span>
            <span>2. Score each sentence</span>
            <span>3. Highlight AI/Human parts</span>
          </div>
          <p>{text.trim().length < 80 ? 'Paste at least 80 characters to start reliable analysis.' : 'Ready to check this text with the provider chain.'}</p>
        </div>
      )}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="empty polished-empty">
      <div className="empty-icon" aria-hidden="true">
        <span />
      </div>
      <h3>No report yet</h3>
      <p>Paste Bangla text and run analysis. The output will show AI percentage, human percentage, sentence-level color map, signals, and review advice.</p>
    </div>
  );
}

function LoadingState() {
  const steps = ['Preparing Bangla text', 'Checking provider chain', 'Scoring each sentence', 'Painting AI/Human heatmap'];

  return (
    <div className="loading-stage" role="status" aria-live="polite">
      <div className="scanner-orbit">
        <div className="scanner-core">BG</div>
        <span className="orbit-dot dot-one" />
        <span className="orbit-dot dot-two" />
        <span className="orbit-dot dot-three" />
      </div>
      <div className="loading-copy">
        <h3>Analyzing writing pattern</h3>
        <p>The provider chain is checking sentence-by-sentence evidence and preparing a separate AI/Human color map.</p>
      </div>
      <div className="loading-steps">
        {steps.map((step, index) => (
          <div className="loading-step" style={{ '--delay': `${index * 0.22}s` }} key={step}>
            <i />
            <span>{step}</span>
          </div>
        ))}
      </div>
      <div className="skeleton-stack" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

function Report({ data }) {
  const r = data.result;
  const deg = `${Math.round((r.overall_ai_percent / 100) * 360)}deg`;
  const counts = getSentenceCounts(r.segments);

  return (
    <div className="report-content result-enter">
      <div className="gauge-card">
        <div className="circle" style={{ '--deg': deg }}>
          <div className="circle-inner">
            <div>
              <div className="percent count-pop">{r.overall_ai_percent}%</div>
              <div className="small">AI likelihood</div>
            </div>
          </div>
        </div>
        <div className="report-summary-block">
          <p className="verdict">{r.verdict}</p>
          <p className="summary">{r.summary_bn}</p>
          <div className="kpis">
            <div className="kpi"><b>{r.overall_human_percent}%</b><span>Human likelihood</span></div>
            <div className="kpi"><b>{r.confidence}</b><span>Confidence</span></div>
            <div className="kpi"><b>{data.language?.banglaPercent ?? 0}%</b><span>Bangla ratio</span></div>
          </div>
        </div>
      </div>


      <SectionTitle title="Sentence-level AI/Human color map" />
      <div className="sentence-balance-card">
        <div className="balance-info">
          <b>Color is assigned from each sentence score.</b>
          <span>The whole paragraph is no longer painted from the overall percentage.</span>
        </div>
        <div className="balance-counts">
          <span className="ai"><b>{counts.ai}</b> AI-like</span>
          <span className="mixed"><b>{counts.mixed}</b> Mixed</span>
          <span className="uncertain"><b>{counts.uncertain}</b> Weak</span>
          <span className="human"><b>{counts.human}</b> Human-like</span>
        </div>
      </div>
      <div className="legend modern-legend">
        <span><i className="dot ai" />70–100% AI-like</span>
        <span><i className="dot mixed" />40–69% Mixed</span>
        <span><i className="dot uncertain" />26–39% Weak suspicious</span>
        <span><i className="dot human" />0–25% Human-like</span>
      </div>
      <div className="highlight-box heatmap-box sentence-map-box">
        {r.segments.map((s, index) => <HighlightedSegment key={s.id} segment={s} index={index} />)}
      </div>

      <SectionTitle title="Detection signals" />
      <div className="signals-card">
        {r.signals.map((sig, index) => (
          <div className="signal" style={{ '--i': index }} key={sig.name}>
            <div><b>{sig.score}%</b><div className="small">{sig.name}</div></div>
            <div>
              <div className="bar"><div className="fill" style={{ '--w': `${sig.score}%` }} /></div>
              <div className="explain">{sig.explanation_bn}</div>
            </div>
          </div>
        ))}
      </div>

      <SectionTitle title="Sentence review table" />
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>ID</th><th>AI %</th><th>Human %</th><th>Label</th><th>Reason</th></tr></thead>
          <tbody>
            {r.segments.map((s) => <tr className={`row-${scoreClass(s.ai_percent)}`} key={s.id}><td>{s.id}</td><td>{s.ai_percent}%</td><td>{100 - Number(s.ai_percent || 0)}%</td><td>{humanLabel(s)}</td><td>{s.reason_bn}</td></tr>)}
          </tbody>
        </table>
      </div>

      <SectionTitle title="Review advice" />
      <ul className="advice-list">
        {r.revision_advice_bn.map((x, i) => <li key={i}>{x}</li>)}
      </ul>
      <div className="trust-note result-note"><span>i</span><p>{r.integrity_notes_bn.join(' ')}</p></div>
    </div>
  );
}

function SectionTitle({ title }) {
  return (
    <h3 className="section-title"><span />{title}</h3>
  );
}

function scoreClass(score) {
  const value = Number(score || 0);
  if (value >= 70) return 'ai';
  if (value >= 40) return 'mixed';
  if (value >= 26) return 'uncertain';
  return 'human';
}

function getSentenceCounts(segments = []) {
  return segments.reduce((acc, s) => {
    acc[scoreClass(Number(s.ai_percent || 0))] += 1;
    return acc;
  }, { ai: 0, mixed: 0, uncertain: 0, human: 0 });
}

function humanLabel(segment) {
  const score = Number(segment.ai_percent || 0);
  if (score >= 70) return 'Likely AI';
  if (score >= 40) return 'Mixed';
  if (score >= 26) return 'Weak suspicious';
  return 'Likely human';
}

function HighlightedSegment({ segment, index }) {
  const score = Number(segment.ai_percent || 0);
  const human = 100 - score;
  const cls = scoreClass(score);
  return (
    <span
      className={`segment ${cls}`}
      style={{ '--i': index, '--score': score, '--human': human }}
      title={`${segment.id}: ${score}% AI-like · ${human}% human-like · ${segment.reason_bn}`}
    >
      <span className="segment-meta"><b>{segment.id}</b><em>{score}% AI</em><em>{human}% Human</em></span>
      <span className="segment-text">{segment.text}</span>
    </span>
  );
}
