import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { AlertTriangle, Flame, HeartPulse, MessageSquare, Route, Siren } from 'lucide-react-native';
import { TrafficMap } from '../components/TrafficMap';
import { CopilotChatModal } from '../components/CopilotChatModal';
import { api } from '../services/api';
import { COLORS } from '../theme/tokens';
import { DiversionRoute, Facility, InsightsResponse, RoadSegment } from '../types/api';
import { findNearestFacility, friendlyIncidentName } from '../utils/geo';
import { useFeed } from '../hooks/useFeed';
import { triggerHaptic } from '../utils/haptics';

const FALLBACK_FACILITIES: Facility[] = [
  { id: 'hosp_001', name: 'Civil Hospital (Sector 12)', type: 'hospital', lat: 23.226, lng: 72.645 },
  { id: 'hosp_002', name: 'Aashka Hospital (Sargasan)', type: 'hospital', lat: 23.19, lng: 72.605 },
  { id: 'hosp_003', name: 'Apollo Hospital (Bhat)', type: 'hospital', lat: 23.102, lng: 72.628 },
  { id: 'fire_001', name: 'Gandhinagar Fire Station (Sector 17)', type: 'fire_station', lat: 23.232, lng: 72.65 },
  { id: 'fire_002', name: 'Fire Station (Sector 21)', type: 'fire_station', lat: 23.245, lng: 72.637 },
];

export function DashboardScreen({ feed }: { feed: ReturnType<typeof useFeed> }) {
  const { segments, activeIncidents, primaryIncident, metrics, refreshAll, acknowledgeIncident, resolveIncident } =
    feed;

  const [facilities, setFacilities] = useState<Facility[]>(FALLBACK_FACILITIES);
  const [insights, setInsights] = useState<InsightsResponse | null>(null);
  const [routes, setRoutes] = useState<DiversionRoute[]>([]);
  const [selectedRouteIdx, setSelectedRouteIdx] = useState(0);
  const [chatOpen, setChatOpen] = useState(false);
  const [pendingSeg, setPendingSeg] = useState<RoadSegment | null>(null);
  const [triggerType, setTriggerType] = useState<'ACCIDENT' | 'ROAD_CLOSED'>('ACCIDENT');
  const [triggerSev, setTriggerSev] = useState(3);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    api
      .getFacilities()
      .then((data) => {
        if (Array.isArray(data) && data.length) setFacilities(data);
      })
      .catch(() => setFacilities(FALLBACK_FACILITIES));
  }, []);

  useEffect(() => {
    if (!primaryIncident?.id) {
      setInsights(null);
      setRoutes([]);
      return;
    }

    let cancelled = false;
    const loadIncidentIntel = async () => {
      try {
        const [insData, divData] = await Promise.all([
          api.getInsights(primaryIncident.id),
          api.getDiversions(primaryIncident.id),
        ]);
        if (!cancelled) {
          setInsights(insData);
          setRoutes(divData.routes || []);
          setSelectedRouteIdx(0);
        }
      } catch {
        // Keep last loaded AI intel.
      }
    };

    void loadIncidentIntel();
    const timer = setInterval(loadIncidentIntel, 8000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [primaryIncident?.id]);

  const nearestHospital = useMemo(
    () => findNearestFacility(primaryIncident, facilities, 'hospital'),
    [primaryIncident, facilities]
  );
  const nearestFire = useMemo(
    () => findNearestFacility(primaryIncident, facilities, 'fire_station'),
    [primaryIncident, facilities]
  );

  const topCongested = useMemo(() => {
    const byRoad: Record<string, RoadSegment> = {};
    for (const seg of segments) {
      if (!seg.street_name) continue;
      if (!byRoad[seg.street_name] || seg.speed < byRoad[seg.street_name].speed) {
        byRoad[seg.street_name] = seg;
      }
    }
    return Object.values(byRoad)
      .sort((a, b) => a.speed - b.speed)
      .slice(0, 6);
  }, [segments]);

  const activeDiversionCoords = useMemo(() => {
    const selected = routes[selectedRouteIdx]?.coords;
    if (selected?.length) return selected;
    return insights?.diversion_coords || [];
  }, [routes, selectedRouteIdx, insights]);

  const handleConfirmTrigger = async () => {
    if (!pendingSeg) return;
    setSubmitting(true);
    try {
      await api.triggerIncident({
        seg_id: pendingSeg.seg_id,
        lat: pendingSeg.lat,
        lng: pendingSeg.lng,
        street_name: pendingSeg.street_name,
        seg_start_lat: pendingSeg.seg_start_lat ?? pendingSeg.s1lat ?? pendingSeg.lat,
        seg_start_lng: pendingSeg.seg_start_lng ?? pendingSeg.s1lng ?? pendingSeg.lng,
        seg_end_lat: pendingSeg.seg_end_lat ?? pendingSeg.s2lat ?? pendingSeg.lat,
        seg_end_lng: pendingSeg.seg_end_lng ?? pendingSeg.s2lng ?? pendingSeg.lng,
        incident_type: triggerType,
        severity: triggerSev,
      });
      setPendingSeg(null);
      await refreshAll();
    } catch (err: any) {
      Alert.alert('Cannot Trigger Incident', err?.message || 'Segment already has an active incident.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView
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
            <Text style={styles.kpiLabel}>HEALTH</Text>
            <Text style={[styles.kpiVal, { color: COLORS.success }]}>
              {Math.round(metrics.network_health)}%
            </Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>AVG SPEED</Text>
            <Text style={styles.kpiVal}>{Math.round(metrics.avg_speed)} km/h</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>ACTIVE INC</Text>
            <Text style={[styles.kpiVal, { color: activeIncidents.length ? COLORS.danger : COLORS.text }]}>
              {activeIncidents.length}
            </Text>
          </View>
        </View>

        <TrafficMap
          segments={segments}
          incidents={activeIncidents}
          facilities={facilities}
          diversionCoords={activeDiversionCoords}
          onSegmentPress={(seg) => {
            triggerHaptic('medium');
            setPendingSeg(seg);
          }}
          height={290}
        />
        <Text style={styles.mapHint}>Tap any road segment on the map to simulate an incident.</Text>

        {primaryIncident ? (
          <View style={styles.card}>
            <View style={styles.badgeRow}>
              <View style={styles.activeBadge}>
                <Siren size={12} color={COLORS.danger} />
                <Text style={styles.activeBadgeText}>ACTIVE · {primaryIncident.id}</Text>
              </View>
              <Text style={styles.timeText}>{primaryIncident.time}</Text>
            </View>
            <Text style={styles.incTitle}>{friendlyIncidentName(primaryIncident)}</Text>
            <Text style={styles.incLocation}>{primaryIncident.location}</Text>

            <View style={styles.facilityBox}>
              {nearestHospital && (
                <View style={styles.facilityRow}>
                  <HeartPulse size={14} color={COLORS.success} />
                  <Text style={styles.facilityName}>{nearestHospital.name}</Text>
                  <Text style={styles.facilityDist}>{nearestHospital.distance.toFixed(1)} km</Text>
                </View>
              )}
              {nearestFire && (
                <View style={styles.facilityRow}>
                  <Flame size={14} color={COLORS.primary} />
                  <Text style={styles.facilityName}>{nearestFire.name}</Text>
                  <Text style={styles.facilityDist}>{nearestFire.distance.toFixed(1)} km</Text>
                </View>
              )}
            </View>

            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.ackBtn}
                onPress={() => void acknowledgeIncident(primaryIncident.id)}
              >
                <Text style={styles.ackBtnText}>Acknowledge</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.resolveBtn}
                onPress={() => void resolveIncident(primaryIncident.id)}
              >
                <Text style={styles.resolveBtnText}>Resolve</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>No Active Incidents</Text>
            <Text style={styles.subText}>Monitoring Gandhinagar segments. Tap a road above to test.</Text>
          </View>
        )}

        {routes.length > 0 && (
          <View style={styles.card}>
            <View style={styles.sectionHeader}>
              <Route size={16} color={COLORS.diversion} />
              <Text style={styles.cardTitle}>Diversion Routes ({routes.length})</Text>
            </View>
            {routes.map((r, idx) => {
              const selected = idx === selectedRouteIdx;
              return (
                <TouchableOpacity
                  key={idx}
                  style={[styles.routeItem, selected && styles.routeItemActive]}
                  onPress={() => {
                    triggerHaptic('light');
                    setSelectedRouteIdx(idx);
                  }}
                >
                  <Text style={styles.routeRoads}>
                    #{idx + 1}: {(r.road_names || []).slice(0, 4).join(' → ') || 'Calculated Detour'}
                  </Text>
                  <Text style={styles.routeMeta}>
                    {r.length_km.toFixed(1)} km · ~{Math.round(r.travel_time_s / 60)} min
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {insights && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>AI Co-Pilot Guidance</Text>
            <Text style={styles.intelHeading}>Signal Retiming</Text>
            <Text style={styles.intelBody}>{insights.signal_retiming}</Text>
            <Text style={styles.intelHeading}>Diversion Plan</Text>
            <Text style={styles.intelBody}>{insights.diversion}</Text>
            <Text style={styles.intelHeading}>Narrative</Text>
            <Text style={styles.intelBody}>{insights.narrative}</Text>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Top Congested Roads</Text>
          {topCongested.map((seg) => {
            const label = seg.speed < 20 ? 'Severe' : seg.speed <= 40 ? 'Moderate' : 'Light';
            const color = seg.speed < 20 ? COLORS.danger : seg.speed <= 40 ? COLORS.primary : COLORS.success;
            return (
              <TouchableOpacity
                key={seg.seg_id}
                style={styles.roadRow}
                onPress={() => setPendingSeg(seg)}
              >
                <View style={[styles.roadDot, { backgroundColor: color }]} />
                <Text style={styles.roadName} numberOfLines={1}>
                  {seg.street_name}
                </Text>
                <Text style={[styles.roadSpeed, { color }]}>
                  {seg.speed} km/h · {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <TouchableOpacity style={styles.fab} onPress={() => setChatOpen(true)} activeOpacity={0.85}>
        <MessageSquare size={22} color="#FFFFFF" />
      </TouchableOpacity>

      <CopilotChatModal visible={chatOpen} onClose={() => setChatOpen(false)} />

      <Modal visible={Boolean(pendingSeg)} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.sectionHeader}>
              <AlertTriangle size={18} color={COLORS.primary} />
              <Text style={styles.cardTitle}>Trigger Incident</Text>
            </View>
            <Text style={styles.incLocation}>{pendingSeg?.street_name}</Text>

            <Text style={styles.label}>Type</Text>
            <View style={styles.pillRow}>
              {(['ACCIDENT', 'ROAD_CLOSED'] as const).map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.pillBtn, triggerType === t && styles.pillBtnActive]}
                  onPress={() => setTriggerType(t)}
                >
                  <Text style={[styles.pillText, triggerType === t && styles.pillTextActive]}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Severity</Text>
            <View style={styles.pillRow}>
              {[1, 2, 3].map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[styles.pillBtn, triggerSev === s && styles.pillBtnActive]}
                  onPress={() => setTriggerSev(s)}
                >
                  <Text style={[styles.pillText, triggerSev === s && styles.pillTextActive]}>
                    Sev {s}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.actionRow}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setPendingSeg(null)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.ackBtn}
                disabled={submitting}
                onPress={() => void handleConfirmTrigger()}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.ackBtnText}>Trigger</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 14, gap: 12, paddingBottom: 88 },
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
  kpiVal: { fontSize: 18, fontWeight: '800', color: COLORS.text, marginTop: 4 },
  mapHint: { fontSize: 11, color: COLORS.textMuted, textAlign: 'center' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  subText: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },
  badgeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.dangerLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  activeBadgeText: { fontSize: 11, fontWeight: '800', color: COLORS.danger },
  timeText: { fontSize: 12, color: COLORS.textMuted, fontWeight: '600' },
  incTitle: { fontSize: 19, fontWeight: '800', color: COLORS.danger, marginTop: 8 },
  incLocation: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginTop: 2 },
  facilityBox: {
    marginTop: 10,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },
  facilityRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  facilityName: { flex: 1, fontSize: 12, color: COLORS.textSecondary },
  facilityDist: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  ackBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  ackBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  resolveBtn: {
    flex: 1,
    backgroundColor: COLORS.successLight,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  resolveBtnText: { color: COLORS.success, fontSize: 13, fontWeight: '700' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  routeItem: {
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 6,
  },
  routeItemActive: { borderColor: COLORS.diversion, backgroundColor: COLORS.diversionLight },
  routeRoads: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  routeMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 3 },
  intelHeading: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark, marginTop: 10 },
  intelBody: { fontSize: 13, lineHeight: 19, color: COLORS.textSecondary, marginTop: 2 },
  roadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceMuted,
  },
  roadDot: { width: 9, height: 9, borderRadius: 5 },
  roadName: { flex: 1, fontSize: 13, fontWeight: '600', color: COLORS.text },
  roadSpeed: { fontSize: 12, fontWeight: '700' },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 18,
  },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted, marginTop: 12 },
  pillRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  pillBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  pillBtnActive: { backgroundColor: COLORS.primaryLight, borderColor: COLORS.primary },
  pillText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  pillTextActive: { color: COLORS.primaryDark },
  cancelBtn: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.text },
});
