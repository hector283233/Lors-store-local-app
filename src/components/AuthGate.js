import React, { useEffect } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
// import LoginScreen from '../screens/LoginScreen';
import LoginScreen from '../Screens/LoginScreen';
import { restoreSession, checkDay } from '../store/authSlice';

// Wrap the whole app (inside <Provider>):
//   <AuthGate><NavigationContainer>...</NavigationContainer></AuthGate>
// Shows LoginScreen until the user has logged in TODAY.
export default function AuthGate({ children }) {
    const dispatch = useDispatch();
    const { profile, restored } = useSelector((s) => s.auth);

    // 1) On app start: restore today's session (if any)
    useEffect(() => {
        dispatch(restoreSession());
    }, [dispatch]);

    // 2) When the app returns from background: did the day change?
    useEffect(() => {
        const sub = AppState.addEventListener('change', (state) => {
            if (state === 'active') dispatch(checkDay());
        });
        return () => sub.remove();
    }, [dispatch]);

    // 3) App stays open over midnight: check right after 00:00
    useEffect(() => {
        if (!profile) return undefined;
        const now = new Date();
        const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5);
        const t = setTimeout(() => dispatch(checkDay()), nextMidnight.getTime() - now.getTime());
        return () => clearTimeout(t);
    }, [profile, dispatch]);

    if (!restored) {
        return (
            <View className="flex-1 items-center justify-center bg-slate-50">
                <ActivityIndicator size="large" color="#1d4ed8" />
            </View>
        );
    }

    return profile ? children : <LoginScreen />;
}
