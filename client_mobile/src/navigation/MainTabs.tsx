import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BarChart3, Bell, Map as MapIcon, Mic, Siren } from 'lucide-react-native';
import { BrandHeader } from '../components/BrandHeader';
import { ProfileModal } from '../components/ProfileModal';
import { useAuth } from '../context/AuthContext';
import { useFeed } from '../hooks/useFeed';
import { AlertsScreen } from '../screens/AlertsScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { IncidentsScreen } from '../screens/IncidentsScreen';
import { InsightsScreen } from '../screens/InsightsScreen';
import { RadioScreen } from '../screens/RadioScreen';
import { COLORS } from '../theme/tokens';

const Tab = createBottomTabNavigator();

export function MainTabs() {
  const { user } = useAuth();
  const feed = useFeed(Boolean(user));
  const [profileOpen, setProfileOpen] = useState(false);

  const initials = (user?.display_name || user?.username || 'OP')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <BrandHeader
        feedOnline={feed.feedOnline}
        initials={initials}
        onProfilePress={() => setProfileOpen(true)}
      />

      <View style={styles.tabsWrap}>
        <Tab.Navigator
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: COLORS.primary,
            tabBarInactiveTintColor: COLORS.textMuted,
            tabBarStyle: {
              backgroundColor: COLORS.surface,
              borderTopColor: COLORS.border,
            },
            tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
          }}
        >
          <Tab.Screen
            name="Dashboard"
            options={{
              tabBarIcon: ({ color, size }) => <MapIcon size={size} color={color} />,
            }}
          >
            {() => <DashboardScreen feed={feed} />}
          </Tab.Screen>

          <Tab.Screen
            name="Incidents"
            options={{
              tabBarBadge: feed.activeIncidents.length > 0 ? feed.activeIncidents.length : undefined,
              tabBarIcon: ({ color, size }) => <Siren size={size} color={color} />,
            }}
          >
            {() => <IncidentsScreen feed={feed} />}
          </Tab.Screen>

          <Tab.Screen
            name="Radio"
            options={{
              tabBarIcon: ({ color, size }) => <Mic size={size} color={color} />,
            }}
          >
            {() => <RadioScreen feed={feed} />}
          </Tab.Screen>

          <Tab.Screen
            name="Alerts"
            options={{
              tabBarIcon: ({ color, size }) => <Bell size={size} color={color} />,
            }}
          >
            {() => <AlertsScreen feed={feed} />}
          </Tab.Screen>

          <Tab.Screen
            name="Insights"
            options={{
              tabBarIcon: ({ color, size }) => <BarChart3 size={size} color={color} />,
            }}
          >
            {() => <InsightsScreen feed={feed} />}
          </Tab.Screen>
        </Tab.Navigator>
      </View>

      <ProfileModal visible={profileOpen} onClose={() => setProfileOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  tabsWrap: { flex: 1, backgroundColor: COLORS.bg },
});
