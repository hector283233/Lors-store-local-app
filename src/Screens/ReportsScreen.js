import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Alert, BackHandler } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { AutocompleteDropdown, AutocompleteDropdownContextProvider } from 'react-native-autocomplete-dropdown';
import Ionicons from '@react-native-vector-icons/ionicons';
import { fetchProducts } from '../store/productSlice';
import { fetchStock, MAIN_WAREHOUSE, fmtQty } from '../api/stock';
import { scanQr } from '../api/qrScanner';
import { C, shadow } from '../theme/colors';
import { useLayout } from '../theme/useLayout';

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
        subtitle: 'Ammarlaryň arasynda haryt geçirmek',
        ready: false,
    },
    {
        id: 'daily',
        icon: 'calendar-outline',
        title: 'Günlük hasabat',
        subtitle: 'Şu günki satuwlar we tölegler',
        ready: false,
    },
];

export default function ReportsScreen() {
    const [open, setOpen] = useState(null); // null = menu, else report id
    const { pad, radius, isPhone } = useLayout();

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

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['left', 'right']}>
            <ScrollView contentContainerStyle={{ paddingHorizontal: pad, paddingVertical: isPhone ? 16 : 24 }}>
                <Text style={{ fontSize: isPhone ? 22 : 26, fontWeight: '700', color: C.navy, marginBottom: 16 }}>
                    Hasabatlar
                </Text>
                <View style={{ gap: 14 }}>
                    {REPORTS.map((r) => (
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
                                <Text style={{ fontSize: isPhone ? 17 : 19, fontWeight: '700', color: C.ink }}>{r.title}</Text>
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

// ---------------- Stock by warehouses ----------------
function StockReport({ onBack }) {
    const dispatch = useDispatch();
    const { list: productsList, loading: productsLoading } = useSelector((s) => s.products);
    const { pad, radius, isPhone } = useLayout();
    const ctrl = useRef(null);

    const [product, setProduct] = useState(null); // { id, title }
    const [data, setData] = useState(null); // { name, warehouses }
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [scanning, setScanning] = useState(false);

    useEffect(() => {
        dispatch(fetchProducts(''));
    }, [dispatch]);

    const load = useCallback(async (p) => {
        if (!p) return;
        setLoading(true);
        setError(null);
        try {
            setData(await fetchStock(p.id));
        } catch (e) {
            setData(null);
            setError(e?.message || String(e));
        } finally {
            setLoading(false);
        }
    }, []);

    const search = useCallback(
        (q) => {
            if (typeof q === 'string') dispatch(fetchProducts(q));
        },
        [dispatch]
    );

    const onScan = async () => {
        if (scanning) return;
        setScanning(true);
        try {
            const text = (await scanQr())?.trim();
            if (!text) return;
            ctrl.current?.setInputText?.(text);
            search(text);
            ctrl.current?.open?.();
        } catch (e) {
            Alert.alert('QR', String(e?.message || e));
        } finally {
            setScanning(false);
        }
    };

    const rows = data?.warehouses || [];
    const total = rows.reduce(
        (s, r) => ({ inStock: s.inStock + r.inStock, reserved: s.reserved + r.reserved, free: s.free + r.free }),
        { inStock: 0, reserved: 0, free: 0 }
    );
    const numCol = isPhone ? 64 : 110;

    return (
        <AutocompleteDropdownContextProvider>
            <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['left', 'right']}>
                <ScrollView
                    contentContainerStyle={{ paddingHorizontal: pad, paddingVertical: isPhone ? 16 : 24 }}
                    keyboardShouldPersistTaps="handled"
                >
                    {/* Title + back */}
                    <View className="flex-row items-center" style={{ marginBottom: 16 }}>
                        <TouchableOpacity
                            onPress={onBack}
                            accessibilityLabel="Yza"
                            className="items-center justify-center"
                            style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: C.white, borderWidth: 1, borderColor: C.line }}
                        >
                            <Ionicons name="arrow-back" size={22} color={C.text2} />
                        </TouchableOpacity>
                        <Text style={{ marginLeft: 12, fontSize: isPhone ? 20 : 24, fontWeight: '700', color: C.navy }}>
                            Ammarlardaky galyndy
                        </Text>
                    </View>

                    {/* Product search + QR */}
                    <View className="flex-row items-center" style={{ gap: 8, zIndex: 10 }}>
                        <TouchableOpacity
                            onPress={onScan}
                            disabled={scanning}
                            accessibilityLabel="QR kody skanirle"
                            className="items-center justify-center"
                            style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: C.mist, borderWidth: 1.5, borderColor: C.mistBorder }}
                        >
                            {scanning ? <ActivityIndicator color={C.brand} /> : <Ionicons name="qr-code-outline" size={26} color={C.brand} />}
                        </TouchableOpacity>
                        <View style={{ flex: 1, minWidth: 0 }}>
                            <AutocompleteDropdown
                                controller={(c) => {
                                    ctrl.current = c;
                                }}
                                clearOnFocus={false}
                                closeOnBlur
                                closeOnSubmit
                                showChevron={false}
                                dataSet={productsList}
                                onChangeText={search}
                                onSelectItem={(item) => {
                                    if (!item) return;
                                    const p = { id: item.id, title: item.title };
                                    setProduct(p);
                                    load(p);
                                }}
                                onClear={() => {
                                    setProduct(null);
                                    setData(null);
                                    setError(null);
                                }}
                                debounce={400}
                                loading={productsLoading}
                                suggestionsListMaxHeight={300}
                                textInputProps={{
                                    placeholder: 'Haryt gözle...',
                                    placeholderTextColor: C.placeholder,
                                    style: { paddingHorizontal: 14, fontSize: 17, color: C.ink, height: 50 },
                                }}
                                inputContainerStyle={{ backgroundColor: C.white, borderRadius: 14, borderWidth: 1.5, borderColor: C.border }}
                                suggestionsListContainerStyle={{ borderRadius: 14, backgroundColor: C.white, ...shadow(6) }}
                                renderItem={(item) => <Text style={{ padding: 14, fontSize: 16, color: C.text2 }}>{item.title}</Text>}
                            />
                        </View>
                    </View>

                    {loading && <ActivityIndicator size="large" color={C.brand} style={{ marginTop: 40 }} />}

                    {!!error && (
                        <View
                            className="flex-row items-start mt-5 p-4"
                            style={{ backgroundColor: C.redBg, borderWidth: 1, borderColor: '#FECACA', borderRadius: 16 }}
                        >
                            <Ionicons name="alert-circle-outline" size={22} color={C.red} />
                            <Text style={{ marginLeft: 10, fontSize: 16, color: C.red, flex: 1 }}>{error}</Text>
                        </View>
                    )}

                    {!product && !loading && (
                        <Text style={{ marginTop: 48, textAlign: 'center', fontSize: 16, color: C.muted }}>
                            Galyndysyny görmek üçin harydy saýlaň ýa-da QR kody okadyň
                        </Text>
                    )}

                    {product && data && !loading && (
                        <View
                            className="overflow-hidden"
                            style={{ marginTop: 20, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: radius }}
                        >
                            <View style={{ padding: isPhone ? 14 : 18 }}>
                                <Text style={{ fontSize: isPhone ? 17 : 19, fontWeight: '700', color: C.navy }}>{data.name || product.title}</Text>
                                <Text style={{ marginTop: 2, fontSize: 14, color: C.muted }}>{data.code || product.id}</Text>
                            </View>

                            <View className="flex-row items-center" style={{ paddingHorizontal: isPhone ? 14 : 18, paddingVertical: 10, backgroundColor: C.head }}>
                                <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: C.text2 }}>AMMAR</Text>
                                <Text style={{ width: numCol, textAlign: 'right', fontSize: 13, fontWeight: '700', color: C.text2 }}>BAR</Text>
                                <Text style={{ width: numCol, textAlign: 'right', fontSize: 13, fontWeight: '700', color: C.text2 }}>REZERW</Text>
                                <Text style={{ width: numCol, textAlign: 'right', fontSize: 13, fontWeight: '700', color: C.text2 }}>BOŞ</Text>
                            </View>

                            {rows.length === 0 && (
                                <Text style={{ padding: 18, textAlign: 'center', color: C.muted, fontSize: 16 }}>Hiç bir ammarda ýok</Text>
                            )}

                            {rows.map((r, i) => {
                                const main = r.warehouse === MAIN_WAREHOUSE;
                                return (
                                    <View
                                        key={r.warehouse}
                                        className="flex-row items-center"
                                        style={{
                                            paddingHorizontal: isPhone ? 14 : 18,
                                            paddingVertical: 14,
                                            borderTopWidth: 1,
                                            borderTopColor: C.lineSoft,
                                            backgroundColor: main ? C.mist : i % 2 === 0 ? C.white : C.zebra,
                                        }}
                                    >
                                        <Text style={{ flex: 1, fontSize: isPhone ? 15 : 17, fontWeight: main ? '700' : '400', color: main ? C.navy : C.ink }}>
                                            {r.warehouse}
                                        </Text>
                                        <Text style={{ width: numCol, textAlign: 'right', fontSize: isPhone ? 15 : 17, color: C.ink }}>{fmtQty(r.inStock)}</Text>
                                        <Text style={{ width: numCol, textAlign: 'right', fontSize: isPhone ? 15 : 17, color: C.muted }}>{fmtQty(r.reserved)}</Text>
                                        <Text style={{ width: numCol, textAlign: 'right', fontSize: isPhone ? 15 : 17, fontWeight: '700', color: r.free > 0 ? C.green : C.red }}>
                                            {fmtQty(r.free)}
                                        </Text>
                                    </View>
                                );
                            })}

                            {rows.length > 1 && (
                                <View className="flex-row items-center" style={{ paddingHorizontal: isPhone ? 14 : 18, paddingVertical: 14, backgroundColor: C.mist, borderTopWidth: 1, borderTopColor: C.mistBorder }}>
                                    <Text style={{ flex: 1, fontSize: 16, fontWeight: '700', color: C.navy }}>Jemi</Text>
                                    <Text style={{ width: numCol, textAlign: 'right', fontSize: 16, fontWeight: '700', color: C.navy }}>{fmtQty(total.inStock)}</Text>
                                    <Text style={{ width: numCol, textAlign: 'right', fontSize: 16, fontWeight: '700', color: C.navy }}>{fmtQty(total.reserved)}</Text>
                                    <Text style={{ width: numCol, textAlign: 'right', fontSize: 16, fontWeight: '700', color: C.navy }}>{fmtQty(total.free)}</Text>
                                </View>
                            )}
                        </View>
                    )}
                </ScrollView>
            </SafeAreaView>
        </AutocompleteDropdownContextProvider>
    );
}
