import React from 'react';
import { View, Text, TouchableOpacity, Alert, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import Ionicons from '@react-native-vector-icons/ionicons';
import { logout } from '../store/authSlice';
import { C } from '../theme/colors';
import { useLayout } from '../theme/useLayout';

// "Şükür A." -> "ŞA"
const initials = (name) =>
    String(name || '')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join('') || '?';

function InfoRow({ icon, label, value, last }) {
    const { isPhone } = useLayout();
    const box = isPhone ? 40 : 44;
    return (
        <View
            className="flex-row items-center"
            style={[
                { paddingHorizontal: isPhone ? 16 : 24, paddingVertical: isPhone ? 14 : 16 },
                last ? null : { borderBottomWidth: 1, borderBottomColor: C.lineSoft },
            ]}
        >
            <View
                className="items-center justify-center"
                style={{ width: box, height: box, borderRadius: 12, backgroundColor: C.mist }}
            >
                <Ionicons name={icon} size={isPhone ? 20 : 22} color={C.brand} />
            </View>
            <View className="flex-1" style={{ marginLeft: isPhone ? 14 : 16 }}>
                <Text style={{ fontSize: isPhone ? 13 : 15, color: C.muted }}>{label}</Text>
                <Text style={{ fontSize: isPhone ? 17 : 19, fontWeight: '500', color: C.ink }}>{value ?? '—'}</Text>
            </View>
        </View>
    );
}

export default function SettingsScreen() {
    const dispatch = useDispatch();
    const profile = useSelector((s) => s.auth.profile);

    const confirmLogout = () => {
        Alert.alert('Çykmak', 'Hasabyňyzdan çykmak isleýärsiňizmi?', [
            { text: 'Ýok', style: 'cancel' },
            { text: 'Hawa', style: 'destructive', onPress: () => dispatch(logout()) },
        ]);
    };

    const name = profile?.user?.name;
    const { isPhone, pad, radius } = useLayout();
    const avatar = isPhone ? 64 : 80;

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['left', 'right']}>
            <ScrollView contentContainerStyle={{ paddingVertical: isPhone ? 20 : 40, paddingHorizontal: pad, alignItems: 'center' }}>
                <View style={{ width: '100%', maxWidth: 600 }}>
                    {/* Profile card */}
                    <View
                        className="flex-row items-center"
                        style={{ backgroundColor: C.navy, borderRadius: isPhone ? 20 : 24, padding: isPhone ? 20 : 28 }}
                    >
                        <View
                            className="items-center justify-center"
                            style={{ width: avatar, height: avatar, borderRadius: avatar / 2, backgroundColor: C.brand }}
                        >
                            <Text style={{ fontSize: isPhone ? 22 : 28, fontWeight: '700', color: '#fff' }}>{initials(name)}</Text>
                        </View>
                        <View className="flex-1" style={{ marginLeft: isPhone ? 16 : 20 }}>
                            <Text style={{ fontSize: isPhone ? 21 : 26, fontWeight: '700', color: '#fff' }} numberOfLines={1}>
                                {name ?? '—'}
                            </Text>
                            <Text style={{ marginTop: 4, fontSize: isPhone ? 14 : 16, color: '#C7D7F5' }} numberOfLines={1}>
                                {profile?.warehouse?.name ?? ''}
                            </Text>
                        </View>
                    </View>

                    {/* Details */}
                    <View
                        className="overflow-hidden"
                        style={{
                            marginTop: isPhone ? 16 : 24,
                            backgroundColor: C.white,
                            borderWidth: 1,
                            borderColor: C.line,
                            borderRadius: radius,
                        }}
                    >
                        <InfoRow icon="person-outline" label="Ulanyjy" value={profile?.user?.name} />
                        <InfoRow icon="business-outline" label="Ammar" value={profile?.warehouse?.name} />
                        <InfoRow icon="storefront-outline" label="Satyjy" value={profile?.seller?.name} last />
                    </View>

                    {/* Logout */}
                    <TouchableOpacity
                        onPress={confirmLogout}
                        className="flex-row items-center justify-center"
                        style={{
                            marginTop: isPhone ? 16 : 24,
                            height: isPhone ? 54 : 60,
                            borderRadius: isPhone ? 14 : 16,
                            borderWidth: 2,
                            borderColor: C.redBorder,
                            backgroundColor: C.white,
                        }}
                    >
                        <Ionicons name="log-out-outline" size={24} color={C.red} />
                        <Text style={{ marginLeft: 10, fontSize: 19, fontWeight: '700', color: C.red }}>Çykmak</Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
