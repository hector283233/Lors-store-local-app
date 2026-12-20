// «Haryt geçirmek» — move goods from one warehouse to another.
// Defaults: NIREDEN = Merkez Ammar, NIRÄ = the user's own warehouse (both can be changed).
// Creates «Перемещение товаров» in 1C (saved only, not posted).
// Quantity can't exceed the free stock (BAR − REZERW) in the source warehouse;
// 1C checks again before saving.
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Alert, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { AutocompleteDropdownContextProvider } from 'react-native-autocomplete-dropdown';
import Ionicons from '@react-native-vector-icons/ionicons';
import { fetchStock, fmtQty, MAIN_WAREHOUSE } from '../../api/stock';
import { fetchWarehouses, postTransfer } from '../../api/transfer';
import { C } from '../../theme/colors';
import { useLayout } from '../../theme/useLayout';
import { ScreenTitle, ErrorBox, FieldLabel, WarehouseSelect, ProductSearch } from './common';

// free stock of one product in one warehouse (by name, like the Stock report)
async function getFree(code, warehouseName) {
    const d = await fetchStock(code, warehouseName);
    return Number(d.warehouses?.[0]?.free) || 0;
}

export default function TransferReport({ onBack }) {
    const { pad, radius, isPhone, twoLineRows } = useLayout();
    const profile = useSelector((s) => s.auth?.profile ?? null);

    const [warehouses, setWarehouses] = useState([]);
    const [whLoading, setWhLoading] = useState(true);
    const [whError, setWhError] = useState(null);
    const [rowsWidth, setRowsWidth] = useState(0); // real width of the products table, measured on screen
    const [from, setFrom] = useState(null); // { id, name }
    const [to, setTo] = useState(null);
    // rows: { code, name, qty, free (number|null), loadingFree, freeError }
    const [rows, setRows] = useState([]);
    const [comment, setComment] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);

    // warehouses list; defaults: from = Merkez Ammar, to = the user's own warehouse
    const loadWarehouses = useCallback(async () => {
        setWhLoading(true);
        setWhError(null);
        try {
            const list = await fetchWarehouses();
            setWarehouses(list);
            const pick = (name) => {
                const w = name && list.find((x) => x.name === name);
                return w ? { id: w.id, name: w.name } : null;
            };
            const main = pick(MAIN_WAREHOUSE);
            const own = pick(profile?.warehouse?.name);
            setFrom((cur) => cur || main);
            // the user's warehouse is Merkez Ammar itself -> leave NIRÄ empty
            setTo((cur) => cur || (own && own.id !== main?.id ? own : null));
        } catch (e) {
            setWhError(e?.message || String(e));
        } finally {
            setWhLoading(false);
        }
    }, [profile]);

    useEffect(() => {
        loadWarehouses();
    }, [loadWarehouses]);

    const refreshFree = useCallback(async (code, whName) => {
        setRows((rs) => rs.map((r) => (r.code === code ? { ...r, loadingFree: true, freeError: null } : r)));
        try {
            const free = await getFree(code, whName);
            setRows((rs) => rs.map((r) => (r.code === code ? { ...r, free, loadingFree: false } : r)));
        } catch (e) {
            setRows((rs) => rs.map((r) => (r.code === code ? { ...r, free: null, loadingFree: false, freeError: e?.message || 'Error' } : r)));
        }
    }, []);

    // source changed -> re-read free stock for all rows
    useEffect(() => {
        if (!from) return;
        rows.forEach((r) => refreshFree(r.code, from.name));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [from?.id]);

    const addProduct = (p) => {
        setError(null);
        const exists = rows.find((r) => r.code === p.id);
        if (exists) {
            changeQty(p.id, exists.qty + 1);
            return;
        }
        setRows((rs) => [...rs, { code: p.id, name: p.title, qty: 1, free: null, loadingFree: !!from, freeError: null }]);
        if (from) refreshFree(p.id, from.name);
    };

    const changeQty = (code, qty) => {
        const row = rows.find((r) => r.code === code);
        if (!row) return;
        const n = Math.max(0, Math.floor(Number(qty) || 0));
        if (n > (row.qty || 0) && row.free != null && n > row.free) {
            Alert.alert('Ammarda ýeterlik ýok', `${row.name}\n${from?.name}: galany ${fmtQty(row.free)}`);
            return;
        }
        setRows((rs) => rs.map((r) => (r.code === code ? { ...r, qty: n } : r)));
    };

    const typeQty = (code, text) => {
        const n = parseInt(String(text).replace(/\D/g, ''), 10);
        setRows((rs) => rs.map((r) => (r.code === code ? { ...r, qty: Number.isNaN(n) ? 0 : n } : r)));
    };

    const removeRow = (code) => setRows((rs) => rs.filter((r) => r.code !== code));

    const swap = () => {
        setFrom(to);
        setTo(from);
    };

    const overStock = (r) => r.free != null && r.qty > r.free;

    const validate = () => {
        if (!from) return 'Nireden geçirilýändigini saýlaň';
        if (!to) return 'Nirä geçirilýändigini saýlaň';
        if (from.id === to.id) return 'Ammarlar birmeňzeş bolmaly däl';
        if (rows.length === 0) return 'Iň bolmanda bir haryt goşuň';
        const zero = rows.find((r) => !r.qty);
        if (zero) return `Sanyny giriziň: ${zero.name}`;
        const loading = rows.find((r) => r.loadingFree);
        if (loading) return 'Galyndy barlanýar, garaşyň';
        const over = rows.find(overStock);
        if (over) return `Ammarda ýeterlik ýok: ${over.name} (galany ${fmtQty(over.free)})`;
        return null;
    };

    const save = async () => {
        const msg = validate();
        if (msg) {
            setError(msg);
            return;
        }
        setError(null);
        setSaving(true);
        try {
            const res = await postTransfer({
                from: from.id,
                to: to.id,
                comment: comment.trim(),
                items: rows.map((r) => ({ code: r.code, qty: r.qty })),
            });
            Alert.alert('Ýatda saklandy', `Geçirme № ${res.number || ''}\n${from.name} → ${to.name}`);
            setRows([]);
            setComment('');
        } catch (e) {
            // 1C found a shortage: show the real free stock on the rows
            if (Array.isArray(e?.shortages)) {
                setRows((rs) =>
                    rs.map((r) => {
                        const s = e.shortages.find((x) => x.code === r.code);
                        return s ? { ...r, free: Number(s.free) || 0 } : r;
                    })
                );
            }
            setError(e?.message || String(e));
        } finally {
            setSaving(false);
        }
    };

    // ---------- render helpers ----------
    const freeText = (r) => {
        if (!from) return <Text style={{ fontSize: 15, color: C.placeholder }}>—</Text>;
        if (r.loadingFree) return <ActivityIndicator size="small" color={C.brand} />;
        if (r.freeError) {
            return (
                <TouchableOpacity onPress={() => refreshFree(r.code, from.name)} accessibilityLabel="Täzeden barla">
                    <Ionicons name="refresh" size={20} color={C.red} />
                </TouchableOpacity>
            );
        }
        return <Text style={{ fontSize: isPhone ? 16 : 17, fontWeight: '700', color: r.free > 0 ? C.green : C.red }}>{fmtQty(r.free)}</Text>;
    };

    const stepper = (r) => {
        const bad = overStock(r);
        const btn = { width: 44, height: 44, borderRadius: 12, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center' };
        return (
            <View className="flex-row items-center" style={{ gap: 6 }}>
                <TouchableOpacity onPress={() => changeQty(r.code, r.qty - 1)} disabled={r.qty <= 1} style={[btn, { opacity: r.qty <= 1 ? 0.4 : 1 }]} accessibilityLabel="Azalt">
                    <Ionicons name="remove" size={22} color={C.brand} />
                </TouchableOpacity>
                <TextInput
                    value={r.qty ? String(r.qty) : ''}
                    onChangeText={(t) => typeQty(r.code, t)}
                    keyboardType="number-pad"
                    selectTextOnFocus
                    style={{
                        width: 60,
                        height: 44,
                        textAlign: 'center',
                        fontSize: 18,
                        fontWeight: '700',
                        color: bad ? C.red : C.ink,
                        backgroundColor: bad ? C.redBg : C.white,
                        borderWidth: 1.5,
                        borderColor: bad ? C.redBorder : C.border,
                        borderRadius: 12,
                        padding: 0,
                    }}
                />
                <TouchableOpacity onPress={() => changeQty(r.code, r.qty + 1)} style={btn} accessibilityLabel="Köpelt">
                    <Ionicons name="add" size={22} color={C.brand} />
                </TouchableOpacity>
            </View>
        );
    };

    const deleteBtn = (r) => (
        <TouchableOpacity
            onPress={() => removeRow(r.code)}
            accessibilityLabel="Poz"
            className="items-center justify-center"
            style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: C.redBg }}
        >
            <Ionicons name="trash-outline" size={20} color={C.red} />
        </TouchableOpacity>
    );

    const totalQty = rows.reduce((s, r) => s + (r.qty || 0), 0);
    const stack = isPhone; // warehouses one under the other on phone
    // One line per product needs about 640 dp (name + stock + stepper + delete).
    // Narrower (phone, tablet in portrait): product name on its own line, controls under it.
    const twoLine = isPhone || (rowsWidth || 0) < 640;

    return (
        <AutocompleteDropdownContextProvider>
            <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['left', 'right']}>
                <ScrollView contentContainerStyle={{ paddingHorizontal: pad, paddingVertical: isPhone ? 16 : 24 }} keyboardShouldPersistTaps="handled">
                    <ScreenTitle title="Haryt geçirmek" onBack={onBack} />

                    {/* Warehouses: Nireden -> Nirä */}
                    <View style={{ backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: radius, padding: isPhone ? 14 : 18 }}>
                        <View style={{ flexDirection: stack ? 'column' : 'row', alignItems: stack ? 'stretch' : 'flex-end', gap: 12 }}>
                            <WarehouseSelect
                                label="NIREDEN"
                                value={from}
                                onChange={(w) => {
                                    setFrom(w);
                                    if (w && to?.id === w.id) setTo(null);
                                }}
                                warehouses={warehouses}
                                loading={whLoading}
                                disabledId={to?.id}
                                disabledNote="Nirä saýlanan"
                                style={stack ? { flex: 0 } : null}
                            />
                            <TouchableOpacity
                                onPress={swap}
                                disabled={!from && !to}
                                accessibilityLabel="Ammarlary çalyş"
                                className="items-center justify-center"
                                style={{ alignSelf: 'center', width: 48, height: 48, borderRadius: 24, backgroundColor: C.mist, borderWidth: 1.5, borderColor: C.mistBorder }}
                            >
                                <Ionicons name={stack ? 'swap-vertical' : 'swap-horizontal'} size={24} color={C.brand} />
                            </TouchableOpacity>
                            <WarehouseSelect
                                label="NIRÄ"
                                value={to}
                                onChange={setTo}
                                warehouses={warehouses}
                                loading={whLoading}
                                disabledId={from?.id}
                                disabledNote="Nireden saýlanan"
                                style={stack ? { flex: 0 } : null}
                            />
                        </View>
                        {!!whError && (
                            <TouchableOpacity onPress={loadWarehouses} className="flex-row items-center" style={{ marginTop: 12 }}>
                                <Ionicons name="refresh" size={18} color={C.red} />
                                <Text style={{ marginLeft: 6, fontSize: 15, color: C.red, flex: 1 }}>{whError}</Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    {/* Product search */}
                    <View style={{ marginTop: 16, zIndex: 10 }}>
                        <FieldLabel>HARYT GOŞ</FieldLabel>
                        <ProductSearch onSelect={addProduct} clearAfterSelect placeholder="Haryt gözle ýa-da QR okat..." />
                    </View>

                    {/* Rows */}
                    <View
                        onLayout={(e) => setRowsWidth(Math.round(e.nativeEvent.layout.width))}
                        className="overflow-hidden"
                        style={{ marginTop: 16, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: radius }}
                    >
                        {!twoLine && rows.length > 0 && (
                            <View className="flex-row items-center" style={{ paddingHorizontal: 18, paddingVertical: 10, backgroundColor: C.head, gap: 12 }}>
                                <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: C.text2 }}>HARYT</Text>
                                <Text numberOfLines={1} style={{ width: 130, textAlign: 'right', fontSize: 13, fontWeight: '700', color: C.text2 }}>
                                    {from ? `Galany · ${from.name}` : 'Galany'}
                                </Text>
                                <Text style={{ width: 172, textAlign: 'center', fontSize: 13, fontWeight: '700', color: C.text2 }}>SANY</Text>
                                <View style={{ width: 44 }} />
                            </View>
                        )}

                        {rows.length === 0 && (
                            <View className="items-center" style={{ padding: 28 }}>
                                <Ionicons name="cube-outline" size={34} color={C.placeholder} />
                                <Text style={{ marginTop: 8, textAlign: 'center', fontSize: 16, color: C.muted }}>
                                    Geçirjek harydyňyzy gözläň ýa-da QR kody okadyň
                                </Text>
                            </View>
                        )}

                        {rows.map((r, i) => {
                            const bg = overStock(r) ? C.redBg : i % 2 === 0 ? C.white : C.zebra;
                            if (twoLine) {
                                return (
                                    <View key={r.code} style={{ paddingHorizontal: 14, paddingVertical: 12, backgroundColor: bg, borderTopWidth: i ? 1 : 0, borderTopColor: C.lineSoft }}>
                                        <Text style={{ fontSize: 16, fontWeight: '600', color: C.ink }}>{r.name}</Text>
                                        <Text style={{ fontSize: 13, color: C.muted }}>{r.code}</Text>
                                        {overStock(r) && <Text style={{ fontSize: 13, color: C.red }}>{`${from?.name}-da diňe ${fmtQty(r.free)} sany galdy`}</Text>}
                                        <View className="flex-row items-center" style={{ marginTop: 10, gap: 10 }}>
                                            <View className="flex-row items-center" style={{ flex: 1, gap: 6 }}>
                                                <Text style={{ fontSize: 13, fontWeight: '700', color: C.label }}>GALDY</Text>
                                                {freeText(r)}
                                            </View>
                                            {stepper(r)}
                                            {deleteBtn(r)}
                                        </View>
                                    </View>
                                );
                            }
                            return (
                                <View key={r.code} className="flex-row items-center" style={{ paddingHorizontal: 18, paddingVertical: 12, backgroundColor: bg, borderTopWidth: 1, borderTopColor: C.lineSoft, gap: 12 }}>
                                    <View style={{ flex: 1, minWidth: 0 }}>
                                        <Text style={{ fontSize: 17, color: C.ink }}>{r.name}</Text>
                                        <Text style={{ fontSize: 13, color: C.muted }}>{r.code}</Text>
                                        {overStock(r) && <Text style={{ fontSize: 13, color: C.red }}>{`${from?.name}-da diňe ${fmtQty(r.free)} sany galdy`}</Text>}
                                    </View>
                                    <View style={{ width: 130, alignItems: 'flex-end' }}>{freeText(r)}</View>
                                    <View style={{ width: 172, alignItems: 'center' }}>{stepper(r)}</View>
                                    {deleteBtn(r)}
                                </View>
                            );
                        })}

                        {rows.length > 0 && (
                            <View className="flex-row items-center justify-between" style={{ paddingHorizontal: isPhone ? 14 : 18, paddingVertical: 14, backgroundColor: C.mist, borderTopWidth: 1, borderTopColor: C.mistBorder }}>
                                <Text style={{ fontSize: 16, fontWeight: '700', color: C.navy }}>Jemi: {rows.length} haryt</Text>
                                <Text style={{ fontSize: 16, fontWeight: '700', color: C.navy }}>{fmtQty(totalQty)} sany</Text>
                            </View>
                        )}
                    </View>

                    {/* Comment */}
                    <View style={{ marginTop: 16 }}>
                        <FieldLabel>BELLIK</FieldLabel>
                        <TextInput
                            value={comment}
                            onChangeText={setComment}
                            placeholder="Bellik (hökman däl)"
                            placeholderTextColor={C.placeholder}
                            multiline
                            style={{ minHeight: 70, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: C.ink, backgroundColor: C.white, borderRadius: 14, borderWidth: 1.5, borderColor: C.border, textAlignVertical: 'top' }}
                        />
                    </View>

                    <ErrorBox text={error} />

                    {/* Save */}
                    <TouchableOpacity
                        onPress={save}
                        disabled={saving}
                        className="flex-row items-center justify-center"
                        style={{ marginTop: 18, height: 56, borderRadius: 16, backgroundColor: saving ? C.placeholder : C.brand }}
                    >
                        {saving ? <ActivityIndicator color="#fff" /> : <Ionicons name="save-outline" size={22} color="#fff" />}
                        <Text style={{ marginLeft: 10, fontSize: 18, fontWeight: '700', color: '#fff' }}>Geçirmegi ýatda sakla</Text>
                    </TouchableOpacity>
                    <Text style={{ marginTop: 8, textAlign: 'center', fontSize: 13, color: C.muted }}>
                        Ugratýan geçirim operator tarapyndan tassyklanmaly.
                    </Text>
                </ScrollView>
            </SafeAreaView>
        </AutocompleteDropdownContextProvider>
    );
}