import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LogOut, Plus, Server, Trash2, Users, X } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { COLORS } from '../theme/tokens';
import { User } from '../types/api';

interface ProfileModalProps {
  visible: boolean;
  onClose: () => void;
}

export function ProfileModal({ visible, onClose }: ProfileModalProps) {
  const { user, apiUrl, updateApiUrl, signOut } = useAuth();
  const [tab, setTab] = useState<'profile' | 'users'>('profile');
  const [urlInput, setUrlInput] = useState(apiUrl);
  const [users, setUsers] = useState<User[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<'officer' | 'admin'>('officer');
  const [message, setMessage] = useState('');

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    setUrlInput(apiUrl);
  }, [apiUrl, visible]);

  useEffect(() => {
    if (!visible || !isAdmin || tab !== 'users') return;
    setLoadingUsers(true);
    api
      .listUsers(1, '')
      .then((res) => setUsers(res.users || []))
      .catch((err) => setMessage(err?.message || 'Failed to load users'))
      .finally(() => setLoadingUsers(false));
  }, [visible, isAdmin, tab]);

  const handleSaveUrl = async () => {
    const saved = await updateApiUrl(urlInput);
    setMessage(`Saved backend: ${saved}`);
  };

  const handleCreateUser = async () => {
    if (!newUsername.trim() || !newEmail.trim()) return;
    setMessage('');
    try {
      const res = await api.createUser({
        username: newUsername.trim(),
        email: newEmail.trim(),
        role: newRole,
        send_email: false,
      });
      setUsers((prev) => [res.user, ...prev]);
      setMessage(
        `Created ${res.user.username}${
          res.user.temporary_password ? ` (temp pass: ${res.user.temporary_password})` : ''
        }`
      );
      setNewUsername('');
      setNewEmail('');
    } catch (err: any) {
      setMessage(err?.message || 'Failed to create user');
    }
  };

  const handleDeleteUser = (u: User) => {
    Alert.alert('Delete User', `Remove ${u.username}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteUser(u.id);
            setUsers((prev) => prev.filter((item) => item.id !== u.id));
          } catch (err: any) {
            setMessage(err?.message || 'Failed to delete user');
          }
        },
      },
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.root}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Operator & Settings</Text>
          <TouchableOpacity onPress={onClose}>
            <X size={20} color={COLORS.text} />
          </TouchableOpacity>
        </View>

        {isAdmin && (
          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tabBtn, tab === 'profile' && styles.tabBtnActive]}
              onPress={() => setTab('profile')}
            >
              <Text style={[styles.tabText, tab === 'profile' && styles.tabTextActive]}>Profile</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabBtn, tab === 'users' && styles.tabBtnActive]}
              onPress={() => setTab('users')}
            >
              <Users size={14} color={tab === 'users' ? '#FFFFFF' : COLORS.textSecondary} />
              <Text style={[styles.tabText, tab === 'users' && styles.tabTextActive]}>Manage Users</Text>
            </TouchableOpacity>
          </View>
        )}

        <ScrollView contentContainerStyle={styles.content}>
          {!!message && (
            <View style={styles.msgBox}>
              <Text style={styles.msgText}>{message}</Text>
            </View>
          )}

          {tab === 'profile' ? (
            <>
              <View style={styles.card}>
                <Text style={styles.userName}>{user?.display_name || user?.username || 'Officer'}</Text>
                <Text style={styles.userEmail}>{user?.email || 'ops@margdarshak.city'}</Text>
                <View style={styles.rolePill}>
                  <Text style={styles.roleText}>{(user?.role || 'officer').toUpperCase()}</Text>
                </View>
              </View>

              <View style={styles.card}>
                <View style={styles.rowIcon}>
                  <Server size={15} color={COLORS.primary} />
                  <Text style={styles.cardTitle}>Backend API URL</Text>
                </View>
                <TextInput
                  style={styles.input}
                  value={urlInput}
                  onChangeText={setUrlInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  placeholder="https://your-backend.onrender.com"
                />
                <TouchableOpacity style={styles.saveBtn} onPress={() => void handleSaveUrl()}>
                  <Text style={styles.saveBtnText}>Save Backend URL</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.logoutBtn}
                onPress={async () => {
                  onClose();
                  await signOut();
                }}
              >
                <LogOut size={16} color={COLORS.danger} />
                <Text style={styles.logoutText}>Log Out</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Create Account</Text>
                <TextInput
                  style={styles.input}
                  value={newUsername}
                  onChangeText={setNewUsername}
                  placeholder="Username"
                  autoCapitalize="none"
                />
                <TextInput
                  style={styles.input}
                  value={newEmail}
                  onChangeText={setNewEmail}
                  placeholder="Email"
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
                <View style={styles.roleSwitch}>
                  {(['officer', 'admin'] as const).map((r) => (
                    <TouchableOpacity
                      key={r}
                      style={[styles.roleOption, newRole === r && styles.roleOptionActive]}
                      onPress={() => setNewRole(r)}
                    >
                      <Text style={[styles.roleOptText, newRole === r && styles.roleOptTextActive]}>
                        {r.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TouchableOpacity style={styles.saveBtn} onPress={() => void handleCreateUser()}>
                  <Plus size={15} color="#FFFFFF" />
                  <Text style={styles.saveBtnText}>Create User</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>Users</Text>
                {loadingUsers ? (
                  <ActivityIndicator color={COLORS.primary} style={{ marginTop: 12 }} />
                ) : (
                  users.map((u) => (
                    <View key={u.id} style={styles.userRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowName}>{u.username}</Text>
                        <Text style={styles.rowSub}>
                          {u.email || 'no-email'} · {u.role}
                        </Text>
                      </View>
                      {u.username !== user?.username && (
                        <TouchableOpacity onPress={() => handleDeleteUser(u)}>
                          <Trash2 size={16} color={COLORS.danger} />
                        </TouchableOpacity>
                      )}
                    </View>
                  ))
                )}
              </View>
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  tabRow: { flexDirection: 'row', gap: 8, padding: 14, paddingBottom: 0 },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  tabText: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
  tabTextActive: { color: '#FFFFFF' },
  content: { padding: 14, gap: 12, paddingBottom: 32 },
  msgBox: { backgroundColor: COLORS.infoLight, borderRadius: 10, padding: 10 },
  msgText: { fontSize: 12, fontWeight: '600', color: COLORS.info },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  userName: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  userEmail: { fontSize: 13, color: COLORS.textSecondary, marginTop: 3 },
  rolePill: {
    alignSelf: 'flex-start',
    marginTop: 8,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  roleText: { fontSize: 11, fontWeight: '800', color: COLORS.primaryDark },
  rowIcon: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  input: {
    marginTop: 10,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
  },
  saveBtn: {
    marginTop: 10,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  logoutBtn: {
    backgroundColor: COLORS.dangerLight,
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: { color: COLORS.danger, fontSize: 15, fontWeight: '800' },
  roleSwitch: { flexDirection: 'row', gap: 8, marginTop: 10 },
  roleOption: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  roleOptionActive: { backgroundColor: COLORS.primaryLight, borderColor: COLORS.primary },
  roleOptText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  roleOptTextActive: { color: COLORS.primaryDark },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceMuted,
    marginTop: 6,
  },
  rowName: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  rowSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
});
