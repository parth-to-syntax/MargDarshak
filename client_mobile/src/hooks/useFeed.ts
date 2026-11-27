import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import { speedColor, WATCH_ROADS } from '../theme/tokens';
import { FeedMetrics, Incident, RoadFeedItem, RoadSegment } from '../types/api';

const INITIAL_METRICS: FeedMetrics = {
  total_vehicles: 0,
  avg_speed: 0,
  network_health: 100,
  incident_count: 0,
  congestion_count: 0,
};

export function useFeed(enabled = true) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [feedOnline, setFeedOnline] = useState(false);
  const [segments, setSegments] = useState<RoadSegment[]>([]);
  const [roadFeed, setRoadFeed] = useState<RoadFeedItem[]>([]);
  const [activeIncidents, setActiveIncidents] = useState<Incident[]>([]);
  const [resolvedIncidents, setResolvedIncidents] = useState<Incident[]>([]);
  const [totalIncidents, setTotalIncidents] = useState(0);
  const [currentTs, setCurrentTs] = useState('');
  const [metrics, setMetrics] = useState<FeedMetrics>(INITIAL_METRICS);
  const pollingRef = useRef(false);
  const missCountRef = useRef(0);

  const pollIncidents = useCallback(async () => {
    try {
      const data = await api.getIncidents();
      setActiveIncidents(data.active || []);
      setResolvedIncidents(data.resolved || []);
      setTotalIncidents(data.total || 0);
    } catch {
      // Keep last known incident snapshot on transient errors.
    }
  }, []);

  const pollFeed = useCallback(async () => {
    if (pollingRef.current) return;
    pollingRef.current = true;
    try {
      const data = await api.getFeed();
      const mapped = (data.segments || []).map((seg) => ({
        ...seg,
        seg_start_lat: seg.s1lat ?? seg.seg_start_lat,
        seg_start_lng: seg.s1lng ?? seg.seg_start_lng,
        seg_end_lat: seg.s2lat ?? seg.seg_end_lat,
        seg_end_lng: seg.s2lng ?? seg.seg_end_lng,
      }));
      setSegments(mapped);
      setCurrentTs(data.timestamp || '');
      if (data.metrics) setMetrics(data.metrics);
      setIsLoaded(true);
      missCountRef.current = 0;
      setFeedOnline(true);

      const summary = WATCH_ROADS.map((roadName) => {
        const matches = mapped.filter((s) => s.street_name === roadName);
        if (!matches.length) return null;
        const avg = Math.round(
          matches.reduce((sum, s) => sum + Number(s.speed || 0), 0) / matches.length
        );
        const ff = Number(matches[0].free_flow || matches[0].free_flow_speed || 1);
        const inc =
          matches.find((s) => s.incident_type === 'ACCIDENT' || s.incident_type === 'ROAD_CLOSED')
            ?.incident_type ||
          (matches.find((s) => s.incident_type === 'CONGESTION') ? 'CONGESTION' : 'CLEAR');
        return { name: roadName, speed: avg, freeFlow: ff, color: speedColor(avg, ff), inc };
      }).filter((item): item is RoadFeedItem => Boolean(item));

      setRoadFeed(summary);
    } catch {
      missCountRef.current += 1;
      if (missCountRef.current >= 3) setFeedOnline(false);
    } finally {
      pollingRef.current = false;
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([pollFeed(), pollIncidents()]);
  }, [pollFeed, pollIncidents]);

  const acknowledgeIncident = useCallback(
    async (id: string) => {
      await api.acknowledgeIncident(id);
      await pollIncidents();
    },
    [pollIncidents]
  );

  const resolveIncident = useCallback(
    async (id: string) => {
      await api.resolveIncident(id);
      await refreshAll();
    },
    [refreshAll]
  );

  useEffect(() => {
    if (!enabled) return;
    void refreshAll();
    const feedTimer = setInterval(pollFeed, 4000);
    const incTimer = setInterval(pollIncidents, 3000);
    return () => {
      clearInterval(feedTimer);
      clearInterval(incTimer);
    };
  }, [enabled, pollFeed, pollIncidents, refreshAll]);

  return {
    isLoaded,
    feedOnline,
    segments,
    roadFeed,
    activeIncidents,
    resolvedIncidents,
    primaryIncident: activeIncidents[0] || null,
    totalIncidents,
    currentTs,
    metrics,
    refreshAll,
    pollIncidents,
    acknowledgeIncident,
    resolveIncident,
  };
}
