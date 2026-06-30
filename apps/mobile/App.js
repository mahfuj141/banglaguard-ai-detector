import React, { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { StatusBar } from 'expo-status-bar';
import { analyzeText } from './src/api';
import { colors, styles } from './src/styles';

const SAMPLE = `বাংলাদেশের শিক্ষা ব্যবস্থায় প্রযুক্তির ব্যবহার দিন দিন বৃদ্ধি পাচ্ছে। আধুনিক শিক্ষায় ডিজিটাল প্ল্যাটফর্ম, অনলাইন ক্লাস এবং কৃত্রিম বুদ্ধিমত্তাভিত্তিক সহায়ক টুল গুরুত্বপূর্ণ ভূমিকা পালন করছে। শিক্ষার্থীরা এখন সহজেই বিভিন্ন বিষয় সম্পর্কে তথ্য সংগ্রহ করতে পারে এবং নিজেদের জ্ঞানকে সমৃদ্ধ করতে পারে। তবে প্রযুক্তির সঠিক ব্যবহার নিশ্চিত করা অত্যন্ত জরুরি, কারণ এর অপব্যবহার শিক্ষার্থীদের সৃজনশীলতা ও নৈতিকতার ওপর নেতিবাচক প্রভাব ফেলতে পারে। অতএব, শিক্ষক, শিক্ষার্থী এবং অভিভাবকদের সম্মিলিত প্রচেষ্টার মাধ্যমে প্রযুক্তিকে শিক্ষার সহায়ক শক্তি হিসেবে ব্যবহার করা উচিত।`;

export default function App() {
  const [apiUrl, setApiUrl] = useState(process.env.EXPO_PUBLIC_API_BASE_URL || '');
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    AsyncStorage.getItem('banglaguard:apiUrl').then((value) => value && setApiUrl(value));
    AsyncStorage.getItem('banglaguard:lastText').then((value) => value && setText(value));
  }, []);

  async function run() {
    setError('');
    setResult(null);
    setLoading(true);
    try {
      await AsyncStorage.setItem('banglaguard:apiUrl', apiUrl);
      await AsyncStorage.setItem('banglaguard:lastText', text);
      const data = await analyzeText(apiUrl, text);
      setResult(data);
    } catch (err) {
      setError(err.message || 'Analysis failed');
    } finally {
      setLoading(false);
    }
  }

  async function paste() {
    const clip = await Clipboard.getStringAsync();
    if (clip) setText(clip);
  }

  const r = result?.result;

  return (
    <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={styles.title}>BanglaGuard</Text>
          <Text style={styles.subtitle}>Phone app for Bangla AI-text screening. It calls your deployed web API; Gemini key never stays inside the phone app.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Web API URL</Text>
          <TextInput
            style={styles.urlInput}
            value={apiUrl}
            onChangeText={setApiUrl}
            autoCapitalize="none"
            placeholder="https://your-project.vercel.app"
            placeholderTextColor={colors.muted}
          />
          <Text style={styles.small}>Deploy the web app first, then paste its URL here.</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.label}>Bangla text</Text>
            <Text style={styles.small}>{text.length} chars</Text>
          </View>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={setText}
            multiline
            placeholder="বাংলা text paste করুন..."
            placeholderTextColor={colors.muted}
          />
          <View style={styles.row}>
            <TouchableOpacity style={styles.button} onPress={run} disabled={loading || text.trim().length < 80}>
              {loading ? <ActivityIndicator color="#04111d" /> : <Text style={styles.buttonText}>Analyze</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={[styles.button, styles.secondary]} onPress={paste}>
              <Text style={styles.secondaryText}>Paste</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.button, styles.secondary]} onPress={() => setText(SAMPLE)}>
              <Text style={styles.secondaryText}>Sample</Text>
            </TouchableOpacity>
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>

        {r ? (
          <View style={styles.card}>
            <Text style={styles.percent}>{r.overall_ai_percent}%</Text>
            <Text style={styles.verdict}>{r.verdict}</Text>
            <Text style={styles.summary}>{r.summary_bn}</Text>
            <Text style={styles.small}>{r.overall_human_percent}% human likelihood · confidence: {r.confidence}</Text>

            <Text style={styles.label}>Highlighted segments</Text>
            {r.segments.map((s) => (
              <View key={s.id} style={[styles.segment, segmentStyle(s.label)]}>
                <Text style={styles.segmentMeta}>{s.id} · {s.ai_percent}% · {s.label}</Text>
                <Text style={styles.segmentText}>{s.text}</Text>
                <Text style={styles.segmentMeta}>{s.reason_bn}</Text>
              </View>
            ))}

            <Text style={styles.notice}>AI detector result is not final proof. Use it as screening plus manual review.</Text>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function segmentStyle(label) {
  if (label === 'likely_ai') return { borderColor: colors.danger, backgroundColor: '#2a1016' };
  if (label === 'mixed') return { borderColor: colors.mixed, backgroundColor: '#281609' };
  if (label === 'likely_human') return { borderColor: colors.human, backgroundColor: '#06251a' };
  return { borderColor: colors.warn, backgroundColor: '#2a2208' };
}
