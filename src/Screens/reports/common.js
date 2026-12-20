// Shared pieces for the Hasabatlar screens (Haryt geçirmek, Haryt hereketi)
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Alert, Modal, TextInput, FlatList } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { AutocompleteDropdown } from 'react-native-autocomplete-dropdown';
import Ionicons from '@react-native-vector-icons/ionicons';
import { fetchProducts } from '../../store/productSlice';
import { scanQr } from '../../api/qrScanner';
import { C, shadow } from '../../theme/colors';
import { useLayout } from '../../theme/useLayout';

// ---------- Title row: back button, title, optional right button ----------
export function ScreenTitle({ title, onBack, right }) {
    const { isPhone } = useLayout();
    return (
        <View className="flex-row items-center" style={{ marginBottom: 16 }}>
            <TouchableOpacity
                onPress={onBack}
                accessibilityLabel="Yza"
                className="items-center justify-center"
                style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: C.white, borderWidth: 1, borderColor: C.line }}
            >
                <Ionicons name="arrow-back" size={22} color={C.text2} />
            </TouchableOpacity>
            <Text style={{ flex: 1, marginLeft: 12, fontSize: isPhone ? 20 : 24, fontWeight: '700', color: C.navy }}>{title}</Text>
            {right}
        </View>
    );
}

export function ErrorBox({ text }) {
    if (!text) return null;
    return (
        <View className="flex-row items-start p-4" style={{ marginTop: 16, backgroundColor: C.redBg, borderWidth: 1, borderColor: '#FECACA', borderRadius: 16 }}>
            <Ionicons name="alert-circle-outline" size={22} color={C.red} />
            <Text style={{ marginLeft: 10, fontSize: 16, color: C.red, flex: 1 }}>{text}</Text>
        </View>
    );
}

export function FieldLabel({ children }) {
    return <Text style={{ fontSize: 13, fontWeight: '700', color: C.label, marginBottom: 6, letterSpacing: 0.5 }}>{children}</Text>;
}

// ---------- Warehouse select: a field that opens a searchable list ----------
// value: { id, name } | null; allLabel: when set, the list starts with an "all" option (value null)
// style: pass { flex: 0 } when the parent is a column (phone), default fills a row
// disabledId: warehouse chosen on the other side — shown greyed out, can't be picked
export function WarehouseSelect({ label, value, onChange, warehouses, loading, disabledId, disabledNote, allLabel, placeholder, style }) {
    const [open, setOpen] = useState(false);
    const [q, setQ] = useState('');

    const list = useMemo(() => {
        const s = q.trim().toLowerCase();
        return (warehouses || []).filter((w) => !s || w.name.toLowerCase().includes(s));
    }, [warehouses, q]);

    const shown = value?.name || allLabel || placeholder || 'Ammary saýlaň';
    const empty = !value && !allLabel;

    return (
        <View style={[{ flex: 1, minWidth: 0 }, style]}>
            {!!label && <FieldLabel>{label}</FieldLabel>}
            <TouchableOpacity
                onPress={() => {
                    setQ('');
                    setOpen(true);
                }}
                className="flex-row items-center"
                style={{ height: 52, paddingHorizontal: 14, backgroundColor: C.white, borderRadius: 14, borderWidth: 1.5, borderColor: C.border }}
            >
                <Ionicons name="business-outline" size={20} color={empty ? C.placeholder : C.brand} />
                <Text numberOfLines={1} style={{ flex: 1, marginLeft: 10, fontSize: 17, color: empty ? C.placeholder : C.ink, fontWeight: empty ? '400' : '600' }}>
                    {shown}
                </Text>
                <Ionicons name="chevron-down" size={20} color={C.muted} />
            </TouchableOpacity>

            <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
                <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
                    <TouchableOpacity
                        activeOpacity={1}
                        onPress={() => setOpen(false)}
                        accessibilityLabel="Ýap"
                        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,42,107,0.35)' }}
                    />
                    <View style={{ alignSelf: 'center', width: '100%', maxWidth: 520, maxHeight: '80%', backgroundColor: C.white, borderRadius: 20, overflow: 'hidden', ...shadow(10) }}>
                        <View style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: C.line }}>
                            <Text style={{ fontSize: 19, fontWeight: '700', color: C.navy, marginBottom: 10 }}>{label || 'Ammar'}</Text>
                            <TextInput
                                value={q}
                                onChangeText={setQ}
                                placeholder="Gözle..."
                                placeholderTextColor={C.placeholder}
                                style={{ height: 46, paddingHorizontal: 14, fontSize: 16, color: C.ink, backgroundColor: C.zebra, borderRadius: 12, borderWidth: 1, borderColor: C.line }}
                            />
                        </View>
                        {loading ? (
                            <ActivityIndicator color={C.brand} style={{ margin: 30 }} />
                        ) : (
                            <FlatList
                                data={allLabel ? [{ id: '', name: allLabel, all: true }, ...list] : list}
                                keyExtractor={(w) => w.id || 'all'}
                                keyboardShouldPersistTaps="handled"
                                ListEmptyComponent={<Text style={{ padding: 20, textAlign: 'center', color: C.muted, fontSize: 16 }}>Ammar tapylmady</Text>}
                                renderItem={({ item }) => {
                                    const sel = item.all ? !value : value?.id === item.id;
                                    if (!item.all && item.id === disabledId) {
                                        return (
                                            <View className="flex-row items-center" style={{ paddingHorizontal: 18, paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: C.lineSoft, opacity: 0.45 }}>
                                                <Text style={{ flex: 1, fontSize: 17, color: C.ink }}>{item.name}</Text>
                                                {!!disabledNote && <Text style={{ fontSize: 13, color: C.muted }}>{disabledNote}</Text>}
                                            </View>
                                        );
                                    }
                                    return (
                                        <TouchableOpacity
                                            onPress={() => {
                                                onChange(item.all ? null : { id: item.id, name: item.name });
                                                setOpen(false);
                                            }}
                                            className="flex-row items-center"
                                            style={{ paddingHorizontal: 18, paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: C.lineSoft, backgroundColor: sel ? C.mist : C.white }}
                                        >
                                            <Text style={{ flex: 1, fontSize: 17, color: sel ? C.navy : C.ink, fontWeight: sel ? '700' : '400' }}>{item.name}</Text>
                                            {sel && <Ionicons name="checkmark" size={22} color={C.brand} />}
                                        </TouchableOpacity>
                                    );
                                }}
                            />
                        )}
                    </View>
                </View>
            </Modal>
        </View>
    );
}

// ---------- Product search with QR button ----------
// onSelect({ id, title }) ; clearAfterSelect: empties the input (used to add rows one by one)
export function ProductSearch({ onSelect, onClear, clearAfterSelect, placeholder }) {
    const dispatch = useDispatch();
    const { list: productsList, loading: productsLoading } = useSelector((s) => s.products);
    const ctrl = useRef(null);
    const [scanning, setScanning] = useState(false);

    useEffect(() => {
        dispatch(fetchProducts(''));
    }, [dispatch]);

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

    return (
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
                        onSelect({ id: item.id, title: item.title });
                        if (clearAfterSelect) {
                            setTimeout(() => {
                                ctrl.current?.clear?.();
                                ctrl.current?.close?.();
                            }, 0);
                        }
                    }}
                    onClear={onClear}
                    debounce={400}
                    loading={productsLoading}
                    suggestionsListMaxHeight={300}
                    textInputProps={{
                        placeholder: placeholder || 'Haryt gözle...',
                        placeholderTextColor: C.placeholder,
                        style: { paddingHorizontal: 14, fontSize: 17, color: C.ink, height: 50 },
                    }}
                    inputContainerStyle={{ backgroundColor: C.white, borderRadius: 14, borderWidth: 1.5, borderColor: C.border }}
                    suggestionsListContainerStyle={{ borderRadius: 14, backgroundColor: C.white, ...shadow(6) }}
                    renderItem={(item) => <Text style={{ padding: 14, fontSize: 16, color: C.text2 }}>{item.title}</Text>}
                />
            </View>
        </View>
    );
}

// ---------- Helpers ----------
export const dmy = (d) => `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
// "2026-12-03" -> "03.12.2026"
export const isoToDmy = (s) => {
    const [y, m, d] = String(s || '').split('-');
    return d ? `${d}.${m}.${y}` : String(s || '');
};
