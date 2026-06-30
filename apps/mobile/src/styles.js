import { StyleSheet } from 'react-native';

export const colors = {
  bg: '#060914',
  panel: '#0f172a',
  panel2: '#111c32',
  text: '#e5eefc',
  muted: '#93a4bd',
  accent: '#38bdf8',
  green: '#22c55e',
  danger: '#f87171',
  mixed: '#fb923c',
  human: '#34d399',
  warn: '#fbbf24',
  border: '#334155'
};

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: { flex: 1, padding: 16, gap: 14 },
  header: { paddingTop: 10, gap: 6 },
  title: { color: colors.text, fontSize: 28, fontWeight: '900', letterSpacing: -1 },
  subtitle: { color: colors.muted, lineHeight: 20 },
  card: { backgroundColor: colors.panel, borderColor: colors.border, borderWidth: 1, borderRadius: 22, padding: 14, gap: 12 },
  label: { color: colors.text, fontWeight: '800' },
  input: { color: colors.text, backgroundColor: '#020617', borderColor: colors.border, borderWidth: 1, borderRadius: 14, padding: 12, minHeight: 160, textAlignVertical: 'top', lineHeight: 22 },
  urlInput: { color: colors.text, backgroundColor: '#020617', borderColor: colors.border, borderWidth: 1, borderRadius: 12, padding: 11 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  button: { backgroundColor: colors.accent, borderRadius: 14, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center' },
  buttonText: { color: '#04111d', fontWeight: '900' },
  secondary: { backgroundColor: colors.panel2, borderColor: colors.border, borderWidth: 1 },
  secondaryText: { color: colors.text, fontWeight: '800' },
  error: { color: '#fecaca', backgroundColor: '#451a1a', borderColor: '#7f1d1d', borderWidth: 1, padding: 10, borderRadius: 12 },
  percent: { color: colors.text, fontSize: 48, fontWeight: '900' },
  verdict: { color: colors.text, fontSize: 22, fontWeight: '900' },
  summary: { color: colors.text, lineHeight: 22 },
  small: { color: colors.muted, fontSize: 12 },
  segment: { padding: 12, borderRadius: 14, borderWidth: 1, gap: 4 },
  segmentText: { color: colors.text, lineHeight: 22 },
  segmentMeta: { color: colors.muted, fontSize: 12 },
  notice: { color: '#fde68a', backgroundColor: '#422006', borderColor: '#92400e', borderWidth: 1, padding: 10, borderRadius: 12, lineHeight: 20 }
});
