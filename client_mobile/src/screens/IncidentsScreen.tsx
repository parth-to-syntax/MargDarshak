import React, { useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CheckCircle2, MapPin, Siren } from 'lucide-react-native';
import { COLORS } from '../theme/tokens';
import { useFeed } from '../hooks/useFeed';
import { friendlyIncidentName } from '../utils/geo';

export function IncidentsScreen({ feed }: { feed: ReturnType<typeof useFeed> }) {
  const {
    activeIncidents,
    resolvedIncidents,
    totalIncidents,
    refreshAll,
    acknowledgeIncident,
    resolveIncident,
  } = feed;
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'RESOLVED'>('ALL');
  const [refreshing, setRefreshing] = useState(false);

  const visible = useMemo(() => {
    if (filter === 'ACTIVE') return activeIncidents;
    if (filter === 'RESOLVED') return resolvedIncidents;
    return [...activeIncidents, ...resolvedIncidents];
  }, [activeIncidents, resolvedIncidents, filter]);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.scroll}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await refreshAll();
            setRefreshing(false);
          }}
        />
      }
    >
      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>TOTAL</Text>
          <Text style={styles.kpiVal}>{totalIncidents}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>ACTIVE</Text>
          <Text style={[styles.kpiVal, { color: COLORS.danger }]}>{activeIncidents.length}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>RESOLVED</Text>
          <Text style={[styles.kpiVal, { color: COLORS.success }]}>{resolvedIncidents.length}</Text>
        </View>
      </View>

      <View style={styles.filterRow}>
        {(['ALL', 'ACTIVE', 'RESOLVED'] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.filterBtn, filter === tab && styles.filterBtnActive]}
            onPress={() => setFilter(tab)}
          >
            <Text style={[styles.filterText, filter === tab && styles.filterTextActive]}>
              {tab}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {visible.length === 0 ? (
        <View style={styles.emptyCard}>
          <CheckCircle2 size={28} color={COLORS.success} />
          <Text style={styles.emptyTitle}>No incidents in this view</Text>
          <Text style={styles.emptySub}>Pull down to refresh or trigger one from the Map tab.</Text>
        </View>
      ) : (
        visible.map((inc) => {
          const isActive = inc.status === 'ACTIVE';
          const sev = Number(inc.severity) || 2;
          return (
            <View key={inc.id} style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.incTitle}>{friendlyIncidentName(inc)}</Text>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: isActive ? COLORS.dangerLight : COLORS.successLight },
                  ]}
                >
                  <Siren size={11} color={isActive ? COLORS.danger : COLORS.success} />
                  <Text
                    style={[
                      styles.statusText,
                      { color: isActive ? COLORS.danger : COLORS.success },
                    ]}
                  >
                    {inc.status}
                  </Text>
                </View>
              </View>

              <View style={styles.locRow}>
                <MapPin size={13} color={COLORS.textMuted} />
                <Text style={styles.locText}>{inc.location}</Text>
              </View>

              <View style={styles.metaRow}>
                <Text style={styles.metaText}>ID: {inc.id}</Text>
                <Text style={styles.metaText}>Severity: {sev >= 3 ? 'High' : sev === 2 ? 'Medium' : 'Low'}</Text>
                <Text style={styles.metaText}>{inc.time}</Text>
              </View>

              {isActive && (
                <View style={styles.actions}>
                  <TouchableOpacity
                    style={styles.ackBtn}
                    onPress={() => void acknowledgeIncident(inc.id)}
                  >
                    <Text style={styles.ackText}>Acknowledge</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.resBtn}
                    onPress={() => void resolveIncident(inc.id)}
                  >
                    <Text style={styles.resText}>Resolve</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })
      )}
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
  filterRow: { flexDirection: 'row', gap: 8 },
  filterBtn: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  filterBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  filterText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  filterTextActive: { color: '#FFFFFF' },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginTop: 10 },
  emptySub: { fontSize: 13, color: COLORS.textMuted, marginTop: 4, textAlign: 'center' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  incTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusText: { fontSize: 11, fontWeight: '800' },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  locText: { fontSize: 13, color: COLORS.textSecondary, flex: 1 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  metaText: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  ackBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  ackText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  resBtn: {
    flex: 1,
    backgroundColor: COLORS.successLight,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  resText: { color: COLORS.success, fontSize: 13, fontWeight: '700' },
});
