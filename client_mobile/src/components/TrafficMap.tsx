import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { COLORS, GANDHINAGAR_REGION } from '../theme/tokens';
import { Facility, Incident, RoadSegment } from '../types/api';

interface TrafficMapProps {
  segments: RoadSegment[];
  incidents: Incident[];
  facilities: Facility[];
  diversionCoords?: [number, number][];
  onSegmentPress?: (segment: RoadSegment) => void;
  onIncidentPress?: (incident: Incident) => void;
  height?: number;
}

export function TrafficMap({
  segments,
  incidents,
  facilities,
  diversionCoords = [],
  onSegmentPress,
  onIncidentPress,
  height = 300,
}: TrafficMapProps) {
  const diversionLine = useMemo(
    () =>
      (diversionCoords || [])
        .filter((pt) => Array.isArray(pt) && pt.length >= 2)
        .map(([latitude, longitude]) => ({ latitude, longitude })),
    [diversionCoords]
  );

  return (
    <View style={[styles.wrap, { height }]}>
      <MapView
        style={styles.map}
        initialRegion={GANDHINAGAR_REGION}
        showsUserLocation={false}
        showsCompass
      >
        {segments.map((seg) => {
          const sLat = seg.seg_start_lat ?? seg.s1lat;
          const sLng = seg.seg_start_lng ?? seg.s1lng;
          const eLat = seg.seg_end_lat ?? seg.s2lat;
          const eLng = seg.seg_end_lng ?? seg.s2lng;
          if (!sLat || !sLng || !eLat || !eLng) return null;

          const isIncident =
            seg.incident_type === 'ACCIDENT' || seg.incident_type === 'ROAD_CLOSED';
          return (
            <Polyline
              key={seg.seg_id}
              coordinates={[
                { latitude: sLat, longitude: sLng },
                { latitude: eLat, longitude: eLng },
              ]}
              strokeColor={seg.color || COLORS.success}
              strokeWidth={isIncident ? 6 : 3.5}
              tappable
              onPress={() => onSegmentPress?.(seg)}
            />
          );
        })}

        {diversionLine.length > 1 && (
          <Polyline
            coordinates={diversionLine}
            strokeColor={COLORS.diversion}
            strokeWidth={4.5}
            lineDashPattern={[8, 6]}
          />
        )}

        {incidents.map((inc) => (
          <Marker
            key={inc.id}
            coordinate={{ latitude: inc.lat, longitude: inc.lng }}
            title={`${inc.type} · ${inc.location}`}
            description={`Severity ${inc.severity} · ${inc.status}`}
            pinColor={COLORS.danger}
            onPress={() => onIncidentPress?.(inc)}
          />
        ))}

        {facilities.map((fac) => (
          <Marker
            key={fac.id}
            coordinate={{ latitude: fac.lat, longitude: fac.lng }}
            title={fac.name}
            description={fac.type === 'hospital' ? 'Emergency Hospital' : 'Fire Station'}
            pinColor={fac.type === 'hospital' ? COLORS.info : COLORS.warning}
          />
        ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  map: {
    flex: 1,
  },
});
