import { Facility, Incident } from '../types/api';

function deg2rad(deg: number): number {
  return deg * (Math.PI / 180);
}

/** Calculates Haversine geodesic distance in km between two lat/lng points. */
export function getDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) *
      Math.cos(deg2rad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestFacility(
  incident: Incident | null | undefined,
  facilities: Facility[],
  type: 'hospital' | 'fire_station'
): (Facility & { distance: number }) | null {
  if (!incident || !facilities.length) return null;
  const filtered = facilities.filter((f) => f.type === type);
  let nearest: (Facility & { distance: number }) | null = null;
  let minDist = Infinity;

  for (const f of filtered) {
    const dist = getDistanceKm(incident.lat, incident.lng, f.lat, f.lng);
    if (dist < minDist) {
      minDist = dist;
      nearest = { ...f, distance: dist };
    }
  }
  return nearest;
}

export function friendlyIncidentName(inc: Pick<Incident, 'id' | 'type'>): string {
  if (inc.type === 'ROAD_CLOSED') return 'Construction / Closure';
  const hash = Array.from(inc.id || '').reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return hash % 2 === 0 ? 'Car Crash' : 'Truck Crash';
}
