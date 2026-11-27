export type UserRole = 'admin' | 'officer';

export interface User {
  id: number;
  username: string;
  email?: string;
  role: UserRole;
  display_name?: string;
  temporary_password?: string;
}

export interface RoadSegment {
  seg_id: string;
  street_name: string;
  speed: number;
  free_flow: number;
  free_flow_speed?: number;
  incident_type: 'CLEAR' | 'CONGESTION' | 'ACCIDENT' | 'ROAD_CLOSED' | string;
  severity: number;
  vehicle_count: number;
  direction?: string;
  lat: number;
  lng: number;
  s1lat?: number;
  s1lng?: number;
  s2lat?: number;
  s2lng?: number;
  seg_start_lat?: number;
  seg_start_lng?: number;
  seg_end_lat?: number;
  seg_end_lng?: number;
  color: string;
}

export interface FeedMetrics {
  total_vehicles: number;
  avg_speed: number;
  network_health: number;
  incident_count: number;
  congestion_count: number;
}

export interface FeedResponse {
  timestamp: string;
  ts_index?: number;
  reset_version?: number;
  segments: RoadSegment[];
  metrics: FeedMetrics;
}

export interface Incident {
  id: string;
  seg_id: string;
  location: string;
  direction?: string;
  type: 'ACCIDENT' | 'ROAD_CLOSED' | 'CONGESTION' | string;
  severity: number | string;
  speed?: number;
  time: string;
  status: 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED' | string;
  lat: number;
  lng: number;
  seg_start_lat?: number;
  seg_start_lng?: number;
  seg_end_lat?: number;
  seg_end_lng?: number;
  acknowledged_at?: string | null;
  resolved_at?: string | null;
  diversion_route?: [number, number][] | null;
}

export interface IncidentsResponse {
  active: Incident[];
  resolved: Incident[];
  total: number;
  avg_response: number;
}

export interface Facility {
  id: string;
  name: string;
  type: 'hospital' | 'fire_station';
  lat: number;
  lng: number;
  distance?: number;
}

export interface InsightsResponse {
  signal_retiming: string;
  diversion: string;
  narrative: string;
  alerts?: {
    vms: string;
    radio: string;
    social: string;
  };
  diversion_coords?: [number, number][];
  narrative_log?: string[];
  error?: string;
}

export interface DiversionRoute {
  road_names: string[];
  coords: [number, number][];
  travel_time_s: number;
  length_km: number;
  max_vc_ratio: number;
}

export interface PublishLogEntry {
  channel: 'VMS' | 'RADIO' | 'SOCIAL' | string;
  message: string;
  incident_id: string;
  tweet_id?: string | null;
  time: string;
  status?: string;
}

export interface RoadFeedItem {
  name: string;
  speed: number;
  freeFlow: number;
  color: string;
  inc: string;
}

export interface ChatMessage {
  role: 'user' | 'ai';
  text: string;
  ts: number;
}
