// One day + one warehouse (default Merkez Ammar), lines grouped by a partner (customer / supplier).
// Used by «Ammar satuwlary» (StoreSalesReport) and «Satyn alyşlar» (PurchasesReport) — administrator only.
//
// props:
//   title        screen title, e.g. 'Ammar satuwlary'
//   headTitle    dark header title, e.g. 'AMMAR SATUWLARY'
//   fetchData    (date, warehouseId) => Promise<{ warehouse, warehouseId, documents, totals, groups, [countKey] }>
//   countKey     response field with the number of partners ('customers' / 'suppliers')
//   countLabel   'müşderi' / 'üpjünçi'
//   partyLabel   column header, e.g. 'MÜŞDERI / HARYT'
//   partyIcon    Ionicons name for the partner row
//   emptyText    text when nothing was found
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@react-native-vector-icons/ionicons';
import { fmtQty, MAIN_WAREHOUSE } from '../../api/stock';
import { fetchWarehouses } from '../../api/transfer';
import { C } from '../../theme/colors';
import { useLayout } from '../../theme/useLayout';
import { ScreenTitle, ErrorBox, FieldLabel, WarehouseSelect, dmy } from './common';

// 1253.5 -> "1 253,50", 1200 -> "1 200"
const fmtMoney = (n) => {
    const v = Math.round((Number(n) || 0) * 100) / 100;
    const [int, dec] = Math.abs(v).toFixed(2).split('.');
    const s = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (dec === '00' ? '' : `,${dec}`);
    return v < 0 ? `-${s}` : s;
};
const sameDay = (a, b) => a.toDateString() === b.toDateString();
const totalsText = (totals) => (totals || []).map((t) => `${fmtMoney(t.sum)} ${t.currency}`).join(' · ');

export default function GroupedDayReport({ onBack, title, headTitle, fetchData, countKey, countLabel, partyLabel, partyIcon, emptyText }) {
    const { pad, radius, isPhone, twoLineRows } = useLayout();
    const stack = twoLineRows; // filters one under the other on phone / small tablet

    const [day, setDay] = useState(() => new Date());
    const [warehouses, setWarehouses] = useState([]);
    const [whLoading, setWhLoading] = useState(true);
    const [warehouse, setWarehouse] = useState(null); // { id, name }; null until known
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    // warehouses list; default Merkez Ammar
    useEffect(() => {
        (async () => {
            try {
                const list = await fetchWarehouses();
                setWarehouses(list);
                const main = list.find((w) => w.name === MAIN_WAREHOUSE);
                if (main) setWarehouse((cur) => cur || { id: main.id, name: main.name });
            } catch (e) {
                // list only changes the filter; 1C still answers for Merkez Ammar
            } finally {
                setWhLoading(false);
            }
        })();
    }, []);

    const load = useCallback(async (d, w) => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetchData(d, w?.id);
            setData(res);
            // 1C chose the default warehouse -> show it in the filter
            if (!w && res.warehouseId) setWarehouse({ id: res.warehouseId, name: res.warehouse });
        } catch (e) {
            setData(null);
            setError(e?.message || String(e));
        } finally {
            setLoading(false);
        }
    }, [fetchData]);

    // wait for the warehouses list, then load (and reload on every filter change)
    useEffect(() => {
        if (whLoading) return;
        load(day, warehouse);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [day, warehouse?.id, whLoading]);

    const shift = (n) => {
        const d = new Date(day);
        d.setDate(d.getDate() + n);
        if (d > new Date()) return;
        setDay(d);
    };
    const isToday = sameDay(day, new Date());
    const groups = data?.groups || [];
    // narrow tablet (portrait): smaller number columns and fonts so the product name gets the room
    const narrow = twoLineRows;
    const cols = narrow ? { cur: 34, qty: 38, price: 78, sum: 88, gap: 6, left: 26, right: 14 } : { cur: 50, qty: 56, price: 104, sum: 116, gap: 10, left: 44, right: 20 };
    const numFont = narrow ? 14 : 16;
    const headText = { fontSize: narrow ? 12 : 13, fontWeight: '700', color: C.text2 };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['left', 'right']}>
            <ScrollView contentContainerStyle={{ paddingHorizontal: pad, paddingVertical: isPhone ? 16 : 24 }}>
                <ScreenTitle
                    title={title}
                    onBack={onBack}
                    right={
                        <TouchableOpacity
                            onPress={() => load(day, warehouse)}
                            disabled={loading}
                            accessibilityLabel="Täzele"
                            className="items-center justify-center"
                            style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: C.white, borderWidth: 1, borderColor: C.line }}
                        >
                            <Ionicons name="refresh" size={22} color={C.text2} />
                        </TouchableOpacity>
                    }
                />

                {/* Filters: day + warehouse */}
                <View style={{ backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: radius, padding: isPhone ? 14 : 18, flexDirection: stack ? 'column' : 'row', gap: 12 }}>
                    <View style={stack ? null : { flex: 1, minWidth: 0 }}>
                        <FieldLabel>SENE</FieldLabel>
                        <View className="flex-row items-center justify-between" style={{ height: 52, backgroundColor: C.white, borderWidth: 1.5, borderColor: C.border, borderRadius: 14 }}>
                            <TouchableOpacity onPress={() => shift(-1)} accessibilityLabel="Öňki gün" className="items-center justify-center" style={{ width: 48, height: 50 }}>
                                <Ionicons name="chevron-back" size={22} color={C.brand} />
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => setDay(new Date())} className="items-center">
                                <Text style={{ fontSize: 17, fontWeight: '700', color: C.ink }}>{dmy(day)}</Text>
                                <Text style={{ fontSize: 12, color: C.muted }}>{isToday ? 'Şu gün' : 'Şu güne geç'}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => shift(1)} disabled={isToday} accessibilityLabel="Indiki gün" className="items-center justify-center" style={{ width: 48, height: 50, opacity: isToday ? 0.3 : 1 }}>
                                <Ionicons name="chevron-forward" size={22} color={C.brand} />
                            </TouchableOpacity>
                        </View>
                    </View>
                    <WarehouseSelect
                        label="AMMAR"
                        value={warehouse}
                        onChange={(w) => w && setWarehouse(w)}
                        warehouses={warehouses}
                        loading={whLoading}
                        style={stack ? { flex: 0 } : null}
                    />
                </View>

                {loading && <ActivityIndicator size="large" color={C.brand} style={{ marginTop: 40 }} />}
                {!loading && <ErrorBox text={error} />}

                {data && !loading && (
                    <View className="overflow-hidden" style={{ marginTop: 16, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: radius }}>
                        {/* Header */}
                        <View style={{ padding: isPhone ? 16 : 20, backgroundColor: C.navy }}>
                            <View className="flex-row items-center justify-between" style={{ gap: 10 }}>
                                <Text style={{ fontSize: isPhone ? 16 : 18, fontWeight: '700', color: C.mistBorder, letterSpacing: 1 }}>{headTitle}</Text>
                                <Text numberOfLines={1} style={{ flexShrink: 1, fontSize: isPhone ? 14 : 17, fontWeight: '700', color: '#fff' }}>
                                    {String(data.warehouse || '').toUpperCase()}
                                </Text>
                            </View>
                            <View className="flex-row items-end justify-between" style={{ marginTop: 10 }}>
                                <View>
                                    <Text style={{ fontSize: 15, color: '#C7D7F5' }}>{dmy(day)}</Text>
                                    <Text style={{ fontSize: 13, color: '#C7D7F5' }}>
                                        {data[countKey] || 0} {countLabel} · {data.documents || 0} resminama
                                    </Text>
                                </View>
                                <View className="items-end">
                                    {data.totals.length === 0 ? (
                                        <Text style={{ fontSize: isPhone ? 22 : 26, fontWeight: '700', color: '#fff' }}>JEMI: 0</Text>
                                    ) : (
                                        data.totals.map((t) => (
                                            <Text key={t.currency} style={{ fontSize: isPhone ? 22 : 26, fontWeight: '700', color: '#fff' }}>
                                                JEMI: {fmtMoney(t.sum)} <Text style={{ fontSize: 15, fontWeight: '500' }}>{t.currency}</Text>
                                            </Text>
                                        ))
                                    )}
                                </View>
                            </View>
                        </View>

                        {groups.length === 0 && (
                            <Text style={{ padding: 24, textAlign: 'center', fontSize: 16, color: C.muted }}>{emptyText}</Text>
                        )}

                        {/* Tablet column header */}
                        {!isPhone && groups.length > 0 && (
                            <View className="flex-row items-center" style={{ paddingLeft: narrow ? 14 : 20, paddingRight: cols.right, paddingVertical: 10, backgroundColor: C.head, gap: cols.gap }}>
                                <Text style={[headText, { flex: 1 }]}>{partyLabel}</Text>
                                <Text style={[headText, { width: cols.cur }]}>PUL</Text>
                                <Text style={[headText, { width: cols.qty, textAlign: 'center' }]}>SANY</Text>
                                <Text style={[headText, { width: cols.price, textAlign: 'right' }]}>BAHASY</Text>
                                <Text style={[headText, { width: cols.sum, textAlign: 'right' }]}>JEMI</Text>
                            </View>
                        )}

                        {groups.map((g, gi) => (
                            <View key={`${g.customer}-${gi}`}>
                                {/* Customer row with its total */}
                                <View className="flex-row items-center" style={{ paddingHorizontal: isPhone ? 14 : 20, paddingVertical: 11, backgroundColor: C.mist, borderTopWidth: 1, borderTopColor: C.mistBorder, gap: 6 }}>
                                    <Ionicons name={partyIcon} size={16} color={C.brand} />
                                    <Text style={{ flex: 1, fontSize: isPhone ? 15 : 16, fontWeight: '700', color: C.navy }}>{g.customer}</Text>
                                    <Text style={{ fontSize: isPhone ? 15 : 16, fontWeight: '700', color: C.navy }}>{totalsText(g.totals)}</Text>
                                </View>

                                {(g.items || []).map((r, i) => {
                                    const zebra = i % 2 === 0 ? C.white : C.zebra;
                                    if (isPhone) {
                                        return (
                                            <View key={`${r.number}-${i}`} style={{ paddingLeft: 30, paddingRight: 14, paddingVertical: 10, backgroundColor: zebra, borderTopWidth: 1, borderTopColor: C.lineSoft }}>
                                                <Text style={{ fontSize: 15, color: C.ink }}>{r.product}</Text>
                                                <View className="flex-row justify-between" style={{ marginTop: 3 }}>
                                                    <Text style={{ fontSize: 14, color: C.muted }}>
                                                        {fmtQty(r.qty)} × {fmtMoney(r.price)} {r.currency}
                                                    </Text>
                                                    <Text style={{ fontSize: 15, fontWeight: '700', color: C.ink }}>
                                                        {fmtMoney(r.sum)} {r.currency}
                                                    </Text>
                                                </View>
                                            </View>
                                        );
                                    }
                                    return (
                                        <View key={`${r.number}-${i}`} className="flex-row items-start" style={{ paddingLeft: cols.left, paddingRight: cols.right, paddingVertical: 10, backgroundColor: zebra, borderTopWidth: 1, borderTopColor: C.lineSoft, gap: cols.gap }}>
                                            <View style={{ flex: 1, minWidth: 0 }}>
                                                <Text style={{ fontSize: narrow ? 15 : 16, color: C.ink }}>{r.product}</Text>
                                            </View>
                                            <Text style={{ width: cols.cur, fontSize: narrow ? 12 : 14, color: C.muted, marginTop: 1 }}>{r.currency}</Text>
                                            <Text style={{ width: cols.qty, textAlign: 'center', fontSize: numFont, color: C.ink }}>{fmtQty(r.qty)}</Text>
                                            <Text style={{ width: cols.price, textAlign: 'right', fontSize: numFont, color: C.ink }}>{fmtMoney(r.price)}</Text>
                                            <Text style={{ width: cols.sum, textAlign: 'right', fontSize: numFont, fontWeight: '600', color: C.ink }}>{fmtMoney(r.sum)}</Text>
                                        </View>
                                    );
                                })}
                            </View>
                        ))}
                    </View>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}
