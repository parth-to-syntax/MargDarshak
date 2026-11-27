import React, { useEffect, useState } from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Speech from 'expo-speech';
import { Activity, Megaphone, Radio as RadioIcon, Volume2 } from 'lucide-react-native';
import { api } from '../services/api';
import { COLORS } from '../theme/tokens';
import { PublishLogEntry } from '../types/api';
import { useFeed } from '../hooks/useFeed';
import { friendlyIncidentName } from '../utils/geo';

const MAX_LEN = 160;

export function AlertsScreen({ feed }: { feed: ReturnType<typeof useFeed> }) {
  const { primaryIncident } = feed;
  const [texts, setTexts] = useState({ VMS: '', RADIO: '', SOCIAL: '' });
  const [log, setLog] = useState<PublishLogEntry[]>([]);

  useEffect(() => {
    if (!primaryIncident?.id) return;
    api
      .getInsights(primaryIncident.id)
      .then((data) => {
        if (!data.alerts) return;
        setTexts((prev) => ({
          VMS: prev.VMS || data.alerts?.vms || '',
          RADIO: prev.RADIO || data.alerts?.radio || '',
          SOCIAL: prev.SOCIAL || data.alerts?.social || '',
        }));
      })
      .catch(() => {});
  }, [primaryIncident?.id]);

  useEffect(() => {
    const loadLog = () => {
      api
        .getPublishLog()
        .then(setLog)
        .catch(() => {});
    };
    loadLog();
    const timer = setInterval(loadLog, 3000);
    return () => clearInterval(timer);
  }, []);

  const speakRadio = (msg: string) => {
    if (!msg.trim()) return;
    Speech.stop();
    Speech.speak(msg, { language: 'en-IN', rate: 0.98 });
  };

  const handlePublish = async (channel: 'VMS' | 'RADIO' | 'SOCIAL') => {
    const message = texts[channel].trim();
    if (!message) return;

    if (channel === 'RADIO') speakRadio(message);
    if (channel === 'SOCIAL') {
      const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(message)}`;
      await Linking.openURL(tweetUrl).catch(() => {});
    }

    try {
      await api.publishAlert(channel, message, primaryIncident?.id || '');
      setTexts((prev) => ({ ...prev, [channel]: '' }));
      const updated = await api.getPublishLog();
      setLog(updated);
    } catch {
      // Keep message in input if publish fails.
    }
  };

  const channels: {
    key: 'VMS' | 'RADIO' | 'SOCIAL';
    title: string;
    btnLabel: string;
    Icon: typeof Megaphone;
  }[] = [
    { key: 'VMS', title: 'VMS Roadside Board', btnLabel: 'Publish to VMS', Icon: Megaphone },
    { key: 'RADIO', title: 'FM Radio TTS', btnLabel: 'Send & Speak', Icon: RadioIcon },
    { key: 'SOCIAL', title: 'Social (X / Twitter)', btnLabel: 'Post to Social', Icon: Activity },
  ];

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      {primaryIncident && (
        <View style={styles.banner}>
          <Text style={styles.bannerBadge}>ACTIVE INCIDENT</Text>
          <Text style={styles.bannerTitle}>
            {friendlyIncidentName(primaryIncident)} · {primaryIncident.location}
          </Text>
        </View>
      )}

      {channels.map(({ key, title, btnLabel, Icon }) => {
        const val = texts[key];
        const pct = Math.min(100, (val.length / MAX_LEN) * 100);
        return (
          <View key={key} style={styles.card}>
            <View style={styles.cardHead}>
              <View style={styles.headLeft}>
                <Icon size={16} color={COLORS.primary} />
                <Text style={styles.cardTitle}>{title}</Text>
              </View>
              {key === 'RADIO' && (
                <TouchableOpacity style={styles.ttsBtn} onPress={() => speakRadio(val)}>
                  <Volume2 size={14} color={COLORS.text} />
                  <Text style={styles.ttsText}>Play TTS</Text>
                </TouchableOpacity>
              )}
            </View>

            <TextInput
              style={styles.textarea}
              multiline
              value={val}
              onChangeText={(t) => setTexts((prev) => ({ ...prev, [key]: t }))}
              placeholder={`Write ${key} alert copy...`}
              placeholderTextColor={COLORS.textMuted}
            />

            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${pct}%` }]} />
            </View>
            <Text style={styles.counter}>
              {val.length} / {MAX_LEN}
            </Text>

            <TouchableOpacity style={styles.publishBtn} onPress={() => void handlePublish(key)}>
              <Text style={styles.publishText}>{btnLabel}</Text>
            </TouchableOpacity>
          </View>
        );
      })}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Publish Log</Text>
        {log.length === 0 ? (
          <Text style={styles.emptyLog}>No alerts published yet.</Text>
        ) : (
          log.map((entry, idx) => (
            <View key={idx} style={styles.logItem}>
              <View style={styles.logHead}>
                <Text style={styles.logChannel}>{entry.channel}</Text>
                <Text style={styles.logTime}>
                  {entry.time} {entry.incident_id ? `· ${entry.incident_id}` : ''}
                </Text>
              </View>
              <Text style={styles.logMsg}>{entry.message}</Text>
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
  banner: {
    backgroundColor: COLORS.dangerLight,
    borderRadius: 14,
    padding: 12,
  },
  bannerBadge: { fontSize: 10, fontWeight: '800', color: COLORS.danger },
  bannerTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text, marginTop: 3 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headLeft: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  ttsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  ttsText: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  textarea: {
    marginTop: 10,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    padding: 11,
    minHeight: 80,
    textAlignVertical: 'top',
    fontSize: 14,
    color: COLORS.text,
  },
  progressTrack: {
    height: 5,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 3,
    marginTop: 8,
    overflow: 'hidden',
  },
  progressFill: { height: 5, backgroundColor: COLORS.primary },
  counter: { fontSize: 11, color: COLORS.textMuted, marginTop: 4 },
  publishBtn: {
    marginTop: 10,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  publishText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  emptyLog: { fontSize: 13, color: COLORS.textMuted, marginTop: 8 },
  logItem: {
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceMuted,
    paddingVertical: 10,
    marginTop: 6,
  },
  logHead: { flexDirection: 'row', justifyContent: 'space-between' },
  logChannel: { fontSize: 11, fontWeight: '800', color: COLORS.primaryDark },
  logTime: { fontSize: 11, color: COLORS.textMuted },
  logMsg: { fontSize: 13, color: COLORS.text, marginTop: 4 },
});
