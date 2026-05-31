// React Navigation 파라미터 목록.

export type AuthStackParamList = {
  PhoneAuth: undefined;
};

export type OnboardingStackParamList = {
  BasicInfo: undefined;
  Tags: undefined;
  Photo: undefined;
  Preferences: undefined;
};

export type MainTabParamList = {
  Discovery: undefined;
  Matches: undefined;
  Profile: undefined;
};

export type MatchesStackParamList = {
  MatchesList: undefined;
  Chat: { matchId: string; name: string; reportedUserId: string };
};
