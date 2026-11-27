import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ChatMessage, User } from '../types/api';

const TOKEN_KEY = 'MARGDARSHAK_SESSION_TOKEN';
const API_URL_KEY = 'MARGDARSHAK_API_BASE_URL';
const USER_KEY = 'MARGDARSHAK_USER';
const CHAT_KEY = 'MARGDARSHAK_CHAT_HISTORY';

const DEFAULT_API_URL =
  (process.env.EXPO_PUBLIC_API_URL || '').trim() || 'http://192.168.29.122:8000';

let cachedApiUrl: string | null = null;
let cachedToken: string | null = null;

export function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

export async function getApiBaseUrl(): Promise<string> {
  if (cachedApiUrl) return cachedApiUrl;
  try {
    const stored = await AsyncStorage.getItem(API_URL_KEY);
    cachedApiUrl = stored ? normalizeBaseUrl(stored) : normalizeBaseUrl(DEFAULT_API_URL);
    return cachedApiUrl;
  } catch {
    return normalizeBaseUrl(DEFAULT_API_URL);
  }
}

export async function setApiBaseUrl(url: string): Promise<string> {
  const normalized = normalizeBaseUrl(url) || normalizeBaseUrl(DEFAULT_API_URL);
  cachedApiUrl = normalized;
  await AsyncStorage.setItem(API_URL_KEY, normalized);
  return normalized;
}

export async function getSessionToken(): Promise<string | null> {
  if (cachedToken) return cachedToken;
  try {
    cachedToken = await SecureStore.getItemAsync(TOKEN_KEY);
    return cachedToken;
  } catch {
    return null;
  }
}

export async function setSessionToken(token: string | null): Promise<void> {
  cachedToken = token;
  if (token) {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  } else {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  }
}

export async function getStoredUser(): Promise<User | null> {
  try {
    const raw = await AsyncStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export async function setStoredUser(user: User | null): Promise<void> {
  if (user) {
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
  } else {
    await AsyncStorage.removeItem(USER_KEY);
  }
}

export async function getChatHistory(): Promise<ChatMessage[]> {
  try {
    const raw = await AsyncStorage.getItem(CHAT_KEY);
    return raw ? (JSON.parse(raw) as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

export async function saveChatHistory(messages: ChatMessage[]): Promise<void> {
  await AsyncStorage.setItem(CHAT_KEY, JSON.stringify(messages.slice(-50)));
}
