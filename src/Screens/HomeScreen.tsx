import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { Text, View, ActivityIndicator, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { fetchPartners } from '../store/partnerSlice';
import { fetchPartnerInfo, clearPartnerInfo } from '../store/partnerInfoSlice';

import {
    AutocompleteDropdown,
    AutocompleteDropdownContextProvider,
} from 'react-native-autocomplete-dropdown';
import Ionicons from '@react-native-vector-icons/ionicons';
import { C, shadow } from '../theme/colors';
import { useLayout } from '../theme/useLayout';
import { buildDebtSmsText, queueDebtSms } from '../api/sms';

// 1253 -> "1 253,00"
const fmt = (n: number) =>
    Math.abs(n)
        .toFixed(2)
        .replace('.', ',')
        .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

// Accepts "2026-04-02T00:00:00" or "02.04.2026" -> { label: "02.04.2026", ts: number }
const parseDate = (raw: any) => {
    if (!raw) return { label: '', ts: 0 };
    const s = String(raw);
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return { label: `${iso[3]}.${iso[2]}.${iso[1]}`, ts: Date.parse(`${iso[1]}-${iso[2]}-${iso[3]}`) };
    const dmy = s.match(/^(\d{2})\.(\d{2})\.(\d{4})/);
    if (dmy) return { label: `${dmy[1]}.${dmy[2]}.${dmy[3]}`, ts: Date.parse(`${dmy[3]}-${dmy[2]}-${dmy[1]}`) };
    return { label: s, ts: 0 };
};

// Translate 1C transaction types into Turkmen labels
const getTransactionType = (type: string) => {
    const types: Record<string, string> = {
        'Списание дебиторской задолженности': 'Skidka',
        'Реализация': 'Satyş',
        'Поступление оплаты от клиента': 'Töleg',
        'Возврат товаров от клиента': 'Wozwrat',
        'Ввод остатков задолженности клиентов': 'Baş.Ost.',
        'Оплата поставщику': 'Edilen töleg',
        'Возврат оплаты клиенту': 'Woz.Töleg',
    };

    return types[type] || type || '';
};

// Chip colors per transaction label (design only)
const chipColors = (label: string) => {
    if (label === 'Satyş') return { fg: C.brand, bg: C.mist };
    if (label === 'Töleg') return { fg: C.green, bg: C.greenBg };
    if (label === 'Wozwrat' || label === 'Woz.Töleg' || label === 'Skidka') return { fg: C.orange, bg: C.orangeBg };
    return { fg: C.label, bg: C.head };
};

const COLS = { date: 150, amount: 230 };

export default function HomeScreen() {
    const dispatch = useDispatch<any>();
    const { list: partnersList, loading } = useSelector((state: any) => state.partners);
    const {
        partnerName,
        data,
        balancesByCurrency,
        loading: infoLoading,
        error,
    } = useSelector((state: any) => state.partnerInfo);

    const [selectedItem, setSelectedItem] = useState<string | null>(null);
    const [asc, setAsc] = useState(true);
    const dropdownController = useRef<any>(null);

    // Runs again every time the client changes.
    useEffect(() => {
        if (!selectedItem) {
            dispatch(clearPartnerInfo());
            return;
        }
        const promise = dispatch(fetchPartnerInfo(selectedItem));
        return () => promise.abort(); // cancel stale request if client changes quickly
    }, [selectedItem, dispatch]);

    const getSuggestions = useCallback(
        async (query: string) => {
            if (typeof query !== 'string' || query.length < 1) return;
            dispatch(fetchPartners(query as any) as any);
        },
        [dispatch]
    );

    // Rows: ОборотДт => sold (green up), ОборотКт => money received (red down)
    const rows = useMemo(() => {
        const mapped = (data || []).map((item: any, i: number) => {
            const dt = Number(item.ОборотДт) || 0;
            const kt = Number(item.ОборотКт) || 0;
            const isDebit = dt > 0 || kt === 0;
            const { label, ts } = parseDate(item.ДатаДокумента);
            return {
                key: String(i),
                label,
                ts,
                isDebit,
                amount: isDebit ? dt : kt,
                currency: item.Валюта || '',
                transactionType: getTransactionType(item.ТипРасчетов),
            };
        });
        return mapped.sort((a: any, b: any) => (asc ? a.ts - b.ts : b.ts - a.ts));
    }, [data, asc]);

    const currencies = Object.keys(balancesByCurrency || {});
    const { isPhone, pad, radius } = useLayout();
    const [smsSending, setSmsSending] = useState(false);

    // Debt reminder SMS -> 1C register СписокСМСНаОтправку (phone is taken from the client in 1C)
    const sendDebtSms = () => {
        if (!selectedItem || smsSending) return;
        const text = buildDebtSmsText(balancesByCurrency, fmt);
        Alert.alert('SMS ugratmak', `${partnerName}\n\n${text}`, [
            { text: 'Ýok', style: 'cancel' },
            {
                text: 'Ugrat',
                onPress: async () => {
                    setSmsSending(true);
                    try {
                        const res = await queueDebtSms(selectedItem, text);
                        Alert.alert('SMS', `SMS sanawa goşuldy\n${res.Мобильный ?? ''}`);
                    } catch (e) {
                        Alert.alert('Ýalňyşlyk', String(e?.message || e));
                    } finally {
                        setSmsSending(false);
                    }
                },
            },
        ]);
    };

    return (
        <AutocompleteDropdownContextProvider>
            <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['left', 'right']}>
                <ScrollView
                    className="flex-1"
                    contentContainerStyle={{ paddingHorizontal: pad, paddingTop: isPhone ? 16 : 24, paddingBottom: 40 }}
                    keyboardShouldPersistTaps="handled"
                >
                    {/* Search */}
                    <View style={{ zIndex: 10 }}>
                        <AutocompleteDropdown
                            ref={dropdownController}
                            clearOnFocus={false}
                            closeOnBlur={true}
                            closeOnSubmit={true}
                            dataSet={partnersList}
                            onChangeText={getSuggestions}
                            onSelectItem={(item) => setSelectedItem(item ? (item.id as string) : null)}
                            onClear={() => setSelectedItem(null)}
                            debounce={400}
                            suggestionsListMaxHeight={300}
                            loading={loading}
                            textInputProps={{
                                placeholder: 'Müşderi saýla...',
                                placeholderTextColor: C.placeholder,
                                style: { paddingHorizontal: isPhone ? 16 : 22, fontSize: isPhone ? 16 : 18, color: C.ink, height: isPhone ? 50 : 56 },
                            }}
                            inputContainerStyle={{
                                backgroundColor: C.white,
                                borderRadius: 30,
                                borderWidth: 1.5,
                                borderColor: C.border,
                                paddingVertical: 2,
                            }}
                            suggestionsListContainerStyle={{
                                backgroundColor: C.white,
                                borderRadius: 16,
                                ...shadow(6),
                            }}
                            renderItem={(item) => (
                                <Text style={{ padding: 16, fontSize: 17, color: C.text2 }}>{item.title}</Text>
                            )}
                        />
                    </View>

                    {error && (
                        <View
                            className="flex-row items-start mt-5 p-4"
                            style={{ backgroundColor: C.redBg, borderWidth: 1, borderColor: '#FECACA', borderRadius: 16 }}
                        >
                            <Ionicons name="alert-circle-outline" size={22} color={C.red} />
                            <Text style={{ marginLeft: 10, fontSize: 16, color: C.red, flex: 1 }}>{String(error)}</Text>
                        </View>
                    )}

                    {selectedItem && infoLoading && (
                        <ActivityIndicator size="large" color={C.brand} style={{ marginTop: 40 }} />
                    )}

                    {/* Empty state before a customer is picked */}
                    {!selectedItem && !error && (
                        <View className="items-center" style={{ marginTop: 80 }}>
                            <View
                                className="items-center justify-center"
                                style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: C.mist }}
                            >
                                <Ionicons name="search" size={40} color={C.brand} />
                            </View>
                            <Text style={{ marginTop: 16, fontSize: isPhone ? 16 : 18, color: C.muted, textAlign: 'center' }}>
                                Bergisini görmek üçin müşderini saýlaň
                            </Text>
                        </View>
                    )}

                    {selectedItem && !infoLoading && !error && (
                        <>
                            {partnerName ? (
                                <View
                                    className="flex-row items-center"
                                    style={{ marginTop: isPhone ? 16 : 22, marginLeft: isPhone ? 2 : 4, gap: 12 }}
                                >
                                    <View style={{ flex: 1, minWidth: 0 }}>
                                        <Text style={{ fontSize: isPhone ? 13 : 15, fontWeight: '500', color: C.muted, letterSpacing: 0.4 }}>
                                            MÜŞDERI
                                        </Text>
                                        <Text style={{ fontSize: isPhone ? 22 : 30, fontWeight: '700', color: C.navy }}>{partnerName}</Text>
                                    </View>

                                    {/* SMS with the debt -> 1C СписокСМСНаОтправку */}
                                    {currencies.length > 0 && (
                                        <TouchableOpacity
                                            onPress={sendDebtSms}
                                            disabled={smsSending}
                                            accessibilityLabel="Bergi barada SMS ugrat"
                                            className="flex-row items-center justify-center"
                                            style={{
                                                height: isPhone ? 44 : 48,
                                                paddingHorizontal: isPhone ? 12 : 18,
                                                borderRadius: 14,
                                                borderWidth: 1.5,
                                                borderColor: C.mistBorder,
                                                backgroundColor: C.mist,
                                                opacity: smsSending ? 0.6 : 1,
                                            }}
                                        >
                                            {smsSending ? (
                                                <ActivityIndicator color={C.brand} />
                                            ) : (
                                                <>
                                                    <Ionicons name="chatbubble-ellipses-outline" size={22} color={C.brand} />
                                                    <Text style={{ marginLeft: 8, fontSize: isPhone ? 15 : 16, fontWeight: '700', color: C.brand }}>
                                                        {isPhone ? 'SMS' : 'SMS ugrat'}
                                                    </Text>
                                                </>
                                            )}
                                        </TouchableOpacity>
                                    )}
                                </View>
                            ) : null}

                            {currencies.length === 0 && (
                                <Text style={{ textAlign: 'center', color: C.placeholder, marginTop: 32, fontSize: 17 }}>
                                    Maglumat ýok
                                </Text>
                            )}

                            {/* One block per currency */}
                            {currencies.map((cur) => {
                                const b = balancesByCurrency[cur];
                                const curRows = rows.filter((r: any) => (r.currency || 'UNKNOWN') === cur);
                                return (
                                    <View key={cur} style={{ marginTop: 20 }}>
                                        {/* Stat tiles: phone = big debt tile + two small tiles */}
                                        {isPhone ? (
                                            <View style={{ gap: 12 }}>
                                                <View
                                                    className="flex-row items-center justify-between"
                                                    style={[
                                                        { backgroundColor: C.brand, borderRadius: radius, padding: 18 },
                                                        shadow(6, C.brand),
                                                    ]}
                                                >
                                                    <View className="flex-row items-center">
                                                        <Ionicons name="people-outline" size={20} color={C.mistBorder} />
                                                        <Text style={{ marginLeft: 8, fontSize: 15, fontWeight: '500', color: C.mistBorder }}>
                                                            Jemi bergi
                                                        </Text>
                                                    </View>
                                                    <Text
                                                        style={{ flexShrink: 1, marginLeft: 12, fontSize: 24, fontWeight: '700', color: '#fff' }}
                                                        numberOfLines={1}
                                                        adjustsFontSizeToFit
                                                    >
                                                        {b.TotalDebt < 0 ? '-' : ''}
                                                        {fmt(b.TotalDebt)}{' '}
                                                        <Text style={{ fontSize: 15, fontWeight: '500' }}>{cur}</Text>
                                                    </Text>
                                                </View>
                                                <View className="flex-row" style={{ gap: 12 }}>
                                                    {[
                                                        { label: 'Satylan', value: b.SummaDT, icon: 'arrow-up', fg: C.green, bg: C.greenBg },
                                                        { label: 'Gelen pul', value: b.SummaKT, icon: 'arrow-down', fg: C.red, bg: C.redBg },
                                                    ].map((t) => (
                                                        <View
                                                            key={t.label}
                                                            style={{
                                                                flex: 1,
                                                                backgroundColor: C.white,
                                                                borderWidth: 1,
                                                                borderColor: C.line,
                                                                borderRadius: radius,
                                                                padding: 14,
                                                            }}
                                                        >
                                                            <View className="flex-row items-center">
                                                                <View
                                                                    className="items-center justify-center"
                                                                    style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: t.bg }}
                                                                >
                                                                    <Ionicons name={t.icon as any} size={16} color={t.fg} />
                                                                </View>
                                                                <Text style={{ marginLeft: 6, fontSize: 14, fontWeight: '500', color: C.label }}>
                                                                    {t.label}
                                                                </Text>
                                                            </View>
                                                            <Text
                                                                style={{ marginTop: 8, fontSize: 20, fontWeight: '700', color: C.ink }}
                                                                numberOfLines={1}
                                                                adjustsFontSizeToFit
                                                            >
                                                                {fmt(t.value)}
                                                            </Text>
                                                        </View>
                                                    ))}
                                                </View>
                                            </View>
                                        ) : (
                                            <>
                                        {/* Tablet: three stat tiles */}
                                        <View className="flex-row" style={{ gap: 16 }}>
                                            <View
                                                style={[
                                                    { flex: 1, backgroundColor: C.brand, borderRadius: 22, padding: 22 },
                                                    shadow(6, C.brand),
                                                ]}
                                            >
                                                <View className="flex-row items-center">
                                                    <Ionicons name="people-outline" size={20} color={C.mistBorder} />
                                                    <Text style={{ marginLeft: 8, fontSize: 16, fontWeight: '500', color: C.mistBorder }}>
                                                        Jemi bergi
                                                    </Text>
                                                </View>
                                                <Text
                                                    style={{ marginTop: 10, fontSize: 30, fontWeight: '700', color: '#fff' }}
                                                    numberOfLines={1}
                                                    adjustsFontSizeToFit
                                                >
                                                    {b.TotalDebt < 0 ? '-' : ''}
                                                    {fmt(b.TotalDebt)}{' '}
                                                    <Text style={{ fontSize: 18, fontWeight: '500' }}>{cur}</Text>
                                                </Text>
                                            </View>

                                            <View
                                                style={{
                                                    flex: 1,
                                                    backgroundColor: C.white,
                                                    borderWidth: 1,
                                                    borderColor: C.line,
                                                    borderRadius: 22,
                                                    padding: 22,
                                                }}
                                            >
                                                <View className="flex-row items-center">
                                                    <View
                                                        className="items-center justify-center"
                                                        style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.greenBg }}
                                                    >
                                                        <Ionicons name="arrow-up" size={18} color={C.green} />
                                                    </View>
                                                    <Text style={{ marginLeft: 8, fontSize: 16, fontWeight: '500', color: C.label }}>
                                                        Satylan
                                                    </Text>
                                                </View>
                                                <Text
                                                    style={{ marginTop: 10, fontSize: 26, fontWeight: '700', color: C.ink }}
                                                    numberOfLines={1}
                                                    adjustsFontSizeToFit
                                                >
                                                    {fmt(b.SummaDT)}
                                                </Text>
                                            </View>

                                            <View
                                                style={{
                                                    flex: 1,
                                                    backgroundColor: C.white,
                                                    borderWidth: 1,
                                                    borderColor: C.line,
                                                    borderRadius: 22,
                                                    padding: 22,
                                                }}
                                            >
                                                <View className="flex-row items-center">
                                                    <View
                                                        className="items-center justify-center"
                                                        style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.redBg }}
                                                    >
                                                        <Ionicons name="arrow-down" size={18} color={C.red} />
                                                    </View>
                                                    <Text style={{ marginLeft: 8, fontSize: 16, fontWeight: '500', color: C.label }}>
                                                        Gelen pul
                                                    </Text>
                                                </View>
                                                <Text
                                                    style={{ marginTop: 10, fontSize: 26, fontWeight: '700', color: C.ink }}
                                                    numberOfLines={1}
                                                    adjustsFontSizeToFit
                                                >
                                                    {fmt(b.SummaKT)}
                                                </Text>
                                            </View>
                                        </View>

                                            </>
                                        )}

                                        {/* Table */}
                                        <View
                                            className="overflow-hidden"
                                            style={{
                                                marginTop: isPhone ? 14 : 20,
                                                backgroundColor: C.white,
                                                borderWidth: 1,
                                                borderColor: C.line,
                                                borderRadius: radius,
                                            }}
                                        >
                                            {/* Header */}
                                            {isPhone ? (
                                                <View
                                                    className="flex-row items-center justify-between"
                                                    style={{ height: 48, paddingLeft: 16, paddingRight: 8, backgroundColor: C.head }}
                                                >
                                                    <Text style={{ fontSize: 14, fontWeight: '700', color: C.text2 }}>HEREKETLER</Text>
                                                    <TouchableOpacity
                                                        className="flex-row items-center px-2"
                                                        style={{ height: 44 }}
                                                        onPress={() => setAsc((v) => !v)}
                                                        accessibilityLabel="Sene boýunça tertiple"
                                                    >
                                                        <Text style={{ fontSize: 14, fontWeight: '700', color: C.text2 }}>SENE</Text>
                                                        <Ionicons name="swap-vertical" size={18} color={C.text2} style={{ marginLeft: 6 }} />
                                                    </TouchableOpacity>
                                                </View>
                                            ) : (
                                            <View
                                                className="flex-row items-center px-6"
                                                style={{ height: 56, backgroundColor: C.head }}
                                            >
                                                <TouchableOpacity
                                                    className="flex-row items-center"
                                                    style={{ width: COLS.date, height: 44 }}
                                                    onPress={() => setAsc((v) => !v)}
                                                    accessibilityLabel="Sene boýunça tertiple"
                                                >
                                                    <Text style={{ fontSize: 15, fontWeight: '700', color: C.text2 }}>SENE</Text>
                                                    <Ionicons
                                                        name="swap-vertical"
                                                        size={18}
                                                        color={C.text2}
                                                        style={{ marginLeft: 6 }}
                                                    />
                                                </TouchableOpacity>
                                                <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: C.text2 }}>
                                                    HEREKET
                                                </Text>
                                                <Text
                                                    style={{
                                                        width: COLS.amount,
                                                        textAlign: 'right',
                                                        fontSize: 15,
                                                        fontWeight: '700',
                                                        color: C.text2,
                                                    }}
                                                >
                                                    SUMMA
                                                </Text>
                                            </View>
                                            )}

                                            {/* Rows */}
                                            {curRows.map((r: any, i: number) => {
                                                const chip = chipColors(r.transactionType);
                                                if (isPhone) {
                                                    // Phone: date + type on the left, amount on the right
                                                    return (
                                                        <View
                                                            key={r.key}
                                                            className="flex-row items-center justify-between"
                                                            style={{
                                                                paddingHorizontal: 16,
                                                                paddingVertical: 12,
                                                                backgroundColor: i % 2 === 0 ? C.white : C.zebra,
                                                                borderTopWidth: 1,
                                                                borderTopColor: C.lineSoft,
                                                            }}
                                                        >
                                                            <View style={{ flexShrink: 1, alignItems: 'flex-start', paddingRight: 8 }}>
                                                                <Text style={{ fontSize: 14, color: C.muted }}>{r.label}</Text>
                                                                <View
                                                                    style={{
                                                                        marginTop: 6,
                                                                        paddingHorizontal: 12,
                                                                        paddingVertical: 4,
                                                                        borderRadius: 999,
                                                                        backgroundColor: chip.bg,
                                                                    }}
                                                                >
                                                                    <Text style={{ fontSize: 14, fontWeight: '500', color: chip.fg }}>
                                                                        {r.transactionType}
                                                                    </Text>
                                                                </View>
                                                            </View>
                                                            <View className="flex-row items-center">
                                                                <Ionicons
                                                                    name={r.isDebit ? 'arrow-up' : 'arrow-down'}
                                                                    size={18}
                                                                    color={r.isDebit ? C.green : C.red}
                                                                />
                                                                <Text style={{ marginLeft: 6, fontSize: 17, fontWeight: '500', color: C.ink }}>
                                                                    {fmt(r.amount)}
                                                                </Text>
                                                                <Text style={{ marginLeft: 4, fontSize: 13, color: C.muted }}>{cur}</Text>
                                                            </View>
                                                        </View>
                                                    );
                                                }
                                                return (
                                                    <View
                                                        key={r.key}
                                                        className="flex-row items-center px-6"
                                                        style={{
                                                            minHeight: 60,
                                                            paddingVertical: 8,
                                                            backgroundColor: i % 2 === 0 ? C.white : C.zebra,
                                                            borderTopWidth: 1,
                                                            borderTopColor: C.lineSoft,
                                                        }}
                                                    >
                                                        {/* Date */}
                                                        <Text style={{ width: COLS.date, fontSize: 17, color: C.text2 }}>
                                                            {r.label}
                                                        </Text>

                                                        {/* Transaction type chip */}
                                                        <View style={{ flex: 1, alignItems: 'flex-start', paddingRight: 8 }}>
                                                            <View
                                                                style={{
                                                                    paddingHorizontal: 14,
                                                                    paddingVertical: 6,
                                                                    borderRadius: 999,
                                                                    backgroundColor: chip.bg,
                                                                }}
                                                            >
                                                                <Text
                                                                    style={{ fontSize: 15, fontWeight: '500', color: chip.fg }}
                                                                    numberOfLines={2}
                                                                >
                                                                    {r.transactionType}
                                                                </Text>
                                                            </View>
                                                        </View>

                                                        {/* Arrow + Amount */}
                                                        <View
                                                            className="flex-row items-center justify-end"
                                                            style={{ width: COLS.amount }}
                                                        >
                                                            <Ionicons
                                                                name={r.isDebit ? 'arrow-up' : 'arrow-down'}
                                                                size={20}
                                                                color={r.isDebit ? C.green : C.red}
                                                            />
                                                            <Text style={{ marginLeft: 10, fontSize: 18, fontWeight: '500', color: C.ink }}>
                                                                {fmt(r.amount)}
                                                            </Text>
                                                            <Text style={{ marginLeft: 6, fontSize: 14, color: C.muted }}>{cur}</Text>
                                                        </View>
                                                    </View>
                                                );
                                            })}

                                            {/* Footer total */}
                                            <View
                                                className="flex-row items-center justify-between"
                                                style={{
                                                    paddingHorizontal: isPhone ? 16 : 24,
                                                    height: isPhone ? 56 : 64,
                                                    backgroundColor: C.mist,
                                                    borderTopWidth: 1,
                                                    borderTopColor: C.mistBorder,
                                                }}
                                            >
                                                <Text style={{ fontSize: isPhone ? 16 : 18, fontWeight: '700', color: C.navy }}>Jemi bergi</Text>
                                                <Text style={{ fontSize: isPhone ? 18 : 22, fontWeight: '700', color: C.navy }}>
                                                    {b.TotalDebt < 0 ? '-' : ''}
                                                    {fmt(b.TotalDebt)} {cur}
                                                </Text>
                                            </View>
                                        </View>
                                    </View>
                                );
                            })}
                        </>
                    )}
                </ScrollView>
            </SafeAreaView>
        </AutocompleteDropdownContextProvider>
    );
}
