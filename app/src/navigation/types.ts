// React Navigation 파라미터 목록.

import type { Gender } from '@sharelove/shared';
import type { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  PhoneAuth: undefined;
};

export type OnboardingStackParamList = {
  BasicInfo: undefined;
  Tags: undefined;
  Photo: undefined;
  Preferences: undefined;
  Subscription: { preferencesData: { targetGender: Gender; ageMin: number; ageMax: number } };
};

export type MainTabParamList = {
  Discovery: undefined;
  Matches: NavigatorScreenParams<MatchesStackParamList> | undefined;
  Profile: undefined;
};

export type MatchesStackParamList = {
  MatchesList: undefined;
  Chat: { matchId: string; name: string; reportedUserId: string };
};
