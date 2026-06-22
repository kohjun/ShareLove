// 루트 네비게이션 — 인증/온보딩 상태에 따라 스택 전환.
//   signedOut → Auth(전화인증)  ·  signedIn & !onboarded → Onboarding  ·  그 외 → MainTabs

import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useAuth } from '../context/AuthContext';
import { PhoneAuthScreen } from '../screens/PhoneAuthScreen';
import { BasicInfoScreen } from '../screens/onboarding/BasicInfoScreen';
import { TagsScreen } from '../screens/onboarding/TagsScreen';
import { PhotoScreen } from '../screens/onboarding/PhotoScreen';
import { PreferencesScreen } from '../screens/onboarding/PreferencesScreen';
import { SubscriptionScreen } from '../screens/onboarding/SubscriptionScreen';
import { MainTabs } from './MainTabs';
import { colors } from '../theme/theme';
import type { AuthStackParamList, OnboardingStackParamList } from './types';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const OnboardingStack = createNativeStackNavigator<OnboardingStackParamList>();

const headerOptions = {
  headerShadowVisible: false,
  headerStyle: { backgroundColor: colors.bg },
  headerTintColor: colors.ink,
  headerTitleStyle: { fontWeight: '700' as const },
  contentStyle: { backgroundColor: colors.bg },
};

export function RootNavigator(): JSX.Element {
  const { status, user } = useAuth();

  if (status === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.brand} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {status === 'signedOut' ? (
        <AuthStack.Navigator screenOptions={headerOptions}>
          <AuthStack.Screen
            name="PhoneAuth"
            component={PhoneAuthScreen}
            options={{ title: '전화번호 인증' }}
          />
        </AuthStack.Navigator>
      ) : user !== null && !user.onboarded ? (
        <OnboardingStack.Navigator screenOptions={headerOptions}>
          <OnboardingStack.Screen name="BasicInfo" component={BasicInfoScreen} options={{ title: '기본 정보' }} />
          <OnboardingStack.Screen name="Tags" component={TagsScreen} options={{ title: '취향 태그' }} />
          <OnboardingStack.Screen name="Photo" component={PhotoScreen} options={{ title: '프로필 사진' }} />
          <OnboardingStack.Screen name="Preferences" component={PreferencesScreen} options={{ title: '매칭 조건' }} />
          <OnboardingStack.Screen name="Subscription" component={SubscriptionScreen} options={{ title: '멤버십 선택' }} />
        </OnboardingStack.Navigator>
      ) : (
        <MainTabs />
      )}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
});
