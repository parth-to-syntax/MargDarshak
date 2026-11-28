import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Audio } from 'expo-av';
import { Flame, Mic, RadioTower, Send, Shield, Stethoscope } from 'lucide-react-native';
import { api } from '../services/api';
import { COLORS } from '../theme/tokens';
import { useFeed } from '../hooks/useFeed';
import { triggerHaptic } from '../utils/haptics';

const CHANNELS = [
  { id: 'traffic', name: 'Traffic Ops', Icon: RadioTower, color: COLORS.primary },
  { id: 'police', name: 'Police', Icon: Shield, color: COLORS.info },
  { id: 'fire', name: 'Fire & Rescue', Icon: Flame, color: COLORS.danger },
  { id: 'ems', name: 'Medical EMS', Icon: Stethoscope, color: COLORS.success },
] as const;

interface DispatchEntry {
  id: number;
  time: string;
  channel: string;
  summary: string;
  incidentId?: string | null;
}

export function RadioScreen({ feed }: { feed: ReturnType<typeof useFeed> }) {
  const [channelId, setChannelId] = useState<string>('traffic');
  const [manualText, setManualText] = useState('');
  const [transcript, setTranscript] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [logs, setLogs] = useState<DispatchEntry[]>([]);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  const startRecording = async () => {
    setError('');
    triggerHaptic('heavy');
    try {
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) {
        setError('Microphone permission is required for Push-to-Talk.');
        return;
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording: rec } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(rec);
      setIsRecording(true);
    } catch (err: any) {
      setError(err?.message || 'Unable to start audio recording.');
    }
  };

  const stopAndUpload = async () => {
    if (!recording) return;
    setSubmitting(true);
    setIsRecording(false);
    setError('');
    try {
      await recording.stopAndUnloadAsync();
      triggerHaptic('medium');
      const uri = recording.getURI();
      setRecording(null);
      if (!uri) throw new Error('No recorded audio URI.');

      const res = await api.submitVoiceAudio(uri, channelId);
      const text = (res.transcript || '').trim();
      if (text) setTranscript(text);

      setLogs((prev) => [
        {
          id: Date.now(),
          time: new Date().toLocaleTimeString(),
          channel: channelId.toUpperCase(),
          summary: text || 'Voice dispatch processed.',
          incidentId: res.id,
        },
        ...prev,
      ]);
      await feed.refreshAll();
    } catch (err: any) {
      setError(err?.message || 'Voice audio dispatch failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const submitTextReport = async () => {
    const clean = manualText.trim();
    if (!clean || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await api.submitVoiceText(clean, channelId);
      setTranscript(clean);
      setManualText('');
      setLogs((prev) => [
        {
          id: Date.now(),
          time: new Date().toLocaleTimeString(),
          channel: channelId.toUpperCase(),
          summary: clean,
          incidentId: res.id,
        },
        ...prev,
      ]);
      await feed.refreshAll();
    } catch (err: any) {
      setError(err?.message || 'Text dispatch failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <View style={styles.card}>
        <Text style={styles.title}>Radio Dispatch Studio</Text>
        <Text style={styles.sub}>Select channel and hold Push-to-Talk to log a voice incident.</Text>

        <View style={styles.channelGrid}>
          {CHANNELS.map(({ id, name, Icon, color }) => {
            const active = channelId === id;
            return (
              <TouchableOpacity
                key={id}
                style={[styles.channelBtn, active && { borderColor: color, backgroundColor: COLORS.surfaceMuted }]}
                onPress={() => setChannelId(id)}
              >
                <Icon size={16} color={color} />
                <Text style={styles.channelName}>{name}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          style={[styles.pttBtn, isRecording && styles.pttBtnRecording]}
          disabled={submitting}
          onPressIn={() => void startRecording()}
          onPressOut={() => void stopAndUpload()}
          activeOpacity={0.9}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Mic size={28} color="#FFFFFF" />
          )}
          <Text style={styles.pttLabel}>
            {submitting
              ? 'Transcribing via Whisper...'
              : isRecording
              ? 'Recording... Release to Send'
              : 'Hold to Talk'}
          </Text>
        </TouchableOpacity>

        {!!error && <Text style={styles.errorText}>{error}</Text>}

        {!!transcript && (
          <View style={styles.transcriptBox}>
            <Text style={styles.transcriptLabel}>LAST TRANSCRIPT</Text>
            <Text style={styles.transcriptBody}>{transcript}</Text>
          </View>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Manual Dispatch Fallback</Text>
        <TextInput
          style={styles.input}
          value={manualText}
          onChangeText={setManualText}
          placeholder='e.g. "Collision near GH Road Sector 16, road blocked"'
          placeholderTextColor={COLORS.textMuted}
          multiline
        />
        <TouchableOpacity
          style={[styles.sendBtn, (!manualText.trim() || submitting) && styles.disabledBtn]}
          disabled={!manualText.trim() || submitting}
          onPress={() => void submitTextReport()}
        >
          <Send size={15} color="#FFFFFF" />
          <Text style={styles.sendText}>Submit Dispatch</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Session Dispatch Log</Text>
        {logs.length === 0 ? (
          <Text style={styles.sub}>No dispatches sent in this session.</Text>
        ) : (
          logs.map((entry) => (
            <View key={entry.id} style={styles.logItem}>
              <Text style={styles.logMeta}>
                {entry.channel} · {entry.time} {entry.incidentId ? `· ${entry.incidentId}` : ''}
              </Text>
              <Text style={styles.logBody}>{entry.summary}</Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 14, gap: 12, paddingBottom: 30 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  title: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  sub: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },
  channelGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  channelBtn: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  channelName: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  pttBtn: {
    marginTop: 16,
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    paddingVertical: 22,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pttBtnRecording: { backgroundColor: COLORS.danger },
  pttLabel: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  errorText: { marginTop: 10, fontSize: 13, fontWeight: '600', color: COLORS.danger },
  transcriptBox: {
    marginTop: 14,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 12,
  },
  transcriptLabel: { fontSize: 10, fontWeight: '800', color: COLORS.textMuted },
  transcriptBody: { fontSize: 14, color: COLORS.text, marginTop: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 8 },
  input: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    minHeight: 72,
    textAlignVertical: 'top',
    fontSize: 14,
    color: COLORS.text,
  },
  sendBtn: {
    marginTop: 10,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  disabledBtn: { opacity: 0.5 },
  sendText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  logItem: {
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceMuted,
    paddingVertical: 10,
  },
  logMeta: { fontSize: 11, fontWeight: '700', color: COLORS.primaryDark },
  logBody: { fontSize: 13, color: COLORS.text, marginTop: 3 },
});
