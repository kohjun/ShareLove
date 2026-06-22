import 'react-native-gesture-handler'; // 반드시 최상단

import { registerRootComponent } from 'expo';
import {
  getMessaging,
  setBackgroundMessageHandler,
} from '@react-native-firebase/messaging';

import App from './App';

setBackgroundMessageHandler(getMessaging(), async () => undefined);

// registerRootComponent → AppRegistry.registerComponent + Expo 환경 세팅
registerRootComponent(App);
