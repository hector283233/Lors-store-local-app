import React, { useState } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import Ionicons from '@react-native-vector-icons/ionicons';
import { login, clearError } from '../store/authSlice';
import { C, shadow } from '../theme/colors';
import { useLayout } from '../theme/useLayout';

export default function LoginScreen() {
    const dispatch = useDispatch();
    const { loading, error } = useSelector((s) => s.auth);

    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [focused, setFocused] = useState(null); // 'u' | 'p' | null (design only)
    const { isPhone } = useLayout();
    const fieldH = isPhone ? 54 : 60;

    const canSubmit = username.trim().length > 0 && password.length > 0 && !loading;

    const submit = () => {
        if (!canSubmit) return;
        dispatch(login({ username, password }));
    };

    const fieldStyle = (key) => ({
        height: fieldH,
        borderRadius: isPhone ? 14 : 16,
        borderWidth: focused === key ? 2 : 1.5,
        borderColor: focused === key ? C.brand : C.border,
        backgroundColor: C.white,
    });

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
            {/* navy band behind the card */}
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: isPhone ? 300 : 420, backgroundColor: C.navy }} />

            <KeyboardAvoidingView
                className="flex-1"
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <ScrollView
                    contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: isPhone ? 20 : 32 }}
                    keyboardShouldPersistTaps="handled"
                >
                    <View
                        style={[
                            {
                                width: '100%',
                                maxWidth: 520,
                                backgroundColor: C.white,
                                borderRadius: isPhone ? 24 : 28,
                                paddingHorizontal: isPhone ? 24 : 48,
                                paddingTop: isPhone ? 32 : 48,
                                paddingBottom: isPhone ? 28 : 40,
                            },
                            shadow(10),
                        ]}
                    >
                        {/* Logo + title */}
                        <View className="items-center" style={{ marginBottom: isPhone ? 22 : 32 }}>
                            <Image
                                source={require('../assets/logo.png')}
                                style={isPhone ? { width: 180, height: 60 } : { width: 230, height: 77 }}
                                resizeMode="contain"
                            />
                            <Text style={{ marginTop: isPhone ? 12 : 16, fontSize: isPhone ? 24 : 28, fontWeight: '700', color: C.navy }}>
                                Ulgama giriň
                            </Text>
                            <Text style={{ marginTop: 6, fontSize: isPhone ? 15 : 17, color: C.muted, textAlign: 'center' }}>
                                Satyjy hasabyňyz bilen giriň
                            </Text>
                        </View>

                        {/* Username */}
                        <Text style={{ fontSize: 16, fontWeight: '500', color: C.text2, marginBottom: 8 }}>
                            Ulanyjy ady
                        </Text>
                        <View className="flex-row items-center px-4" style={fieldStyle('u')}>
                            <Ionicons name="person-outline" size={22} color={C.muted} />
                            <TextInput
                                value={username}
                                onChangeText={(t) => {
                                    if (error) dispatch(clearError());
                                    setUsername(t);
                                }}
                                onFocus={() => setFocused('u')}
                                onBlur={() => setFocused(null)}
                                autoCapitalize="none"
                                autoCorrect={false}
                                placeholder="Ulanyjy ady"
                                placeholderTextColor={C.placeholder}
                                returnKeyType="next"
                                style={{ flex: 1, marginLeft: 12, fontSize: 19, color: C.ink }}
                            />
                        </View>

                        {/* Password */}
                        <Text style={{ fontSize: 16, fontWeight: '500', color: C.text2, marginTop: 20, marginBottom: 8 }}>
                            Parol
                        </Text>
                        <View className="flex-row items-center pl-4 pr-1" style={fieldStyle('p')}>
                            <Ionicons name="lock-closed-outline" size={22} color={C.muted} />
                            <TextInput
                                value={password}
                                onChangeText={(t) => {
                                    if (error) dispatch(clearError());
                                    setPassword(t);
                                }}
                                onFocus={() => setFocused('p')}
                                onBlur={() => setFocused(null)}
                                secureTextEntry={!showPassword}
                                autoCapitalize="none"
                                autoCorrect={false}
                                placeholder="Parol"
                                placeholderTextColor={C.placeholder}
                                returnKeyType="go"
                                onSubmitEditing={submit}
                                style={{ flex: 1, marginLeft: 12, fontSize: 19, color: C.ink }}
                            />
                            <TouchableOpacity
                                onPress={() => setShowPassword((v) => !v)}
                                hitSlop={8}
                                accessibilityLabel="Paroly görkez"
                                className="items-center justify-center"
                                style={{ width: 48, height: 48, borderRadius: 12 }}
                            >
                                <Ionicons
                                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                                    size={24}
                                    color={C.muted}
                                />
                            </TouchableOpacity>
                        </View>

                        {/* Error */}
                        {!!error && (
                            <View
                                className="flex-row items-center mt-5 px-4 py-3"
                                style={{
                                    backgroundColor: C.redBg,
                                    borderWidth: 1,
                                    borderColor: '#FECACA',
                                    borderRadius: 14,
                                }}
                            >
                                <Ionicons name="alert-circle-outline" size={20} color={C.red} />
                                <Text style={{ marginLeft: 10, fontSize: 16, color: C.red, flex: 1 }}>
                                    {String(error)}
                                </Text>
                            </View>
                        )}

                        {/* Submit */}
                        <TouchableOpacity
                            onPress={submit}
                            disabled={!canSubmit}
                            className="flex-row items-center justify-center"
                            style={[
                                {
                                    marginTop: isPhone ? 24 : 32,
                                    height: fieldH,
                                    borderRadius: isPhone ? 14 : 16,
                                    backgroundColor: canSubmit ? C.brand : '#93B6EE',
                                },
                                canSubmit ? shadow(6, C.brand) : null,
                            ]}
                        >
                            {loading ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <>
                                    <Ionicons name="log-in-outline" size={24} color="#fff" />
                                    <Text style={{ marginLeft: 10, fontSize: 19, fontWeight: '700', color: '#fff' }}>
                                        Girmek
                                    </Text>
                                </>
                            )}
                        </TouchableOpacity>
                    </View>

                    <Text style={{ marginTop: isPhone ? 24 : 32, fontSize: isPhone ? 13 : 15, color: C.muted }}>
                        LORS Electronics · Satyş ulgamy
                    </Text>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
