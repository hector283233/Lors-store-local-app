import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Pressable, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Rect, Line, Text as SvgText } from 'react-native-svg';
import Ionicons from '@react-native-vector-icons/ionicons';
import { C, shadow } from '../theme/colors';
import { useLayout } from '../theme/useLayout';
import { MAIN_WAREHOUSE } from '../api/stock';
import {
    fetchDashboard,
    periodRange,
    todayTitle,
    toDMY,
    fmtMoney,
    sortCurrencies,
    pctChange,
} from '../api/dashboard';

// Administrator home page ("Panel"). Data: GET /mobileapi/dashboard (1C).

const PERIODS = [
    { id: 'day', label: 'Şu gün' },
    { id: 'week', label: 'Hepde' },
    { id: 'month', label: 'Aý' },
    { id: 'year', label: 'Ýyl' },
];
const STORE_COLORS = ['#1565D8', '#0EA5A4', '#8B5CF6', '#DB2777', '#0891B2', '#65A30D'];
const MAIN_COLOR = '#D97706'; // Merkez Ammar
const SECOND = '#0E7C7B'; // color for the 2nd currency (M)
const ORANGE_TEXT = '#B45309';
const AMBER_BG = '#FFF7ED';
const AMBER_BORDER = '#FCD9A8';

const isMain = (store) => String(store || '').trim().toLowerCase() === MAIN_WAREHOUSE.toLowerCase();

// ---------- small building blocks ----------
function Card({ title, right, children, style }) {
    const { isPhone, radius } = useLayout();
    return (
        <View
            style={[
                { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: radius, padding: isPhone ? 16 : 20 },
                style,
            ]}
        >
            {(title || right) && (
                <View className="flex-row items-center justify-between" style={{ marginBottom: 14, gap: 8 }}>
                    <Text style={{ flexShrink: 1, fontSize: isPhone ? 17 : 19, fontWeight: '700', color: C.navy }}>{title}</Text>
                    {right}
                </View>
            )}
            {children}
        </View>
    );
}

// "985 900 TMT" over "3 950 M"
function Sums({ sums, currencies, size = 16, color = C.ink, align = 'flex-end', secondColor = SECOND }) {
    const list = currencies.filter((c) => Number(sums?.[c]));
    if (list.length === 0) list.push(currencies[0] || 'TMT');
    return (
        <View style={{ alignItems: align }}>
            {list.map((c, i) => (
                <Text
                    key={c}
                    style={{
                        fontSize: i === 0 ? size : size - 2,
                        fontWeight: '700',
                        color: i === 0 ? color : secondColor,
                        fontVariant: ['tabular-nums'],
                    }}
                >
                    {fmtMoney(sums?.[c])} <Text style={{ fontSize: 11, fontWeight: '500' }}>{c}</Text>
                </Text>
            ))}
        </View>
    );
}

function Bar({ pct, color, height = 10 }) {
    return (
        <View style={{ height, borderRadius: height / 2, backgroundColor: C.lineSoft, overflow: 'hidden' }}>
            <View style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height, borderRadius: height / 2, backgroundColor: color }} />
        </View>
    );
}

function Change({ value, onDark }) {
    if (value == null || !isFinite(value)) return null;
    const good = value >= 0;
    const fg = onDark ? (good ? '#DCFCE7' : '#FEE2E2') : good ? C.green : C.red;
    const bg = onDark ? 'rgba(255,255,255,0.16)' : good ? C.greenBg : C.redBg;
    return (
        <View className="flex-row items-center self-start" style={{ marginTop: 8, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: bg }}>
            <Ionicons name={good ? 'trending-up' : 'trending-down'} size={13} color={fg} />
            <Text style={{ marginLeft: 4, fontSize: 12, fontWeight: '700', color: fg }}>
                {good ? '+' : '−'}
                {Math.abs(value).toFixed(1).replace('.', ',')}%
            </Text>
        </View>
    );
}

// Simple bar chart (react-native-svg). values: number[], labels: string[] (shown sparsely)
function BarChart({ values, labels, color, height = 120 }) {
    const [width, setWidth] = useState(0);
    const max = Math.max(1, ...values);
    const iMax = values.indexOf(Math.max(...values));
    const pb = 16;
    const bw = values.length ? width / values.length : 0;
    const every = Math.max(1, Math.ceil(values.length / 6));
    return (
        <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }}>
            {width > 0 && (
                <Svg width={width} height={height}>
                    <Line x1={0} y1={height - pb} x2={width} y2={height - pb} stroke={C.line} strokeWidth={1} />
                    {values.map((v, i) => {
                        const h = ((height - pb - 6) * v) / max;
                        return (
                            <Rect
                                key={i}
                                x={i * bw + bw * 0.18}
                                y={height - pb - h}
                                width={Math.max(1, bw * 0.64)}
                                height={h}
                                rx={1.5}
                                fill={color}
                                opacity={i === iMax && v > 0 ? 1 : 0.75}
                            />
                        );
                    })}
                    {labels.map((l, i) =>
                        i % every === 0 || i === labels.length - 1 ? (
                            <SvgText key={`l${i}`} x={i * bw + bw / 2} y={height - 3} fontSize={9} fill={C.muted} textAnchor="middle">
                                {l}
                            </SvgText>
                        ) : null
                    )}
                </Svg>
            )}
        </View>
    );
}

// list of buckets between from..to: days (<= 62 days) or months
function buildBuckets(from, to) {
    const start = new Date(`${from}T00:00:00`);
    const end = new Date(`${to}T00:00:00`);
    const days = Math.round((end - start) / 86400000) + 1;
    const out = [];
    if (days <= 62) {
        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
            const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            out.push({ key: iso, label: String(d.getDate()) });
        }
        return { byMonth: false, buckets: out };
    }
    for (let d = new Date(start.getFullYear(), start.getMonth(), 1); d <= end; d.setMonth(d.getMonth() + 1)) {
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        out.push({ key, label: String(d.getMonth() + 1) });
    }
    return { byMonth: true, buckets: out };
}

// ---------- screen ----------
export default function AdminDashboardScreen() {
    const { isPhone, pad, gap } = useLayout();
    const [period, setPeriod] = useState('month');
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [showAllSellers, setShowAllSellers] = useState(false);
    const [topBy, setTopBy] = useState('sum'); // 'sum' | 'qty'

    const range = useMemo(() => periodRange(period), [period]);

    const load = useCallback(
        async (pull = false) => {
            pull ? setRefreshing(true) : setLoading(true);
            setError(null);
            try {
                setData(await fetchDashboard(range.from, range.to));
            } catch (e) {
                setError(e?.message || String(e));
            } finally {
                pull ? setRefreshing(false) : setLoading(false);
            }
        },
        [range]
    );

    useEffect(() => {
        load();
    }, [load]);

    // ----- derived data -----
    const view = useMemo(() => {
        if (!data) return null;
        const t = data.totals || {};
        const allCur = [];
        const collect = (m) => m && Object.keys(m).forEach((c) => allCur.push(c));
        [t.sales, t.income, data.payment?.cash, data.payment?.credit].forEach(collect);
        (data.stores || []).forEach((s) => collect(s.sums));
        (data.cash || []).forEach((k) => allCur.push(k.currency));
        const currencies = sortCurrencies(allCur.length ? allCur : ['TMT']);
        const main = currencies[0];

        // stores: sorted by main currency; color per store
        const stores = [...(data.stores || [])].sort((a, b) => (b.sums?.[main] || 0) - (a.sums?.[main] || 0));
        const colorOf = {};
        let ci = 0;
        stores.forEach((s) => {
            colorOf[s.store] = isMain(s.store) ? MAIN_COLOR : STORE_COLORS[ci++ % STORE_COLORS.length];
        });

        // daily charts per store (main currency)
        const { byMonth, buckets } = buildBuckets(data.from || range.from, data.to || range.to);
        const charts = stores.map((s) => {
            const map = {};
            (data.daily || [])
                .filter((d) => d.store === s.store && d.currency === main)
                .forEach((d) => {
                    const k = byMonth ? d.date.slice(0, 7) : d.date;
                    map[k] = (map[k] || 0) + (Number(d.sum) || 0);
                });
            return { store: s.store, sums: s.sums, color: colorOf[s.store], values: buckets.map((b) => map[b.key] || 0) };
        });

        // cash registers grouped by store (Merkez Ammar keeps its place but is highlighted)
        const cashStores = [];
        const grand = {};
        (data.cash || []).forEach((k) => {
            let g = cashStores.find((x) => x.store === k.store);
            if (!g) cashStores.push((g = { store: k.store, rows: [], totals: {} }));
            g.rows.push(k);
            g.totals[k.currency] = (g.totals[k.currency] || 0) + (Number(k.amount) || 0);
            grand[k.currency] = (grand[k.currency] || 0) + (Number(k.amount) || 0);
        });

        const sellers = [...(data.sellers || [])].sort((a, b) => (b.sums?.[main] || 0) - (a.sums?.[main] || 0));
        return { t, currencies, main, stores, colorOf, charts, buckets, byMonth, cashStores, grand, sellers };
    }, [data, range]);

    const top10 = useMemo(() => {
        if (!data || !view) return [];
        const list = [...(data.topProducts || [])];
        list.sort((a, b) => (topBy === 'qty' ? b.qty - a.qty : (b.sums?.[view.main] || 0) - (a.sums?.[view.main] || 0)));
        return list.slice(0, 10);
    }, [data, view, topBy]);

    // ----- UI -----
    const twoCols = !isPhone;
    const fsSmall = isPhone ? 13 : 14;

    const segmented = (
        <View className="flex-row" style={{ flex: isPhone ? undefined : 1, gap: 4, padding: 4, backgroundColor: '#E9EEF6', borderRadius: 13 }}>
            {PERIODS.map((p) => {
                const on = period === p.id;
                return (
                    <Pressable
                        key={p.id}
                        onPress={() => setPeriod(p.id)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        style={[
                            { flex: 1, height: isPhone ? 40 : 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.white : 'transparent' },
                            on ? shadow(2, '#0F172A') : null,
                        ]}
                    >
                        <Text style={{ fontSize: isPhone ? 14 : 15, fontWeight: on ? '700' : '500', color: on ? C.brand : C.label }}>{p.label}</Text>
                    </Pressable>
                );
            })}
        </View>
    );

    const rangeBox = (
        <View
            className="flex-row items-center"
            style={{ height: isPhone ? 44 : 52, paddingHorizontal: 14, borderWidth: 1.5, borderColor: C.border, borderRadius: 12, backgroundColor: C.white }}
        >
            <Ionicons name="calendar-outline" size={18} color={C.muted} />
            <Text style={{ marginLeft: 8, fontSize: isPhone ? 14 : 15, color: C.ink }}>
                {range.from === range.to ? toDMY(range.from) : `${toDMY(range.from)} – ${toDMY(range.to)}`}
            </Text>
        </View>
    );

    const kpi = (title, icon, sumsOrCount, prev, hero, isCount) => {
        const fg = hero ? '#fff' : C.ink;
        const lab = hero ? C.mistBorder : C.label;
        const change = isCount ? pctChange(sumsOrCount, prev) : pctChange(sumsOrCount?.[view.main], prev?.[view.main]);
        return (
            <View
                style={[
                    {
                        flexBasis: isPhone ? (hero ? '100%' : '47%') : 0,
                        flexGrow: 1,
                        backgroundColor: hero ? C.brand : C.white,
                        borderWidth: hero ? 0 : 1,
                        borderColor: C.line,
                        borderRadius: isPhone ? 16 : 20,
                        padding: isPhone ? 14 : 18,
                    },
                    hero ? shadow(6, C.brand) : null,
                ]}
            >
                <View className="flex-row items-center" style={{ marginBottom: 8 }}>
                    <Ionicons name={icon} size={18} color={lab} />
                    <Text style={{ marginLeft: 6, fontSize: fsSmall, fontWeight: '500', color: lab }}>{title}</Text>
                </View>
                {isCount ? (
                    <Text style={{ fontSize: isPhone ? 22 : 26, fontWeight: '700', color: fg }}>
                        {sumsOrCount ?? 0} <Text style={{ fontSize: 13, fontWeight: '500' }}>resminama</Text>
                    </Text>
                ) : (
                    <Sums sums={sumsOrCount} currencies={view.currencies} size={isPhone ? 20 : 24} color={fg} align="flex-start" secondColor={hero ? '#C7F0EF' : SECOND} />
                )}
                <Change value={change} onDark={hero} />
            </View>
        );
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['left', 'right']}>
            <ScrollView
                contentContainerStyle={{ padding: pad, gap, paddingBottom: 32 }}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[C.brand]} />}
            >
                {/* Title */}
                <View className="flex-row items-end justify-between">
                    <View>
                        <Text style={{ fontSize: fsSmall, color: C.muted }}>{todayTitle()}</Text>
                        <Text style={{ fontSize: isPhone ? 22 : 28, fontWeight: '700', color: C.navy }}>Umumy görnüş</Text>
                    </View>
                    <TouchableOpacity
                        onPress={() => load()}
                        disabled={loading}
                        accessibilityLabel="Täzele"
                        className="items-center justify-center"
                        style={{ width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: C.line, backgroundColor: C.white }}
                    >
                        {loading ? <ActivityIndicator color={C.brand} /> : <Ionicons name="refresh" size={20} color={C.text2} />}
                    </TouchableOpacity>
                </View>

                {/* Period */}
                {isPhone ? (
                    <View style={{ gap: 10 }}>
                        {segmented}
                        {rangeBox}
                    </View>
                ) : (
                    <View className="flex-row items-center" style={{ gap: 14 }}>
                        {segmented}
                        {rangeBox}
                    </View>
                )}

                {!!error && (
                    <View className="flex-row items-start p-4" style={{ backgroundColor: C.redBg, borderWidth: 1, borderColor: '#FECACA', borderRadius: 16 }}>
                        <Ionicons name="alert-circle-outline" size={22} color={C.red} />
                        <Text style={{ marginLeft: 10, fontSize: 16, color: C.red, flex: 1 }}>{error}</Text>
                    </View>
                )}

                {!view && loading && <ActivityIndicator size="large" color={C.brand} style={{ marginTop: 40 }} />}

                {view && (
                    <>
                        {/* KPI tiles */}
                        <View className="flex-row flex-wrap" style={{ gap: isPhone ? 12 : 14 }}>
                            {kpi('Jemi satuw', 'receipt-outline', view.t.sales, view.t.salesPrev, true)}
                            {kpi('Gelen pul', 'cash-outline', view.t.income, view.t.incomePrev, false)}
                            {kpi('Satuw sany', 'document-text-outline', view.t.count, view.t.countPrev, false, true)}
                        </View>

                        {/* Daily charts per store */}
                        <Card
                            title={`Satuwlar · ${view.byMonth ? 'aýlar' : 'günler'} boýunça · dükanlar`}
                            right={<Text style={{ fontSize: 13, color: C.muted }}>{view.main}</Text>}
                        >
                            {view.charts.length === 0 ? (
                                <Text style={{ color: C.muted, fontSize: 15 }}>Bu döwürde satuw ýok</Text>
                            ) : (
                                <View className="flex-row flex-wrap" style={{ gap: 12 }}>
                                    {view.charts.map((ch) => (
                                        <View
                                            key={ch.store}
                                            style={{ flexBasis: twoCols ? '48%' : '100%', flexGrow: 1, borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 14 }}
                                        >
                                            <View className="flex-row justify-between items-start" style={{ marginBottom: 10, gap: 8 }}>
                                                <View className="flex-row items-center" style={{ flexShrink: 1 }}>
                                                    <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: ch.color }} />
                                                    <Text style={{ marginLeft: 8, fontSize: 15, fontWeight: '700', color: C.ink, flexShrink: 1 }}>{ch.store}</Text>
                                                </View>
                                                <Sums sums={ch.sums} currencies={view.currencies} size={14} />
                                            </View>
                                            <BarChart values={ch.values} labels={view.buckets.map((b) => b.label)} color={ch.color} height={isPhone ? 110 : 120} />
                                        </View>
                                    ))}
                                </View>
                            )}
                        </Card>

                        {/* Cash registers */}
                        <Card
                            title="Kassalardaky pul"
                            right={
                                <View className="flex-row items-center">
                                    <Ionicons name="refresh" size={14} color={C.muted} />
                                    <Text style={{ marginLeft: 4, fontSize: 13, color: C.muted }}>häzirki galyndy</Text>
                                </View>
                            }
                        >
                            <View className="flex-row flex-wrap" style={{ gap: 12, alignItems: 'flex-start' }}>
                                {view.cashStores.map((g) => {
                                    const main = isMain(g.store);
                                    return (
                                        <View
                                            key={g.store}
                                            style={{
                                                flexBasis: twoCols ? '48%' : '100%',
                                                flexGrow: 1,
                                                borderRadius: 14,
                                                padding: 14,
                                                backgroundColor: main ? AMBER_BG : C.white,
                                                borderWidth: main ? 1.5 : 1,
                                                borderColor: main ? AMBER_BORDER : C.line,
                                            }}
                                        >
                                            <View className="flex-row items-center flex-wrap" style={{ gap: 8, paddingBottom: 8 }}>
                                                <Ionicons name="storefront-outline" size={18} color={main ? ORANGE_TEXT : C.navy} />
                                                <Text style={{ fontSize: isPhone ? 15 : 16, fontWeight: '700', color: main ? ORANGE_TEXT : C.navy }}>{g.store}</Text>
                                                {main && (
                                                    <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: MAIN_COLOR }}>
                                                        <Text style={{ fontSize: 11, fontWeight: '700', color: '#fff' }}>ESASY AMMAR</Text>
                                                    </View>
                                                )}
                                            </View>
                                            {g.rows.map((r) => (
                                                <View
                                                    key={r.kassa}
                                                    className="flex-row justify-between items-baseline"
                                                    style={{ paddingVertical: 6, borderTopWidth: 1, borderTopColor: main ? '#FCE3C4' : C.lineSoft, gap: 8 }}
                                                >
                                                    <Text style={{ flexShrink: 1, fontSize: isPhone ? 14 : 15, color: C.text2 }}>{r.kassa}</Text>
                                                    <Text style={{ fontSize: isPhone ? 15 : 16, fontWeight: '700', color: C.ink }}>
                                                        {fmtMoney(r.amount, true)}{' '}
                                                        <Text style={{ fontSize: 12, color: r.currency === view.main ? C.brand : SECOND }}>{r.currency}</Text>
                                                    </Text>
                                                </View>
                                            ))}
                                            <View
                                                className="flex-row justify-between items-baseline"
                                                style={{ paddingTop: 8, borderTopWidth: 1.5, borderTopColor: main ? AMBER_BORDER : C.border, gap: 8 }}
                                            >
                                                <Text style={{ fontSize: 14, fontWeight: '700', color: C.label }}>Jemi</Text>
                                                <Text style={{ flexShrink: 1, textAlign: 'right', fontSize: isPhone ? 15 : 16, fontWeight: '700', color: main ? ORANGE_TEXT : C.navy }}>
                                                    {sortCurrencies(Object.keys(g.totals))
                                                        .map((c) => `${fmtMoney(g.totals[c], true)} ${c}`)
                                                        .join(' · ')}
                                                </Text>
                                            </View>
                                        </View>
                                    );
                                })}
                            </View>
                            <View
                                className="flex-row justify-between items-center"
                                style={{ marginTop: 14, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: C.navy, borderRadius: 12 }}
                            >
                                <Text style={{ fontSize: 15, fontWeight: '700', color: C.mistBorder }}>Ähli kassalar</Text>
                                <Sums sums={view.grand} currencies={view.currencies} size={isPhone ? 16 : 18} color="#fff" secondColor="#C7F0EF" />
                            </View>
                        </Card>

                        {/* Sales by store */}
                        <Card title="Dükanlar boýunça satuw">
                            {(() => {
                                const [c1, c2] = view.currencies;
                                const max1 = Math.max(1, ...view.stores.map((s) => s.sums?.[c1] || 0));
                                const max2 = Math.max(1, ...view.stores.map((s) => s.sums?.[c2] || 0));
                                const tot1 = view.stores.reduce((a, s) => a + (s.sums?.[c1] || 0), 0) || 1;
                                return (
                                    <View style={{ gap: 14 }}>
                                        {view.stores.map((s) => (
                                            <View key={s.store} style={{ gap: 6 }}>
                                                <View className="flex-row justify-between items-start" style={{ gap: 8 }}>
                                                    <View style={{ flexShrink: 1 }}>
                                                        <Text style={{ fontSize: isPhone ? 15 : 16, fontWeight: '500', color: C.ink }}>{s.store}</Text>
                                                        <Text style={{ fontSize: 12, color: C.muted }}>
                                                            {Math.round(((s.sums?.[c1] || 0) * 100) / tot1)}% ({c1}) · {s.count} satuw
                                                        </Text>
                                                    </View>
                                                    <Sums sums={s.sums} currencies={view.currencies} size={isPhone ? 15 : 16} />
                                                </View>
                                                <Bar pct={((s.sums?.[c1] || 0) * 100) / max1} color={view.colorOf[s.store]} />
                                                {c2 && <Bar pct={((s.sums?.[c2] || 0) * 100) / max2} color={SECOND} height={6} />}
                                            </View>
                                        ))}

                                        {/* Nagt / Kredit */}
                                        {(() => {
                                            const cash = data.payment?.cash || {};
                                            const credit = data.payment?.credit || {};
                                            const a = cash[c1] || 0;
                                            const b = credit[c1] || 0;
                                            const pa = a + b ? Math.round((a * 100) / (a + b)) : 0;
                                            const line = (m) =>
                                                view.currencies.filter((c) => m[c]).map((c) => `${fmtMoney(m[c])} ${c}`).join(' · ') || '0';
                                            return (
                                                <View style={{ gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.lineSoft }}>
                                                    <Text style={{ fontSize: 14, fontWeight: '500', color: C.label }}>Töleg görnüşi</Text>
                                                    <View className="flex-row" style={{ height: 14, borderRadius: 7, overflow: 'hidden', backgroundColor: C.lineSoft }}>
                                                        <View style={{ width: `${pa}%`, backgroundColor: C.brand }} />
                                                        <View style={{ width: `${a + b ? 100 - pa : 0}%`, backgroundColor: '#F59E0B' }} />
                                                    </View>
                                                    <View className="flex-row" style={{ gap: 10 }}>
                                                        <View style={{ flex: 1 }}>
                                                            <Text style={{ fontSize: 13, fontWeight: '700', color: C.text2 }}>● Nagt {pa}%</Text>
                                                            <Text style={{ fontSize: 13, color: C.text2 }}>{line(cash)}</Text>
                                                        </View>
                                                        <View style={{ flex: 1 }}>
                                                            <Text style={{ fontSize: 13, fontWeight: '700', color: ORANGE_TEXT }}>● Kredit {a + b ? 100 - pa : 0}%</Text>
                                                            <Text style={{ fontSize: 13, color: C.text2 }}>{line(credit)}</Text>
                                                        </View>
                                                    </View>
                                                </View>
                                            );
                                        })()}
                                    </View>
                                );
                            })()}
                        </Card>

                        {/* Sellers */}
                        <Card
                            title="Satyjylar boýunça satuw"
                            right={
                                view.sellers.length > 5 ? (
                                    <TouchableOpacity onPress={() => setShowAllSellers((v) => !v)} className="flex-row items-center" style={{ height: 36 }}>
                                        <Text style={{ fontSize: 14, fontWeight: '700', color: C.brand }}>{showAllSellers ? 'Azrak' : 'Hemmesi'}</Text>
                                        <Ionicons name={showAllSellers ? 'chevron-up' : 'chevron-forward'} size={16} color={C.brand} />
                                    </TouchableOpacity>
                                ) : null
                            }
                        >
                            {(showAllSellers ? view.sellers : view.sellers.slice(0, 5)).map((s, i) => {
                                const max = view.sellers[0]?.sums?.[view.main] || 1;
                                const ini = String(s.seller).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
                                const medal = ['#F59E0B', '#94A3B8', '#B45309'][i] || C.border;
                                return (
                                    <View key={s.seller} className="flex-row items-center" style={{ gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.lineSoft }}>
                                        <Text style={{ width: 22, textAlign: 'center', fontSize: 14, fontWeight: '700', color: medal }}>{i + 1}</Text>
                                        <View className="items-center justify-center" style={{ width: isPhone ? 38 : 42, height: isPhone ? 38 : 42, borderRadius: 21, backgroundColor: C.mist }}>
                                            <Text style={{ fontSize: 14, fontWeight: '700', color: C.brand }}>{ini || '?'}</Text>
                                        </View>
                                        <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
                                            <View className="flex-row justify-between items-start" style={{ gap: 8 }}>
                                                <View style={{ flexShrink: 1 }}>
                                                    <Text style={{ fontSize: isPhone ? 15 : 16, fontWeight: '700', color: C.ink }}>{s.seller}</Text>
                                                    <Text style={{ fontSize: 13, color: C.muted }}>
                                                        {s.store} · {s.count} satuw
                                                    </Text>
                                                </View>
                                                <Sums sums={s.sums} currencies={view.currencies} size={isPhone ? 15 : 16} />
                                            </View>
                                            <Bar pct={((s.sums?.[view.main] || 0) * 100) / max} color={i === 0 ? C.brand : '#93B6EE'} height={8} />
                                        </View>
                                    </View>
                                );
                            })}
                            {view.sellers.length === 0 && <Text style={{ color: C.muted, fontSize: 15 }}>Bu döwürde satuw ýok</Text>}
                        </Card>

                        {/* Top 10 products */}
                        <Card
                            title="Iň köp satylan 10 haryt"
                            right={
                                <View className="flex-row" style={{ gap: 2, padding: 3, backgroundColor: '#E9EEF6', borderRadius: 10 }}>
                                    {[
                                        ['sum', 'Summa'],
                                        ['qty', 'Sany'],
                                    ].map(([id, label]) => (
                                        <Pressable
                                            key={id}
                                            onPress={() => setTopBy(id)}
                                            style={{ height: 32, paddingHorizontal: 10, borderRadius: 8, justifyContent: 'center', backgroundColor: topBy === id ? C.white : 'transparent' }}
                                        >
                                            <Text style={{ fontSize: 13, fontWeight: topBy === id ? '700' : '500', color: topBy === id ? C.brand : C.label }}>{label}</Text>
                                        </Pressable>
                                    ))}
                                </View>
                            }
                        >
                            {top10.map((p, i) => {
                                const maxQ = Math.max(1, ...top10.map((x) => x.qty));
                                const top3 = i < 3;
                                return (
                                    <View key={p.code} className="flex-row items-center" style={{ gap: 12, paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: C.lineSoft }}>
                                        <View className="items-center justify-center" style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: top3 ? C.brand : C.head }}>
                                            <Text style={{ fontSize: 13, fontWeight: '700', color: top3 ? '#fff' : C.label }}>{i + 1}</Text>
                                        </View>
                                        <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
                                            <View className="flex-row justify-between items-start" style={{ gap: 8 }}>
                                                <View style={{ flexShrink: 1 }}>
                                                    <Text style={{ fontSize: isPhone ? 15 : 16, fontWeight: '500', color: C.ink }}>{p.name}</Text>
                                                    <Text style={{ fontSize: 13, color: C.muted }}>{p.qty} sany satyldy</Text>
                                                </View>
                                                <Sums sums={p.sums} currencies={view.currencies} size={isPhone ? 15 : 16} />
                                            </View>
                                            <Bar pct={(p.qty * 100) / maxQ} color={top3 ? C.brand : '#93B6EE'} height={6} />
                                        </View>
                                    </View>
                                );
                            })}
                            {top10.length === 0 && <Text style={{ color: C.muted, fontSize: 15 }}>Bu döwürde satuw ýok</Text>}
                        </Card>

                        {/* Recent purchases */}
                        <Card title="Soňky satyn alyşlar">
                            {(data.purchases || []).map((p, i) => (
                                <View key={`${p.number}-${i}`} style={{ gap: 6, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.lineSoft }}>
                                    <View className="flex-row justify-between items-baseline" style={{ gap: 8 }}>
                                        <View className="flex-row items-center" style={{ flexShrink: 1 }}>
                                            <Ionicons name="storefront-outline" size={16} color={C.muted} />
                                            <Text style={{ marginLeft: 8, fontSize: isPhone ? 15 : 16, fontWeight: '700', color: C.ink, flexShrink: 1 }}>{p.supplier}</Text>
                                        </View>
                                        <Text style={{ fontSize: 13, color: C.muted }}>
                                            {toDMY(p.date)} · №{String(p.number).slice(-4)}
                                        </Text>
                                    </View>
                                    <View className="flex-row justify-between items-end" style={{ gap: 10 }}>
                                        <View style={{ flexShrink: 1 }}>
                                            <Text style={{ fontSize: isPhone ? 14 : 15, color: C.text2 }}>{p.product}</Text>
                                            <Text style={{ fontSize: 13, color: C.muted }}>
                                                {p.qty} sany × {fmtMoney(p.price)} {p.currency}
                                            </Text>
                                        </View>
                                        <View className="flex-row items-center" style={{ gap: 6 }}>
                                            <Text style={{ fontSize: isPhone ? 15 : 17, fontWeight: '700', color: C.ink }}>{fmtMoney(p.sum)}</Text>
                                            <View style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: p.currency === view.main ? C.mist : '#E6F6F6' }}>
                                                <Text style={{ fontSize: 12, fontWeight: '700', color: p.currency === view.main ? C.brand : SECOND }}>{p.currency}</Text>
                                            </View>
                                        </View>
                                    </View>
                                </View>
                            ))}
                            {(data.purchases || []).length === 0 && <Text style={{ color: C.muted, fontSize: 15 }}>Satyn alyş ýok</Text>}
                        </Card>
                    </>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}
