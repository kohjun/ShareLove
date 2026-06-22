// 인증·온보딩 완료 후 메인 — 하단 탭(디스커버/매칭/프로필). 진입 시 위치·푸시 등록.

import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import {
  createBottomTabNavigator,
  type BottomTabScreenProps,
} from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';

import { DiscoveryScreen } from '../screens/DiscoveryScreen';
import { MatchesStack } from './MatchesStack';
import { ProfileScreen } from '../screens/ProfileScreen';
import { api } from '../api/endpoints';
import { registerForPushAsync, stopPushListener } from '../services/notifications';
import { startLocationTracking, stopLocationTracking } from '../services/locationTracking';
import { colors } from '../theme/theme';
import type { MainTabParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();

const ICONS: Record<keyof MainTabParamList, keyof typeof Ionicons.glyphMap> = {
  Discovery: 'flame',
  Matches: 'heart',
  Profile: 'person',
};

type DiscoveryProps = BottomTabScreenProps<MainTabParamList, 'Discovery'>;

async function routeNotification(
  response: Notifications.NotificationResponse,
  navigation: DiscoveryProps['navigation'],
): Promise<void> {
  const data = response.notification.request.content.data;
  const type = typeof data.type === 'string' ? data.type : null;
  const matchId = typeof data.matchId === 'string' ? data.matchId : null;

  if ((type === 'matched' || type === 'chat_message') && matchId !== null) {
    const match = await api.getMatch(matchId);
    const profile = match.ok ? match.data.revealedProfile : undefined;
    if (match.ok && match.data.status === 'matched' && profile !== undefined) {
      navigation.navigate('Matches', {
        screen: 'Chat',
        params: {
          matchId,
          name: profile.name,
          reportedUserId: profile.userId,
        },
      });
      return;
    }
    navigation.navigate('Matches', { screen: 'MatchesList' });
    return;
  }

  if (type === 'match_candidate' || type === 'expired') {
    navigation.navigate('Discovery');
    return;
  }

  if (matchId !== null) {
    navigation.navigate('Matches', { screen: 'MatchesList' });
  }
}

function DiscoveryTabScreen({ navigation }: DiscoveryProps): JSX.Element {
  const handledIds = useRef(new Set<string>());

  useEffect(() => {
    let active = true;
    const handle = async (response: Notifications.NotificationResponse): Promise<void> => {
      const id = response.notification.request.identifier;
      if (!active || handledIds.current.has(id)) return;
      handledIds.current.add(id);
      await routeNotification(response, navigation);
    };

    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      void handle(response);
    });
    void Notifications.getLastNotificationResponseAsync().then(async (response) => {
      if (response !== null) {
        await handle(response);
        await Notifications.clearLastNotificationResponseAsync();
      }
    });

    return () => {
      active = false;
      subscription.remove();
    };
  }, [navigation]);

  return <DiscoveryScreen />;
}

export function MainTabs(): JSX.Element {
  useEffect(() => {
    void startLocationTracking();
    void registerForPushAsync();
    return () => {
      void stopLocationTracking();
      stopPushListener();
    };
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
      <Tab.Screen name="Discovery" component={DiscoveryTabScreen} options={{ title: '디스커버' }} />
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
