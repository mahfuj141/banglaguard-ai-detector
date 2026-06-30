export async function analyzeText(apiBaseUrl, text) {
  const base = cleanBaseUrl(apiBaseUrl || process.env.EXPO_PUBLIC_API_BASE_URL || '');
  if (!base) throw new Error('Set your deployed web API URL first, for example https://your-project.vercel.app');
  const res = await fetch(`${base}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Analysis failed');
  return data;
}

function cleanBaseUrl(url) {
  return String(url || '').trim().replace(/\/$/, '');
}
