import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Search } from 'lucide-react-native';
import { api } from '../services/api';
import { COLORS } from '../theme/tokens';
import { useFeed } from '../hooks/useFeed';

export function InsightsScreen({ feed }: { feed: ReturnType<typeof useFeed> }) {
  const { segments, metrics } = feed;
  const [ragQuery, setRagQuery] = useState('');
  const [ragResults, setRagResults] = useState<string[]>([]);

  const { topBottlenecks, vehicleByRoad, mixCounts } = useMemo(() => {
    const byRoad: Record<string, { road: string; vehicles: number; loadSum: number; count: number }> = {};
    const mix = { CLEAR: 0, CONGESTION: 0, ACCIDENT: 0, ROAD_CLOSED: 0 };

    for (const seg of segments) {
      const ff = Number(seg.free_flow || seg.free_flow_speed || 1);
      const load = Math.max(0, Math.min(100, Math.round((1 - Number(seg.speed || 0) / ff) * 100)));
      if (!byRoad[seg.street_name]) {
        byRoad[seg.street_name] = { road: seg.street_name, vehicles: 0, loadSum: 0, count: 0 };
      }
      byRoad[seg.street_name].vehicles += Number(seg.vehicle_count || 0);
      byRoad[seg.street_name].loadSum += load;
      byRoad[seg.street_name].count += 1;

      if (seg.incident_type in mix) {
        mix[seg.incident_type as keyof typeof mix] += 1;
      }
    }

    const list = Object.values(byRoad).map((r) => ({
      road: r.road,
      vehicles: r.vehicles,
      avgLoad: Math.round(r.loadSum / r.count),
    }));

    return {
      topBottlenecks: [...list].sort((a, b) => b.avgLoad - a.avgLoad).slice(0, 6),
      vehicleByRoad: [...list].sort((a, b) => b.vehicles - a.vehicles).slice(0, 6),
      mixCounts: mix,
    };
  }, [segments]);

  const maxVehicles = Math.max(1, ...vehicleByRoad.map((v) => v.vehicles));

  const runRagSearch = async () => {
    if (!ragQuery.trim()) return;
    try {
      const res = await api.ragQuery(ragQuery.trim(), 3);
      const texts = (res.matches || []).map((m: any) =>
        typeof m === 'string' ? m : m?.text || m?.metadata?.text || JSON.stringify(m)
      );
      setRagResults(texts.length ? texts : ['No SOP matches found.']);
    } catch {
      setRagResults(['RAG search unavailable.']);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>VEHICLES</Text>
          <Text style={styles.kpiVal}>{metrics.total_vehicles}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>AVG SPEED</Text>
          <Text style={styles.kpiVal}>{Math.round(metrics.avg_speed)}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>INC SEGMENTS</Text>
          <Text style={[styles.kpiVal, { color: COLORS.danger }]}>{metrics.incident_count}</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Top Bottlenecks (Load %)</Text>
        {topBottlenecks.map((item) => (
          <View key={item.road} style={styles.barRow}>
            <View style={styles.barHeader}>
              <Text style={styles.barLabel} numberOfLines={1}>
                {item.road}
              </Text>
              <Text style={styles.barValue}>{item.avgLoad}%</Text>
            </View>
            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  {
                    width: `${item.avgLoad}%`,
                    backgroundColor: item.avgLoad > 60 ? COLORS.danger : COLORS.primary,
                  },
                ]}
              />
            </View>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Vehicle Distribution</Text>
        {vehicleByRoad.map((item) => (
          <View key={item.road} style={styles.barRow}>
            <View style={styles.barHeader}>
              <Text style={styles.barLabel} numberOfLines={1}>
                {item.road}
              </Text>
              <Text style={styles.barValue}>{item.vehicles}</Text>
            </View>
            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  {
                    width: `${Math.round((item.vehicles / maxVehicles) * 100)}%`,
                    backgroundColor: COLORS.info,
                  },
                ]}
              />
            </View>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Segment Status Mix</Text>
        <View style={styles.mixGrid}>
          {Object.entries(mixCounts).map(([label, count]) => (
            <View key={label} style={styles.mixBox}>
              <Text style={styles.mixCount}>{count}</Text>
              <Text style={styles.mixLabel}>{label}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>City SOP Knowledge Search (RAG)</Text>
        <View style={styles.searchRow}>
          <TextInput
            style={styles.searchInput}
            value={ragQuery}
            onChangeText={setRagQuery}
            placeholder="Search SOPs (e.g. hazmat, signal timing)"
            placeholderTextColor={COLORS.textMuted}
            onSubmitEditing={() => void runRagSearch()}
          />
          <TouchableOpacity style={styles.searchBtn} onPress={() => void runRagSearch()}>
            <Search size={16} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
        {ragResults.map((res, i) => (
          <View key={i} style={styles.ragItem}>
            <Text style={styles.ragText}>{res}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 14, gap: 12, paddingBottom: 30 },
  kpiRow: { flexDirection: 'row', gap: 10 },
  kpiCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  kpiLabel: { fontSize: 10, fontWeight: '800', color: COLORS.textMuted },
  kpiVal: { fontSize: 20, fontWeight: '800', color: COLORS.text, marginTop: 4 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 8 },
  barRow: { marginTop: 8 },
  barHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  barLabel: { flex: 1, fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  barValue: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  track: { height: 7, borderRadius: 4, backgroundColor: COLORS.surfaceMuted, overflow: 'hidden' },
  fill: { height: 7, borderRadius: 4 },
  mixGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  mixBox: {
    width: '48%',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    padding: 10,
  },
  mixCount: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  mixLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted, marginTop: 2 },
  searchRow: { flexDirection: 'row', gap: 8 },
  searchInput: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: COLORS.text,
  },
  searchBtn: {
    width: 40,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ragItem: {
    marginTop: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
  },
  ragText: { fontSize: 12, lineHeight: 18, color: COLORS.text },
});
