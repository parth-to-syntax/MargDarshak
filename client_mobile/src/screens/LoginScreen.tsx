import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Navigation, Server, ShieldCheck } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme/tokens';

export function LoginScreen() {
  const { signIn, apiUrl, updateApiUrl } = useAuth();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [backendInput, setBackendInput] = useState(apiUrl || 'https://');
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (apiUrl) setBackendInput(apiUrl);
  }, [apiUrl]);

  const handleLogin = async (u = username, p = password) => {
    setError('');
    setLoading(true);
    try {
      if (backendInput.trim()) {
        await updateApiUrl(backendInput.trim());
      }
      await signIn(u, p);
    } catch (err: any) {
      setError(err?.message || 'Login failed. Check credentials & backend URL.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.brandRow}>
          <View style={styles.logoBadge}>
            <Navigation size={24} color="#FFFFFF" />
          </View>
          <View>
            <Text style={styles.brandTitle}>MargDarshak</Text>
            <Text style={styles.brandSub}>Gandhinagar Traffic Command</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.eyebrow}>OPERATIONS LOGIN</Text>
          <Text style={styles.heading}>Access Traffic Co-Pilot</Text>
          <Text style={styles.subtext}>
            Sign in with your officer or admin credentials to monitor live segments, detours, and alerts.
          </Text>

          {!!error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <Text style={styles.label}>Username</Text>
          <TextInput
            style={styles.input}
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="admin"
            placeholderTextColor={COLORS.textMuted}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="••••••••"
            placeholderTextColor={COLORS.textMuted}
          />

          <TouchableOpacity
            style={styles.serverToggle}
            onPress={() => setShowServerConfig((v) => !v)}
          >
            <Server size={14} color={COLORS.primary} />
            <Text style={styles.serverToggleText}>
              {showServerConfig ? 'Hide Backend URL' : `Backend: ${apiUrl || 'Not set'}`}
            </Text>
          </TouchableOpacity>

          {showServerConfig && (
            <View style={styles.serverBox}>
              <Text style={styles.label}>Deployed Backend URL (HTTPS or LAN IP)</Text>
              <TextInput
                style={styles.input}
                value={backendInput}
                onChangeText={setBackendInput}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                placeholder="https://your-backend.onrender.com"
                placeholderTextColor={COLORS.textMuted}
              />
            </View>
          )}

          <TouchableOpacity
            style={[styles.primaryBtn, loading && styles.disabledBtn]}
            disabled={loading}
            onPress={() => void handleLogin()}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>Sign In</Text>
            )}
          </TouchableOpacity>

          <View style={styles.quickRow}>
            <TouchableOpacity
              style={styles.quickBtn}
              disabled={loading}
              onPress={() => {
                setUsername('admin');
                setPassword('admin123');
                void handleLogin('admin', 'admin123');
              }}
            >
              <ShieldCheck size={14} color={COLORS.primaryDark} />
              <Text style={styles.quickBtnText}>Demo Admin</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickBtn}
              disabled={loading}
              onPress={() => {
                setUsername('officer');
                setPassword('officer123');
                void handleLogin('officer', 'officer123');
              }}
            >
              <ShieldCheck size={14} color={COLORS.primaryDark} />
              <Text style={styles.quickBtnText}>Demo Officer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 22 },
  logoBadge: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: { fontSize: 24, fontWeight: '800', color: COLORS.text },
  brandSub: { fontSize: 13, fontWeight: '600', color: COLORS.textMuted },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 1.5, color: COLORS.primary },
  heading: { fontSize: 22, fontWeight: '700', color: COLORS.text, marginTop: 6 },
  subtext: { fontSize: 13, lineHeight: 19, color: COLORS.textSecondary, marginTop: 6, marginBottom: 14 },
  errorBox: {
    backgroundColor: COLORS.dangerLight,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorText: { fontSize: 13, fontWeight: '600', color: COLORS.danger },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary, marginTop: 10, marginBottom: 6 },
  input: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.text,
  },
  serverToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
  },
  serverToggleText: { fontSize: 12, fontWeight: '600', color: COLORS.primary },
  serverBox: { marginTop: 6 },
  primaryBtn: {
    marginTop: 18,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  disabledBtn: { opacity: 0.6 },
  primaryBtnText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  quickRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  quickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryLight,
    borderRadius: 10,
    paddingVertical: 10,
  },
  quickBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },
});
