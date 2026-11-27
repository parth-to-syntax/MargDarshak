import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Navigation, User as UserIcon } from 'lucide-react-native';
import { COLORS } from '../theme/tokens';

interface BrandHeaderProps {
  title?: string;
  feedOnline: boolean;
  onProfilePress?: () => void;
  initials?: string;
}

export function BrandHeader({
  title = 'MargDarshak',
  feedOnline,
  onProfilePress,
  initials = 'OP',
}: BrandHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.left}>
        <View style={styles.logoBadge}>
          <Navigation size={18} color="#FFFFFF" />
        </View>
        <View>
          <Text style={styles.brand}>{title}</Text>
          <Text style={styles.city}>Gandhinagar Command</Text>
        </View>
      </View>

      <View style={styles.right}>
        <View style={[styles.statusPill, feedOnline ? styles.statusOnline : styles.statusOffline]}>
          <View
            style={[
              styles.dot,
              { backgroundColor: feedOnline ? COLORS.success : COLORS.danger },
            ]}
          />
          <Text
            style={[
              styles.statusText,
              { color: feedOnline ? COLORS.success : COLORS.danger },
            ]}
          >
            {feedOnline ? 'LIVE' : 'OFFLINE'}
          </Text>
        </View>

        {onProfilePress && (
          <TouchableOpacity style={styles.avatarBtn} onPress={onProfilePress} activeOpacity={0.8}>
            {initials ? (
              <Text style={styles.avatarText}>{initials}</Text>
            ) : (
              <UserIcon size={16} color={COLORS.text} />
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  city: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusOnline: {
    backgroundColor: COLORS.successLight,
  },
  statusOffline: {
    backgroundColor: COLORS.dangerLight,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  avatarBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
});
