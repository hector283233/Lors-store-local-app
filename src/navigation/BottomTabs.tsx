import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, Text, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import Icon from '@react-native-vector-icons/ionicons';
import HomeScreen from '../Screens/HomeScreen';
import OrdersScreen from '../Screens/OrdersScreen';
import SettingsScreen from '../Screens/SettingsScreen';
import ReportsScreen from '../Screens/ReportsScreen';
import { C } from '../theme/colors';
import { useLayout } from '../theme/useLayout';

const Tab = createBottomTabNavigator();

// "Şükür A." -> "ŞA"
const initials = (name?: string) =>
    String(name || '')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join('') || '?';

// Header for all tabs: logo left, logged-in user right
const CustomHeader = () => {
    const insets = useSafeAreaInsets();
    const { isPhone, pad } = useLayout();
    const profile = useSelector((s: any) => s.auth?.profile ?? null);
    const name = profile?.user?.name ?? '';
    const avatar = isPhone ? 36 : 44;

    return (
        <View
            className="bg-white flex-row items-center justify-between border-b border-slate-200"
            style={{ paddingTop: insets.top, height: (isPhone ? 56 : 72) + insets.top, paddingHorizontal: pad }}
        >
            <Image
                source={require('../assets/logo.png')}
                style={isPhone ? { width: 100, height: 34 } : { width: 132, height: 44 }}
                resizeMode="contain"
            />
            <View className="flex-row items-center">
                {/* name + warehouse only on tablet (phone: in Sazlamalar) */}
                {!isPhone && (
                <View className="items-end mr-3">
                    <Text style={{ fontSize: 16, fontWeight: '700', color: C.ink }} numberOfLines={1}>
                        {name || '—'}
                    </Text>
                    <Text style={{ fontSize: 14, color: C.muted }} numberOfLines={1}>
                        {profile?.warehouse?.name ?? ''}
                    </Text>
                </View>
                )}
                <View
                    className="items-center justify-center"
                    style={{ width: avatar, height: avatar, borderRadius: avatar / 2, backgroundColor: C.mist }}
                >
                    <Text style={{ fontSize: isPhone ? 14 : 16, fontWeight: '700', color: C.brand }}>
                        {initials(name)}
                    </Text>
                </View>
            </View>
        </View>
    );
};

// Icon inside a pill that is highlighted for the active tab
const TabIcon = ({ name, focused, small }: { name: any; focused: boolean; small?: boolean }) => (
    <View
        style={{
            width: small ? 56 : 64,
            height: small ? 30 : 34,
            borderRadius: small ? 15 : 17,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: focused ? C.mist : 'transparent',
        }}
    >
        <Icon name={name} size={small ? 22 : 24} color={focused ? C.brand : C.muted} />
    </View>
);

export default function BottomTabs() {
    const insets = useSafeAreaInsets();
    const { isPhone } = useLayout();

    return (
        <Tab.Navigator
            screenOptions={{
                headerShown: true,
                header: () => <CustomHeader />,
                tabBarStyle: {
                    backgroundColor: C.white,
                    borderTopWidth: 1,
                    borderTopColor: C.line,
                    height: (isPhone ? 64 : 76) + insets.bottom,
                    paddingTop: isPhone ? 6 : 8,
                    paddingBottom: (isPhone ? 6 : 8) + insets.bottom,
                },
                tabBarIconStyle: isPhone ? { width: 56, height: 30 } : { width: 64, height: 34 },
                tabBarActiveTintColor: C.brand,
                tabBarInactiveTintColor: C.muted,
                tabBarLabelStyle: {
                    fontSize: isPhone ? 12 : 15,
                    fontWeight: '600',
                    marginTop: isPhone ? 2 : 4,
                },
            }}
        >
            <Tab.Screen
                name="Algylar"
                component={HomeScreen}
                options={{
                    tabBarIcon: ({ focused }) => <TabIcon name="home-outline" focused={focused} small={isPhone} />,
                }}
            />

            <Tab.Screen
                name="Satyş"
                component={OrdersScreen}
                options={{
                    tabBarIcon: ({ focused }) => <TabIcon name="cart-outline" focused={focused} small={isPhone} />,
                }}
            />

            <Tab.Screen
                name="Hasabatlar"
                component={ReportsScreen}
                options={{
                    tabBarIcon: ({ focused }) => <TabIcon name="bar-chart-outline" focused={focused} small={isPhone} />,
                }}
            />

            <Tab.Screen
                name="Settings"
                component={SettingsScreen}
                options={{
                    tabBarLabel: 'Sazlamalar',
                    tabBarIcon: ({ focused }) => <TabIcon name="person-outline" focused={focused} small={isPhone} />,
                }}
            />
        </Tab.Navigator>
    );
}