import { BottomTabBar } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { ActivityIndicator, StatusBar, View, Text } from 'react-native';
import BottomTabs from './src/navigation/BottomTabs';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import store from './src/store/store';
import AuthGate from './src/components/AuthGate';

export default function App() {
  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <AuthGate>
          <NavigationContainer>
            <BottomTabs />
          </NavigationContainer>
        </AuthGate>
      </Provider>
    </SafeAreaProvider>
  );
}
