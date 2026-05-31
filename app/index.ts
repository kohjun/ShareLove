import 'react-native-gesture-handler'; // 반드시 최상단

import { registerRootComponent } from 'expo';

import App from './App';

// registerRootComponent → AppRegistry.registerComponent + Expo 환경 세팅
registerRootComponent(App);
