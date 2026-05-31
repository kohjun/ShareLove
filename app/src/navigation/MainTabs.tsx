// 인증·온보딩 완료 후 메인 — 하단 탭(디스커버/매칭/프로필). 진입 시 위치·푸시 등록.

import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';

import { DiscoveryScreen } from '../screens/DiscoveryScreen';
import { MatchesStack } from './MatchesStack';
import { ProfileScreen } from '../screens/ProfileScreen';
import { registerForPushAsync } from '../services/notifications';
import { startLocationTracking } from '../services/locationTracking';
import { colors } from '../theme/theme';
import type { MainTabParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();

const ICONS: Record<keyof MainTabParamList, keyof typeof Ionicons.glyphMap> = {
  Discovery: 'flame',
  Matches: 'heart',
  Profile: 'person',
};

export function MainTabs(): JSX.Element {
  useEffect(() => {
    void startLocationTracking();
    void registerForPushAsync();
  }, []);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabLabel,
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={ICONS[route.name]} size={size} color={color} />
        ),
      })}
    >
      <Tab.Screen name="Discovery" component={DiscoveryScreen} options={{ title: '디스커버' }} />
      <Tab.Screen name="Matches" component={MatchesStack} options={{ title: '매칭' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: '프로필' }} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.line,
    borderTopWidth: 1,
    paddingTop: 6,
  },
  tabLabel: { fontSize: 11, fontWeight: '600' },
});
