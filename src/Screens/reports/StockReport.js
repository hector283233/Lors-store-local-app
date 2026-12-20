// «Ammarlardaky galyndy»
// - type to search; picking a product from the dropdown shows its stock per warehouse (BAR / REZERW / BOŞ)
// - «Ählisi» button (right of the search box) shows free stock of ALL matching products:
//   one row per product, one column per report warehouse (Merkez Ammar first) + JEMI.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { AutocompleteDropdown, AutocompleteDropdownContextProvider } from 'react-native-autocomplete-dropdown';
import Ionicons from '@react-native-vector-icons/ionicons';
import { fetchProducts } from '../../store/productSlice';
import { fetchStock, fetchStockList, MAIN_WAREHOUSE, fmtQty } from '../../api/stock';
import { C, shadow } from '../../theme/colors';
import { useLayout } from '../../theme/useLayout';
import { ScreenTitle, ErrorBox } from './common';

const ORANGE = { bg: '#FFF7ED', text: '#C2410C' };
const isMain = (name) => String(name).toLowerCase().includes('merkez');
// "Lors magazyn" -> "LORS" for the small phone boxes
const shortName = (name) => String(name).split(' ')[0].toUpperCase();

export default function StockReport({ onBack }) {
    const dispatch = useDispatch();
    const { list: productsList, loading: productsLoading } = useSelector((s) => s.products);
    const { pad, radius, isPhone } = useLayout();
    const ctrl = useRef(null);

    const [text, setText] = useState(''); // what is typed in the search box
    const [mode, setMode] = useState(null); // null | 'one' | 'list'

    // one product
    const [product, setProduct] = useState(null); // { id, title }
    const [one, setOne] = useState(null); // { name, code, warehouses }

    // all products
    const [list, setList] = useState(null); // { search, warehouses, items, count, truncated, missing }

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        dispatch(fetchProducts(''));
    }, [dispatch]);

    const search = useCallback(
        (q) => {
            if (typeof q !== 'string') return;
            setText(q);
            dispatch(fetchProducts(q));
        },
        [dispatch]
    );

    const showOne = useCallback(async (p) => {
        if (!p) return;
        setProduct(p);
        setMode('one');
        setLoading(true);
        setError(null);
        try {
            setOne(await fetchStock(p.id));
        } catch (e) {
            setOne(null);
            setError(e?.message || String(e));
        } finally {
            setLoading(false);
        }
    }, []);

    const showAll = useCallback(async () => {
        ctrl.current?.close?.();
        setMode('list');
        setLoading(true);
        setError(null);
        try {
            setList(await fetchStockList(text));
        } catch (e) {
            setList(null);
            setError(e?.message || String(e));
        } finally {
            setLoading(false);
        }
    }, [text]);

    const clearAll = () => {
        setText('');
        setMode(null);
        setProduct(null);
        setOne(null);
        setList(null);
        setError(null);
    };

    return (
        <AutocompleteDropdownContextProvider>
            <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['left', 'right']}>
                <ScrollView contentContainerStyle={{ paddingHorizontal: pad, paddingVertical: isPhone ? 16 : 24 }} keyboardShouldPersistTaps="handled">
                    <ScreenTitle title="Ammarlardaky galyndy" onBack={onBack} />

                    {/* Search + «Ählisi» on the right */}
                    <View className="flex-row items-center" style={{ gap: 8, zIndex: 10 }}>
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
                                onSelectItem={(item) => item && showOne({ id: item.id, title: item.title })}
                                onClear={clearAll}
                                debounce={400}
                                loading={productsLoading}
                                suggestionsListMaxHeight={300}
                                textInputProps={{
                                    placeholder: 'Haryt gözle...',
                                    placeholderTextColor: C.placeholder,
                                    returnKeyType: 'search',
                                    onSubmitEditing: showAll,
                                    style: { paddingHorizontal: 14, fontSize: 17, color: C.ink, height: 50 },
                                }}
                                inputContainerStyle={{ backgroundColor: C.white, borderRadius: 14, borderWidth: 1.5, borderColor: C.border }}
                                suggestionsListContainerStyle={{ borderRadius: 14, backgroundColor: C.white, ...shadow(6) }}
                                renderItem={(item) => <Text style={{ padding: 14, fontSize: 16, color: C.text2 }}>{item.title}</Text>}
                            />
                        </View>
                        <TouchableOpacity
                            onPress={showAll}
                            disabled={loading}
                            accessibilityLabel="Ähli tapylan harytlaryň galyndysy"
                            className="flex-row items-center justify-center"
                            style={{
                                height: 52,
                                paddingHorizontal: 14,
                                gap: 8,
                                borderRadius: 14,
                                borderWidth: 1.5,
                                borderColor: mode === 'list' ? C.brand : C.mistBorder,
                                backgroundColor: mode === 'list' ? C.brand : C.mist,
                            }}
                        >
                            <Ionicons name="list-outline" size={22} color={mode === 'list' ? '#fff' : C.brand} />
                            {!isPhone && <Text style={{ fontSize: 15, fontWeight: '700', color: mode === 'list' ? '#fff' : C.brand }}>Ählisi</Text>}
                        </TouchableOpacity>
                    </View>

                    {loading && <ActivityIndicator size="large" color={C.brand} style={{ marginTop: 40 }} />}
                    {!loading && <ErrorBox text={error} />}

                    {!mode && !loading && (
                        <Text style={{ marginTop: 48, textAlign: 'center', fontSize: 16, color: C.muted }}>
                            Harydy saýlaň ýa-da ähli tapylan harytlaryň galyndysyny görmek üçin «Ählisi» düwmesine basyň
                        </Text>
                    )}

                    {mode === 'list' && list && !loading && (
                        <StockList data={list} isPhone={isPhone} radius={radius} onOpen={showOne} />
                    )}

                    {mode === 'one' && product && one && !loading && (
                        <>
                            {list && (
                                <TouchableOpacity onPress={() => setMode('list')} className="flex-row items-center" style={{ marginTop: 16, gap: 4 }}>
                                    <Ionicons name="chevron-back" size={18} color={C.brand} />
                                    <Text style={{ fontSize: 15, fontWeight: '600', color: C.brand }}>Sanawa gaýt</Text>
                                </TouchableOpacity>
                            )}
                            <OneProduct data={one} product={product} isPhone={isPhone} radius={radius} />
                        </>
                    )}
                </ScrollView>
            </SafeAreaView>
        </AutocompleteDropdownContextProvider>
    );
}

// ---------- All matching products: table (tablet) / cards (phone) ----------
// One line per product needs about 780 dp (name + 4 warehouses + JEMI).
// Narrower (tablet in portrait): product name on its own line, numbers on the line under it.
const ONE_LINE_MIN_WIDTH = 780;

function StockList({ data, isPhone, radius, onOpen }) {
    const { width: screenWidth } = useWindowDimensions();
    const [boxWidth, setBoxWidth] = useState(0); // real width of the table, measured on screen
    const narrow = !isPhone && (boxWidth || screenWidth) < ONE_LINE_MIN_WIDTH;
    const wh = data.warehouses;
    const items = data.items;
    // free can be negative when more is reserved than in stock -> count it as 0
    const val = (v) => Math.max(0, Number(v) || 0);
    const totals = wh.map((_, i) => items.reduce((s, it) => s + val(it.free?.[i]), 0));
    const grand = totals.reduce((a, b) => a + b, 0);
    const cell = (v, main) =>
        Number(v) > 0 ? (
            <Text style={{ fontSize: 16, fontWeight: main ? '800' : '600', color: main ? ORANGE.text : C.ink }}>{fmtQty(v)}</Text>
        ) : (
            <Text style={{ fontSize: 16, color: '#CBD5E1' }}>—</Text>
        );
    const sumOf = (it) => (it.free || []).reduce((s, v) => s + val(v), 0);
    const W = 88; // warehouse column width (tablet)
    const headText = { fontSize: 12, fontWeight: '800', color: C.text2 };

    return (
        <View style={{ marginTop: 16, gap: 10 }}>
            <View className="flex-row items-center justify-between" style={{ gap: 8, flexWrap: 'wrap' }}>
                <Text style={{ fontSize: 14, color: C.label }}>
                    {data.search ? <Text style={{ fontWeight: '700', color: C.navy }}>«{data.search}» · </Text> : null}
                    {data.count} haryt{data.truncated ? ' (ilkinji 160)' : ''}
                </Text>
                <Text style={{ fontSize: 12, color: C.muted }}>BOŞ galyndy (bar − rezerw)</Text>
            </View>

            {data.missing.length > 0 && (
                <Text style={{ fontSize: 13, color: C.red }}>1C-de tapylmadyk ammar: {data.missing.join(', ')}</Text>
            )}

            {items.length === 0 ? (
                <Text style={{ marginTop: 30, textAlign: 'center', fontSize: 16, color: C.muted }}>Ammarlarda galyndysy bolan haryt tapylmady</Text>
            ) : (
                <View
                    onLayout={(e) => setBoxWidth(Math.round(e.nativeEvent.layout.width))}
                    style={{ backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: radius, overflow: 'hidden', ...shadow(2) }}
                >
                    {narrow && (
                        <View className="flex-row items-end" style={{ paddingHorizontal: 14, paddingVertical: 10, backgroundColor: C.head, gap: 6 }}>
                            {wh.map((n) => (
                                <Text key={n} style={[headText, { flex: 1, textAlign: 'center', color: isMain(n) ? ORANGE.text : C.text2 }]}>
                                    {n.toUpperCase()}
                                </Text>
                            ))}
                            <Text style={[headText, { flex: 0.8, textAlign: 'center', color: C.navy }]}>JEMI</Text>
                        </View>
                    )}

                    {!isPhone && !narrow && (
                        <View className="flex-row items-end" style={{ paddingHorizontal: 14, paddingVertical: 10, backgroundColor: C.head, gap: 6 }}>
                            <Text style={[headText, { width: 30 }]}>№</Text>
                            <Text style={[headText, { flex: 1 }]}>HARYT</Text>
                            {wh.map((n) => (
                                <Text key={n} style={[headText, { width: W, textAlign: 'center', color: isMain(n) ? ORANGE.text : C.text2 }]}>
                                    {n.toUpperCase()}
                                </Text>
                            ))}
                            <Text style={[headText, { width: 64, textAlign: 'center', color: C.navy }]}>JEMI</Text>
                        </View>
                    )}

                    {items.map((it, k) => {
                        const zebra = k % 2 === 0 ? C.white : C.zebra;
                        const open = () => onOpen({ id: it.code, title: it.name });
                        if (isPhone) {
                            return (
                                <TouchableOpacity key={it.code} onPress={open} style={{ paddingHorizontal: 14, paddingVertical: 11, borderTopWidth: k ? 1 : 0, borderTopColor: C.lineSoft, gap: 8 }}>
                                    <View className="flex-row justify-between" style={{ gap: 8 }}>
                                        <Text style={{ flex: 1, fontSize: 15, color: C.ink }}>
                                            <Text style={{ color: C.placeholder }}>{k + 1}. </Text>
                                            {it.name}
                                        </Text>
                                        <Text style={{ fontSize: 15, fontWeight: '800', color: C.navy }}>{fmtQty(sumOf(it))}</Text>
                                    </View>
                                    <View className="flex-row" style={{ gap: 5 }}>
                                        {wh.map((n, i) => (
                                            <View key={n} className="items-center" style={{ flex: 1, paddingVertical: 5, borderRadius: 8, backgroundColor: isMain(n) ? ORANGE.bg : C.zebra }}>
                                                <Text numberOfLines={1} style={{ fontSize: 10, fontWeight: '700', color: isMain(n) ? ORANGE.text : C.muted }}>{shortName(n)}</Text>
                                                {cell(it.free?.[i], isMain(n))}
                                            </View>
                                        ))}
                                    </View>
                                </TouchableOpacity>
                            );
                        }
                        if (narrow) {
                            return (
                                <TouchableOpacity key={it.code} onPress={open} style={{ paddingHorizontal: 14, paddingVertical: 10, backgroundColor: zebra, borderTopWidth: 1, borderTopColor: C.lineSoft, gap: 6 }}>
                                    <Text style={{ fontSize: 16, color: C.ink }}>
                                        <Text style={{ color: C.placeholder }}>{k + 1}. </Text>
                                        {it.name}
                                        <Text style={{ fontSize: 12, color: C.placeholder }}>  {it.code}</Text>
                                    </Text>
                                    <View className="flex-row items-center" style={{ gap: 6 }}>
                                        {wh.map((n, i) => (
                                            <View key={n} className="items-center" style={{ flex: 1, paddingVertical: 4, borderRadius: 8, backgroundColor: isMain(n) ? ORANGE.bg : 'transparent' }}>
                                                {cell(it.free?.[i], isMain(n))}
                                            </View>
                                        ))}
                                        <Text style={{ flex: 0.8, textAlign: 'center', fontSize: 16, fontWeight: '800', color: C.navy }}>{fmtQty(sumOf(it))}</Text>
                                    </View>
                                </TouchableOpacity>
                            );
                        }
                        return (
                            <TouchableOpacity key={it.code} onPress={open} className="flex-row items-center" style={{ paddingHorizontal: 14, paddingVertical: 10, backgroundColor: zebra, borderTopWidth: 1, borderTopColor: C.lineSoft, gap: 6 }}>
                                <Text style={{ width: 30, fontSize: 14, color: C.placeholder }}>{k + 1}.</Text>
                                <View style={{ flex: 1, minWidth: 0 }}>
                                    <Text style={{ fontSize: 15, color: C.ink }}>{it.name}</Text>
                                    <Text style={{ fontSize: 12, color: C.placeholder }}>{it.code}</Text>
                                </View>
                                {wh.map((n, i) => (
                                    <View key={n} className="items-center" style={{ width: W, paddingVertical: 3, borderRadius: 8, backgroundColor: isMain(n) ? ORANGE.bg : 'transparent' }}>
                                        {cell(it.free?.[i], isMain(n))}
                                    </View>
                                ))}
                                <Text style={{ width: 64, textAlign: 'center', fontSize: 16, fontWeight: '800', color: C.navy }}>{fmtQty(sumOf(it))}</Text>
                            </TouchableOpacity>
                        );
                    })}

                    {/* totals */}
                    {narrow ? (
                        <View style={{ paddingHorizontal: 14, paddingVertical: 10, backgroundColor: C.mist, borderTopWidth: 1, borderTopColor: C.mistBorder, gap: 4 }}>
                            <Text style={{ fontSize: 15, fontWeight: '800', color: C.navy }}>Jemi</Text>
                            <View className="flex-row items-center" style={{ gap: 6 }}>
                                {totals.map((v, i) => (
                                    <Text key={wh[i]} style={{ flex: 1, textAlign: 'center', fontSize: 15, fontWeight: '800', color: C.navy }}>{fmtQty(v)}</Text>
                                ))}
                                <Text style={{ flex: 0.8, textAlign: 'center', fontSize: 15, fontWeight: '800', color: C.navy }}>{fmtQty(grand)}</Text>
                            </View>
                        </View>
                    ) : (
                    <View className="flex-row items-center" style={{ paddingHorizontal: 14, paddingVertical: 12, backgroundColor: C.mist, borderTopWidth: 1, borderTopColor: C.mistBorder, gap: 6 }}>
                        {!isPhone && <View style={{ width: 30 }} />}
                        <Text style={{ flex: 1, fontSize: 15, fontWeight: '800', color: C.navy }}>Jemi</Text>
                        {!isPhone &&
                            totals.map((v, i) => (
                                <Text key={wh[i]} style={{ width: W, textAlign: 'center', fontSize: 15, fontWeight: '800', color: C.navy }}>{fmtQty(v)}</Text>
                            ))}
                        <Text style={{ width: 64, textAlign: 'center', fontSize: 15, fontWeight: '800', color: C.navy }}>{fmtQty(grand)}</Text>
                    </View>
                    )}
                </View>
            )}

            <Text style={{ fontSize: 12, color: C.placeholder }}>Harydyň adyna basyň — onuň jikme-jik galyndysy açylýar.</Text>
        </View>
    );
}

// ---------- One product: BAR / REZERW / BOŞ per warehouse (as before) ----------
function OneProduct({ data, product, isPhone, radius }) {
    const rows = data?.warehouses || [];
    const total = rows.reduce(
        (s, r) => ({ inStock: s.inStock + r.inStock, reserved: s.reserved + r.reserved, free: s.free + r.free }),
        { inStock: 0, reserved: 0, free: 0 }
    );
    const numCol = isPhone ? 64 : 110;
    const head = { width: numCol, textAlign: 'right', fontSize: 13, fontWeight: '700', color: C.text2 };
    return (
        <View className="overflow-hidden" style={{ marginTop: 16, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: radius }}>
            <View style={{ padding: isPhone ? 14 : 18 }}>
                <Text style={{ fontSize: isPhone ? 17 : 19, fontWeight: '700', color: C.navy }}>{data.name || product.title}</Text>
                <Text style={{ marginTop: 2, fontSize: 14, color: C.muted }}>{data.code || product.id}</Text>
            </View>
            <View className="flex-row items-center" style={{ paddingHorizontal: isPhone ? 14 : 18, paddingVertical: 10, backgroundColor: C.head }}>
                <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: C.text2 }}>AMMAR</Text>
                <Text style={head}>BAR</Text>
                <Text style={head}>REZERW</Text>
                <Text style={head}>BOŞ</Text>
            </View>
            {rows.length === 0 && <Text style={{ padding: 18, textAlign: 'center', color: C.muted, fontSize: 16 }}>Hiç bir ammarda ýok</Text>}
            {rows.map((r, i) => {
                const main = r.warehouse === MAIN_WAREHOUSE;
                const f = isPhone ? 15 : 17;
                return (
                    <View key={r.warehouse} className="flex-row items-center" style={{ paddingHorizontal: isPhone ? 14 : 18, paddingVertical: 14, borderTopWidth: 1, borderTopColor: C.lineSoft, backgroundColor: main ? C.mist : i % 2 === 0 ? C.white : C.zebra }}>
                        <Text style={{ flex: 1, fontSize: f, fontWeight: main ? '700' : '400', color: main ? C.navy : C.ink }}>{r.warehouse}</Text>
                        <Text style={{ width: numCol, textAlign: 'right', fontSize: f, color: C.ink }}>{fmtQty(r.inStock)}</Text>
                        <Text style={{ width: numCol, textAlign: 'right', fontSize: f, color: C.muted }}>{fmtQty(r.reserved)}</Text>
                        <Text style={{ width: numCol, textAlign: 'right', fontSize: f, fontWeight: '700', color: r.free > 0 ? C.green : C.red }}>{fmtQty(r.free)}</Text>
                    </View>
                );
            })}
            {rows.length > 1 && (
                <View className="flex-row items-center" style={{ paddingHorizontal: isPhone ? 14 : 18, paddingVertical: 14, backgroundColor: C.mist, borderTopWidth: 1, borderTopColor: C.mistBorder }}>
                    <Text style={{ flex: 1, fontSize: 16, fontWeight: '700', color: C.navy }}>Jemi</Text>
                    <Text style={[head, { fontSize: 16, color: C.navy }]}>{fmtQty(total.inStock)}</Text>
                    <Text style={[head, { fontSize: 16, color: C.navy }]}>{fmtQty(total.reserved)}</Text>
                    <Text style={[head, { fontSize: 16, color: C.navy }]}>{fmtQty(total.free)}</Text>
                </View>
            )}
        </View>
    );
}