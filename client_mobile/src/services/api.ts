import {
  DiversionRoute,
  Facility,
  FeedResponse,
  IncidentsResponse,
  InsightsResponse,
  PublishLogEntry,
  User,
} from '../types/api';
import { getApiBaseUrl, getSessionToken, setSessionToken, setStoredUser } from './storage';

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { timeoutMs?: number; skipAuthCheck?: boolean } = {}
): Promise<T> {
  const { timeoutMs = 12000, skipAuthCheck = false, headers: customHeaders, ...rest } = options;
  const baseUrl = await getApiBaseUrl();
  const token = await getSessionToken();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {
    ...(customHeaders as Record<string, string>),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      ...rest,
      headers,
      signal: controller.signal,
    });

    const text = await res.text();
    let data: any = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { detail: text };
    }

    if (res.status === 401 && !skipAuthCheck) {
      await setSessionToken(null);
      await setStoredUser(null);
      unauthorizedListeners.forEach((cb) => cb());
    }

    if (!res.ok) {
      const detail = typeof data?.detail === 'string' ? data.detail : data?.detail?.message;
      throw new ApiError(detail || data?.error || `HTTP ${res.status}`, res.status);
    }

    return data as T;
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new ApiError('Request timed out. Check backend URL & network.', 408);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  health: () => request<{ status: string; total_timestamps?: number }>('/health', { timeoutMs: 2500, skipAuthCheck: true }),

  login: (username: string, password: string) =>
    request<{ ok: boolean; user: User; token: string }>('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
      skipAuthCheck: true,
    }),

  logout: () =>
    request<{ ok: boolean }>('/logout', { method: 'POST', skipAuthCheck: true }),

  me: () => request<{ ok: boolean; user: User | null }>('/me', { timeoutMs: 4000 }),

  getFeed: () => request<FeedResponse>('/feed', { timeoutMs: 6000 }),

  getIncidents: () => request<IncidentsResponse>('/incidents', { timeoutMs: 5000 }),

  acknowledgeIncident: (id: string) =>
    request<{ ok: boolean }>(`/incident/acknowledge/${encodeURIComponent(id)}`, { method: 'POST' }),

  resolveIncident: (id: string) =>
    request<{ ok: boolean }>(`/incident/resolve/${encodeURIComponent(id)}`, { method: 'POST' }),

  getIncidentLogs: () => request<{ logs: string[] }>('/incident/logs'),

  triggerIncident: (payload: {
    seg_id: string;
    lat: number;
    lng: number;
    street_name: string;
    seg_start_lat: number;
    seg_start_lng: number;
    seg_end_lat: number;
    seg_end_lng: number;
    incident_type: string;
    severity: number;
  }) =>
    request('/incident/trigger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  submitVoiceText: (text: string, channel: string) =>
    request<{ id?: string; error?: string; location?: string; type?: string }>('/incident/voice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, channel }),
      timeoutMs: 20000,
    }),

  submitVoiceAudio: async (fileUri: string, channel: string, mimeType = 'audio/m4a') => {
    const form = new FormData();
    form.append('audio', {
      uri: fileUri,
      name: `dispatch_${channel}.m4a`,
      type: mimeType,
    } as any);
    form.append('channel', channel);

    return request<{ id?: string; transcript?: string; error?: string }>('/incident/voice-audio', {
      method: 'POST',
      body: form,
      timeoutMs: 30000,
    });
  },

  getInsights: (incidentId: string) =>
    request<InsightsResponse>(`/insights/${encodeURIComponent(incidentId)}`),

  getDiversions: (incidentId: string) =>
    request<{ routes: DiversionRoute[] }>(`/diversion/${encodeURIComponent(incidentId)}`, { timeoutMs: 15000 }),

  getDebugLog: (incidentId?: string) =>
    request<{ incident_id: string | null; log: string[]; line_count: number }>(
      incidentId ? `/debug/log?incident_id=${encodeURIComponent(incidentId)}` : '/debug/log'
    ),

  chat: (message: string) =>
    request<{ reply: string }>('/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
      timeoutMs: 25000,
    }),

  publishAlert: (channel: string, message: string, incidentId = '') =>
    request<{ ok: boolean; tweet_id?: string | null }>('/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel, message, incident_id: incidentId }),
    }),

  getPublishLog: () => request<PublishLogEntry[]>('/publish_log'),

  getFacilities: () => request<Facility[]>('/facilities', { timeoutMs: 3500 }),

  ragQuery: (q: string, topK = 2) =>
    request<{ query: string; count: number; matches: any[] }>(
      `/rag/query?q=${encodeURIComponent(q)}&top_k=${topK}`
    ),

  listUsers: (page = 1, search = '') =>
    request<{ users: User[]; total_pages: number }>(
      `/admin/users?page=${page}&search=${encodeURIComponent(search)}`
    ),

  createUser: (payload: { username: string; email: string; role: string; send_email: boolean }) =>
    request<{ user: User }>('/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  deleteUser: (userId: number) =>
    request<{ ok: boolean }>(`/admin/users/${userId}`, { method: 'DELETE' }),
};
