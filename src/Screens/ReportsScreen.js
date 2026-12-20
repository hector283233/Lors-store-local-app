import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Alert, BackHandler } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import Ionicons from '@react-native-vector-icons/ionicons';
import { fmtQty } from '../api/stock';
import { fetchDaily } from '../api/daily';
import { C } from '../theme/colors';
import { useLayout } from '../theme/useLayout';
import TransferReport from './reports/TransferReport';
import StoreSalesReport from './reports/StoreSalesReport';
import PurchasesReport from './reports/PurchasesReport';
import StockReport from './reports/StockReport';

// Reports menu. New reports: add an entry here and a screen below.
const REPORTS = [
    {
        id: 'stock',
        icon: 'cube-outline',
        title: 'Ammarlardaky galyndy',
        subtitle: 'Harydyň haýsy ammarda näçe bardygyny görmek',
        ready: true,
    },
    {
        id: 'transfer',
        icon: 'swap-horizontal-outline',
        title: 'Haryt geçirmek',
        subtitle: 'Bir ammardan beýleki ammara haryt geçirmek',
        ready: true,
    },
    {
        id: 'daily',
        icon: 'calendar-outline',
        title: 'Günlük hasabat',
        subtitle: 'Günüň dowamynda düzen satuwlaryňyz',
        ready: true,
    },
    {
        id: 'store',
        icon: 'business-outline',
        title: 'Ammar satuwlary',
        subtitle: 'Saýlanan ammaryň günlük satuwlary müşderiler boýunça',
        ready: true,
        adminOnly: true, // shown only when /login returned role = "admin"
    },
    {
        id: 'purchases',
        icon: 'bus-outline',
        title: 'Satyn alyşlar',
        subtitle: 'Saýlanan ammara gelen harytlar üpjünçiler boýunça',
        ready: true,
        adminOnly: true,
    },
];

export default function ReportsScreen() {
    const [open, setOpen] = useState(null); // null = menu, else report id
    const { pad, radius, isPhone } = useLayout();
    const isAdmin = useSelector((s) => s.auth?.profile?.role === 'admin');
    const reports = REPORTS.filter((r) => !r.adminOnly || isAdmin);

    // Android "Back" inside a report returns to the menu
    useEffect(() => {
        if (!open) return undefined;
        const sub = BackHandler.addEventListener('hardwareBackPress', () => {
            setOpen(null);
            return true;
        });
        return () => sub.remove();
    }, [open]);

    if (open === 'stock') return <StockReport onBack={() => setOpen(null)} />;
    if (open === 'daily') return <DailyReport onBack={() => setOpen(null)} />;
    if (open === 'transfer') return <TransferReport onBack={() => setOpen(null)} />;
    if (open === 'store' && isAdmin) return <StoreSalesReport onBack={() => setOpen(null)} />;
    if (open === 'purchases' && isAdmin) return <PurchasesReport onBack={() => setOpen(null)} />;

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['left', 'right']}>
            <ScrollView contentContainerStyle={{ paddingHorizontal: pad, paddingVertical: isPhone ? 16 : 24 }}>
                <Text style={{ fontSize: isPhone ? 22 : 26, fontWeight: '700', color: C.navy, marginBottom: 16 }}>
                    Hasabatlar
                </Text>
                <View style={{ gap: 14 }}>
                    {reports.map((r) => (
                        <TouchableOpacity
                            key={r.id}
                            onPress={() =>
                                r.ready ? setOpen(r.id) : Alert.alert(r.title, 'Bu hasabat taýýarlanýar')
                            }
                            className="flex-row items-center"
                            style={{
                                backgroundColor: C.white,
                                borderWidth: 1,
                                borderColor: C.line,
                                borderRadius: radius,
                                padding: isPhone ? 16 : 20,
                                opacity: r.ready ? 1 : 0.6,
                            }}
                        >
                            <View
                                className="items-center justify-center"
                                style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: C.mist }}
                            >
                                <Ionicons name={r.icon} size={26} color={C.brand} />
                            </View>
                            <View className="flex-1" style={{ marginLeft: 16 }}>
                                <View className="flex-row items-center" style={{ gap: 8 }}>
                                    <Text style={{ flexShrink: 1, fontSize: isPhone ? 17 : 19, fontWeight: '700', color: C.ink }}>{r.title}</Text>
                                    {r.adminOnly && (
                                        <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: C.navy }}>
                                            <Text style={{ fontSize: 11, fontWeight: '700', color: '#fff', letterSpacing: 0.5 }}>ADMIN</Text>
                                        </View>
                                    )}
                                </View>
                                <Text style={{ marginTop: 2, fontSize: isPhone ? 14 : 15, color: C.muted }}>
                                    {r.ready ? r.subtitle : 'Taýýarlanýar'}
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={22} color={C.placeholder} />
                        </TouchableOpacity>
                    ))}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

// ---------------- Günlük hasabat (daily report) ----------------
// 1253.5 -> "1 253,50", 1200 -> "1 200"
const fmtMoney = (n) => {
    const v = Math.round((Number(n) || 0) * 100) / 100;
    const [int, dec] = Math.abs(v).toFixed(2).split('.');
    const s = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (dec === '00' ? '' : `,${dec}`);
    return v < 0 ? `-${s}` : s;
};
const dmy = (d) => `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
const sameDay = (a, b) => a.toDateString() === b.toDateString();

function DailyReport({ onBack }) {
    const { pad, radius, isPhone, twoLineRows } = useLayout();
    // small tablet in portrait: customer goes under the product instead of its own column
    const narrow = twoLineRows;
    const profile = useSelector((s) => s.auth?.profile ?? null);
    const [day, setDay] = useState(() => new Date());
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [newestFirst, setNewestFirst] = useState(true); // SAGAT sort, latest on top by default
    const load = useCallback(async (d) => {
        setLoading(true);
        setError(null);
        try {
            setData(await fetchDaily(d));
        } catch (e) {
            setData(null);
            setError(e?.message || String(e));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load(day);
    }, [day, load]);

    const shift = (n) => {
        const d = new Date(day);
        d.setDate(d.getDate() + n);
        if (d > new Date()) return; // no future days
        setDay(d);
    };
    const isToday = sameDay(day, new Date());

    // sort documents by time (lines of one document keep their order)
    const rows = [...(data?.rows || [])].sort((a, b) => {
        const ka = `${a.time} ${a.number}`;
        const kb = `${b.time} ${b.number}`;
        if (ka === kb) return 0;
        return (ka < kb ? -1 : 1) * (newestFirst ? -1 : 1);
    });
    // administrator: all sellers in one list, seller name under the time
    const all = !!data?.all;
    const totals = Object.entries(data?.totals || {});
    const userName = data?.user || profile?.user?.name || '';

    const cols = { time: all ? 92 : 70, qty: 56, sum: 120, customer: 220 };
    const headText = { fontSize: 13, fontWeight: '700', color: C.text2 };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['left', 'right']}>
            <ScrollView contentContainerStyle={{ paddingHorizontal: pad, paddingVertical: isPhone ? 16 : 24 }}>
                {/* Title + back + refresh */}
                <View className="flex-row items-center" style={{ marginBottom: 16 }}>
                    <TouchableOpacity
                        onPress={onBack}
                        accessibilityLabel="Yza"
                        className="items-center justify-center"
                        style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: C.white, borderWidth: 1, borderColor: C.line }}
                    >
                        <Ionicons name="arrow-back" size={22} color={C.text2} />
                    </TouchableOpacity>
                    <Text style={{ flex: 1, marginLeft: 12, fontSize: isPhone ? 20 : 24, fontWeight: '700', color: C.navy }}>
                        Günlük hasabat
                    </Text>
                    <TouchableOpacity
                        onPress={() => load(day)}
                        disabled={loading}
                        accessibilityLabel="Täzele"
                        className="items-center justify-center"
                        style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: C.white, borderWidth: 1, borderColor: C.line }}
                    >
                        <Ionicons name="refresh" size={22} color={C.text2} />
                    </TouchableOpacity>
                </View>

                {/* Day picker */}
                <View className="flex-row items-center justify-between" style={{ backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 4 }}>
                    <TouchableOpacity onPress={() => shift(-1)} accessibilityLabel="Öňki gün" className="items-center justify-center" style={{ width: 48, height: 44 }}>
                        <Ionicons name="chevron-back" size={24} color={C.brand} />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setDay(new Date())} className="items-center">
                        <Text style={{ fontSize: 18, fontWeight: '700', color: C.ink }}>{dmy(day)}</Text>
                        <Text style={{ fontSize: 13, color: C.muted }}>{isToday ? 'Şu gün' : 'Şu güne geç'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={() => shift(1)}
                        disabled={isToday}
                        accessibilityLabel="Indiki gün"
                        className="items-center justify-center"
                        style={{ width: 48, height: 44, opacity: isToday ? 0.3 : 1 }}
                    >
                        <Ionicons name="chevron-forward" size={24} color={C.brand} />
                    </TouchableOpacity>
                </View>

                {loading && <ActivityIndicator size="large" color={C.brand} style={{ marginTop: 40 }} />}

                {!!error && !loading && (
                    <View className="flex-row items-start mt-5 p-4" style={{ backgroundColor: C.redBg, borderWidth: 1, borderColor: '#FECACA', borderRadius: 16 }}>
                        <Ionicons name="alert-circle-outline" size={22} color={C.red} />
                        <Text style={{ marginLeft: 10, fontSize: 16, color: C.red, flex: 1 }}>{error}</Text>
                    </View>
                )}

                {data && !loading && (
                    <View className="overflow-hidden" style={{ marginTop: 16, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: radius }}>
                        {/* Header: GÜNLÜK HASABAT / user / date / JEMI */}
                        <View style={{ padding: isPhone ? 16 : 20, backgroundColor: C.navy }}>
                            <View className="flex-row items-center justify-between">
                                <Text style={{ fontSize: isPhone ? 16 : 18, fontWeight: '700', color: C.mistBorder, letterSpacing: 1 }}>GÜNLÜK HASABAT</Text>
                                <Text style={{ fontSize: isPhone ? 15 : 17, fontWeight: '700', color: '#fff' }} numberOfLines={1}>
                                    {all ? 'ÄHLI SATYJYLAR' : String(userName).toUpperCase()}
                                </Text>
                            </View>
                            <View className="flex-row items-end justify-between" style={{ marginTop: 10 }}>
                                <View>
                                    <Text style={{ fontSize: 15, color: '#C7D7F5' }}>{dmy(day)}</Text>
                                    <Text style={{ fontSize: 13, color: '#C7D7F5' }}>{data.documents || 0} resminama{all ? ` · ${data.sellers || 0} satyjy` : ''}</Text>
                                </View>
                                <View className="items-end">
                                    {totals.length === 0 ? (
                                        <Text style={{ fontSize: isPhone ? 22 : 26, fontWeight: '700', color: '#fff' }}>JEMI: 0</Text>
                                    ) : (
                                        totals.map(([cur, sum]) => (
                                            <Text key={cur} style={{ fontSize: isPhone ? 22 : 26, fontWeight: '700', color: '#fff' }}>
                                                JEMI: {fmtMoney(sum)} <Text style={{ fontSize: 15, fontWeight: '500' }}>{cur}</Text>
                                            </Text>
                                        ))
                                    )}
                                </View>
                            </View>
                        </View>

                        {rows.length === 0 && (
                            <Text style={{ padding: 24, textAlign: 'center', fontSize: 16, color: C.muted }}>Bu gün satuw ýok</Text>
                        )}

                        {/* Phone: sort toggle (tablet: tap the SAGAT header) */}
                        {isPhone && rows.length > 0 && (
                            <TouchableOpacity
                                onPress={() => setNewestFirst((v) => !v)}
                                className="flex-row items-center"
                                style={{ paddingHorizontal: 16, height: 44, backgroundColor: C.head }}
                            >
                                <Text style={headText}>SAGAT</Text>
                                <Ionicons name={newestFirst ? 'arrow-down' : 'arrow-up'} size={14} color={C.text2} style={{ marginLeft: 4 }} />
                                <Text style={{ marginLeft: 8, fontSize: 13, color: C.muted }}>{newestFirst ? 'Iň täzesi ýokarda' : 'Iň könesi ýokarda'}</Text>
                            </TouchableOpacity>
                        )}

                        {/* Tablet: table SAGAT | HARYT | SANY | BAHASY | MÜŞDERI */}
                        {!isPhone && rows.length > 0 && (
                            <View className="flex-row items-center" style={{ paddingHorizontal: 20, paddingVertical: 10, backgroundColor: C.head, gap: 10 }}>
                                <TouchableOpacity
                                    onPress={() => setNewestFirst((v) => !v)}
                                    accessibilityLabel="Sagat boýunça tertiple"
                                    className="flex-row items-center"
                                    style={{ width: cols.time, height: 32 }}
                                >
                                    <Text style={headText}>SAGAT</Text>
                                    <Ionicons name={newestFirst ? 'arrow-down' : 'arrow-up'} size={14} color={C.text2} style={{ marginLeft: 4 }} />
                                </TouchableOpacity>
                                <View style={{ flex: 1, minWidth: 0 }}>
                                    <Text style={headText}>{narrow ? 'HARYT / MÜŞDERI' : 'HARYT'}</Text>
                                </View>
                                <Text style={[headText, { width: cols.qty, textAlign: 'center' }]}>SANY</Text>
                                <Text style={[headText, { width: cols.sum, textAlign: 'right' }]}>BAHASY</Text>
                                {!narrow && <Text style={[headText, { width: cols.customer }]}>MÜŞDERI</Text>}
                            </View>
                        )}

                        {rows.map((r, i) => {
                            const zebra = i % 2 === 0 ? C.white : C.zebra;
                            const saved = !r.posted && (
                                <View style={{ alignSelf: 'flex-start', marginTop: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: C.orangeBg }}>
                                    <Text style={{ fontSize: 12, fontWeight: '600', color: C.orange }}>Ýazyldy</Text>
                                </View>
                            );
                            const seller = all && !!r.seller && (
                                <View className="flex-row items-center" style={{ marginTop: 2 }}>
                                    <Ionicons name="person-outline" size={12} color={C.brand} />
                                    <Text numberOfLines={1} style={{ marginLeft: 3, flexShrink: 1, fontSize: 12, fontWeight: '600', color: C.brand }}>
                                        {r.seller}
                                    </Text>
                                </View>
                            );
                            if (isPhone) {
                                return (
                                    <View key={`${r.number}-${i}`} style={{ paddingHorizontal: 16, paddingVertical: 12, backgroundColor: zebra, borderTopWidth: 1, borderTopColor: C.lineSoft }}>
                                        <View className="flex-row items-start justify-between">
                                            <View style={{ flexShrink: 1, marginRight: 8 }}>
                                                <Text style={{ fontSize: 14, color: C.muted }}>{r.time}</Text>
                                                {seller}
                                            </View>
                                            <Text style={{ fontSize: 16, fontWeight: '700', color: C.ink }}>
                                                {fmtQty(r.qty)} sany · {fmtMoney(r.price)} {r.currency}
                                            </Text>
                                        </View>
                                        <Text style={{ marginTop: 4, fontSize: 16, color: C.ink }}>{r.product}</Text>
                                        <Text style={{ marginTop: 2, fontSize: 14, color: C.label }}>{r.customer}</Text>
                                        {saved}
                                    </View>
                                );
                            }
                            return (
                                <View key={`${r.number}-${i}`} className="flex-row items-start" style={{ paddingHorizontal: 20, paddingVertical: 12, backgroundColor: zebra, borderTopWidth: 1, borderTopColor: C.lineSoft, gap: 10 }}>
                                    <View style={{ width: cols.time }}>
                                        <Text style={{ fontSize: 16, color: C.text2 }}>{r.time}</Text>
                                        {seller}
                                        {saved}
                                    </View>
                                    <View style={{ flex: 1, minWidth: 0 }}>
                                        <Text style={{ fontSize: 16, color: C.ink }}>{r.product}</Text>
                                        {narrow && <Text style={{ marginTop: 2, fontSize: 14, color: C.label }}>{r.customer}</Text>}
                                    </View>
                                    <Text style={{ width: cols.qty, textAlign: 'center', fontSize: 16, color: C.ink }}>{fmtQty(r.qty)}</Text>
                                    <Text style={{ width: cols.sum, textAlign: 'right', fontSize: 16, fontWeight: '600', color: C.ink }}>
                                        {fmtMoney(r.price)} {r.currency}
                                    </Text>
                                    {!narrow && <Text style={{ width: cols.customer, fontSize: 15, color: C.label }}>{r.customer}</Text>}
                                </View>
                            );
                        })}
                    </View>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}
