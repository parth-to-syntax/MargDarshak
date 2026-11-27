export const COLORS = {
  bg: '#FAF7F2',
  surface: '#FFFFFF',
  surfaceMuted: '#F5F2EB',
  border: '#E7E2D8',
  text: '#1C1917',
  textSecondary: '#57534E',
  textMuted: '#78716C',
  primary: '#EA580C',
  primaryLight: '#FFEDD5',
  primaryDark: '#C2410C',
  danger: '#DC2626',
  dangerLight: '#FEE2E2',
  success: '#16A34A',
  successLight: '#DCFCE7',
  warning: '#D97706',
  warningLight: '#FEF3C7',
  info: '#2563EB',
  infoLight: '#DBEAFE',
  diversion: '#EC4899',
  diversionLight: '#FCE7F3',
} as const;

export const GANDHINAGAR_REGION = {
  latitude: 23.2156,
  longitude: 72.6369,
  latitudeDelta: 0.08,
  longitudeDelta: 0.08,
};

export const WATCH_ROADS = [
  'GH Road',
  'CH Road',
  'Road 3',
  'KH Road',
  'G Road',
  'Ka Road',
  'Gandhinagar Bypass Road',
  'Road 2',
] as const;

export function speedColor(speed: number, freeFlow: number): string {
  const ratio = freeFlow > 0 ? speed / freeFlow : 1;
  if (ratio >= 0.85) return '#00AA00';
  if (ratio >= 0.65) return '#7DC900';
  if (ratio >= 0.45) return '#FFA500';
  if (ratio >= 0.25) return '#FF4500';
  return '#CC0000';
}
