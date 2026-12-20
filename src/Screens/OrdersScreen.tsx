import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
    Text,
    View,
    ScrollView,
    TextInput,
    TouchableOpacity,
    Pressable,
    Alert,
    Image,
    ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import {
    AutocompleteDropdown,
    AutocompleteDropdownContextProvider,
} from 'react-native-autocomplete-dropdown';
import Ionicons from '@react-native-vector-icons/ionicons';
import { launchCamera } from 'react-native-image-picker';
import { fetchPartners } from '../store/partnerSlice';
import { fetchProducts } from '../store/productSlice';
import { postRealization, ORGANIZATION, CURRENCY } from '../api/realization';
import {
    savePhotosToDevice,
    makePhotoName,
    DEVICE_FOLDER,
    PHOTO_MAX_SIZE,
    PHOTO_QUALITY,
} from '../api/devicePhotos';
import { C, shadow } from '../theme/colors';
import { useLayout } from '../theme/useLayout';
import { scanQr, ensureCameraPermission } from '../api/qrScanner';
import {fetchStock, MAIN_WAREHOUSE, fmtQty} from '../api/stock';

// ---------- helpers ----------
// 4700 -> "4 700", 4700.5 -> "4 700,50"
const fmt = (n) => {
    const v = Math.round((Number(n) || 0) * 100) / 100;
    const [int, dec] = Math.abs(v).toFixed(2).split('.');
    const s = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (dec === '00' ? '' : `,${dec}`);
    return v < 0 ? `-${s}` : s;
};

// keep what the seller types in a money field: digits + one separator, max 2 decimals
const cleanMoney = (t) => {
    let s = String(t).replace(/\s/g, '').replace(/[^0-9.,]/g, '');
    const i = s.search(/[.,]/);
    if (i >= 0) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/[.,]/g, '').slice(0, 2);
    return s;
};

// "4 700,5" / "4700.5" -> 4700.5
const toNumber = (text) => {
    const n = parseFloat(String(text).replace(/\s/g, '').replace(',', '.'));
    return Number.isFinite(n) ? n : 0;
};

const PHOTO_SLOTS = 4;

// label (shown) -> value of Перечисления.ТипыДоставок (sent to 1C)
// CHECK the names marked "?" in the configurator: an unknown name returns
// "Неизвестный тип доставки: ..." from 1C.
const DELIVERY_OPTIONS = [
    { label: 'Eltip bermek we gurnamak', value: 'ДоставкаИУстановка' }, // ?
    { label: 'Eltip bermek', value: 'ТолькоДоставка' },
    { label: 'Musderi ozi alya', value: 'Самодоставка' }, // ?
];

const newLine = () => ({
    key: String(Date.now() + Math.random()),
    productId: null, // product code (КодНоменклатуры)
    name: '',
    qty: 1,
    price: 0,
    priceText: '', // what is shown in the price field (keeps "12," while typing)
    warehouse: false, // "Ammar" - unchecked by default
    store: false, // "Magazin"
});

// Reusable checkbox (44 px touch target)
function Checkbox({ checked, onPress, label, busy }) {
    return (
        <Pressable
            onPress={onPress}
            hitSlop={6}
            accessibilityRole="checkbox"
            accessibilityState={{ checked }}
            accessibilityLabel={label}
            style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                borderWidth: checked ? 0 : 2,
                borderColor: C.border,
                backgroundColor: checked ? C.brand : C.white,
                alignItems: 'center',
                justifyContent: 'center',
            }}
        >
            {busy ? (
                <ActivityIndicator color={checked ? '#fff' : C.brand} />
            ) : (
                checked && <Ionicons name="checkmark" size={26} color="#fff" />
            )}
        </Pressable>
    );
}

// Segment of the Nagt / Kredit switch
function Segment({ active, icon, label, onPress, stretch }) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[
                {
                    height: 44,
                    paddingHorizontal: 22,
                    borderRadius: 11,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flex: stretch ? 1 : undefined,
                    backgroundColor: active ? C.white : 'transparent',
                },
                active ? shadow(2, '#0F172A') : null,
            ]}
        >
            <Ionicons name={icon} size={20} color={active ? C.brand : C.label} />
            <Text style={{ marginLeft: 8, fontSize: 16, fontWeight: active ? '700' : '500', color: active ? C.brand : C.label }}>
                {label}
            </Text>
        </Pressable>
    );
}

// Card wrapper
function Card({ children, style }) {
    const { radius, gap } = useLayout();
    return (
        <View
            style={[
                { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: radius, marginBottom: gap },
                style,
            ]}
        >
            {children}
        </View>
    );
}

const H2 = ({ children }) => {
    const { isPhone } = useLayout();
    return <Text style={{ fontSize: isPhone ? 18 : 20, fontWeight: '700', color: C.navy }}>{children}</Text>;
};

// Phone: checkbox with its label inside one big button (Ammar / Magazin)
function CheckChip({ checked, onPress, label, busy }) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="checkbox"
            accessibilityState={{ checked }}
            style={{
                flex: 1,
                height: 46,
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 12,
                borderWidth: 1.5,
                borderColor: checked ? '#93B6EE' : C.line,
                borderRadius: 12,
                backgroundColor: checked ? '#F7FAFF' : C.white,
            }}
        >
            <View
                style={{
                    width: 28,
                    height: 28,
                    borderRadius: 8,
                    borderWidth: checked ? 0 : 2,
                    borderColor: C.border,
                    backgroundColor: checked ? C.brand : C.white,
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                {busy ? (
                    <ActivityIndicator size="small" color={checked ? '#fff' : C.brand} />
                ) : (
                    checked && <Ionicons name="checkmark" size={20} color="#fff" />
                )}
            </View>
            <Text style={{ marginLeft: 10, fontSize: 15, fontWeight: '500', color: C.ink }}>{label}</Text>
        </Pressable>
    );
}

const SmallLabel = ({ children }) => (
    <Text style={{ fontSize: 12, fontWeight: '700', color: C.muted, marginBottom: 4 }}>{children}</Text>
);
const Label = ({ children }) => (
    <Text style={{ fontSize: 15, fontWeight: '500', color: C.label, marginBottom: 8 }}>{children}</Text>
);

// One photo square: empty -> camera icon, filled -> thumbnail (tap = retake, x = remove)
function PhotoSlot({ photo, onPress, onRemove }) {
    return (
        <View style={{ flex: 1, aspectRatio: 1 }}>
            <Pressable
                onPress={onPress}
                accessibilityLabel="Surat al"
                style={{
                    flex: 1,
                    borderRadius: 16,
                    borderWidth: photo ? 0 : 2,
                    borderStyle: 'dashed',
                    borderColor: C.border,
                    backgroundColor: C.zebra,
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                }}
            >
                {photo ? (
                    <Image source={{ uri: photo.uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                ) : (
                    <>
                        <Ionicons name="camera-outline" size={32} color={C.placeholder} />
                        <Text style={{ marginTop: 6, fontSize: 14, color: C.muted }}>Surat</Text>
                    </>
                )}
            </Pressable>
            {photo && (
                <TouchableOpacity
                    onPress={onRemove}
                    hitSlop={8}
                    accessibilityLabel="Suraty poz"
                    style={{ position: 'absolute', top: -10, right: -10, borderRadius: 14, backgroundColor: C.white }}
                >
                    <Ionicons name="close-circle" size={28} color={C.red} />
                </TouchableOpacity>
            )}
        </View>
    );
}

// Product search field with a QR button in front of it.
// - QR button: opens the camera scanner; the text from the QR code goes into the search.
// - When the screen layout changes (e.g. rotating the tablet) the row is rebuilt and the
//   dropdown would forget its text, so on every new mount it puts the already selected
//   product back in (the data itself lives in `lines`).
function ProductPicker({ value, dataSet, loading, onChangeText, onSelectItem, onClear }) {
    const restored = useRef(false);
    const ctrl = useRef(null);
    const [scanning, setScanning] = useState(false);

    const onScan = async () => {
        if (scanning) return;
        setScanning(true);
        try {
            const text = (await scanQr())?.trim();
            if (!text) return; // cancelled
            ctrl.current?.setInputText?.(text);
            onChangeText?.(text); // same search as typing
            ctrl.current?.open?.();
        } catch (e) {
            Alert.alert('QR', String(e?.message || e));
        } finally {
            setScanning(false);
        }
    };

    return (
        <View className="flex-row items-center" style={{ gap: 8 }}>
            <TouchableOpacity
                onPress={onScan}
                disabled={scanning}
                accessibilityLabel="QR kody skanirle"
                className="items-center justify-center"
                style={{
                    width: 46,
                    height: 46,
                    borderRadius: 12,
                    backgroundColor: C.mist,
                    borderWidth: 1.5,
                    borderColor: C.mistBorder,
                }}
            >
                {scanning ? (
                    <ActivityIndicator color={C.brand} />
                ) : (
                    <Ionicons name="qr-code-outline" size={24} color={C.brand} />
                )}
            </TouchableOpacity>
            <View style={{ flex: 1, minWidth: 0 }}>
                <AutocompleteDropdown
                    controller={(c) => {
                        if (!c) return;
                        ctrl.current = c;
                        if (restored.current) return;
                        restored.current = true;
                        if (value?.id) {
                            if (c.setItem) c.setItem(value);
                            else c.setInputText?.(value.title);
                        }
                    }}
                    clearOnFocus={false}
                    closeOnBlur
                    closeOnSubmit
                    showChevron={false}
                    dataSet={dataSet}
                    onChangeText={onChangeText}
                    onSelectItem={onSelectItem}
                    onClear={onClear}
                    debounce={400}
                    loading={loading}
                    suggestionsListMaxHeight={240}
                    textInputProps={{
                        placeholder: 'Haryt gözle...',
                        placeholderTextColor: C.placeholder,
                        style: { paddingHorizontal: 12, fontSize: 16, color: C.ink, height: 46 },
                    }}
                    inputContainerStyle={{
                        backgroundColor: C.white,
                        borderRadius: 12,
                        borderWidth: 1.5,
                        borderColor: C.border,
                    }}
                    suggestionsListContainerStyle={{ borderRadius: 12, backgroundColor: C.white, ...shadow(6) }}
                    renderItem={(item) => <Text style={{ padding: 14, fontSize: 16, color: C.text2 }}>{item.title}</Text>}
                />
            </View>
        </View>
    );
}

// product table column widths
const COL = { qty: 140, price: 112, amm: 64, mag: 76, del: 44, gap: 10 };

// ---------- screen ----------
export default function OrdersScreen() {
    const dispatch = useDispatch();
    const { list: partnersList, loading: partnersLoading, error: partnersError } = useSelector(
        (s) => s.partners
    );
    const { list: productsList, loading: productsLoading } = useSelector((s) => s.products);
    // { user, seller, cashCustomer, warehouse } from /mobileapi/login
    const profile = useSelector((s) => s.auth?.profile ?? null);
    const cashCustomer = profile?.cashCustomer ?? null;

    const customerController = useRef(null);

    const [customer, setCustomer] = useState(null); // { id: code, title: name } - credit only
    const [credit, setCredit] = useState(false);
    const [cash, setCash] = useState(true); // "Nagt"
    const [lines, setLines] = useState([newLine()]);
    const [delivery, setDelivery] = useState(null); // one of DELIVERY_OPTIONS or null
    const [deliveryOpen, setDeliveryOpen] = useState(false);
    const [cashPaid, setCashPaid] = useState('');
    const [months, setMonths] = useState('');
    const [warehouseComment, setWarehouseComment] = useState('');
    const [clientComment, setClientComment] = useState('');
    // fixed number of slots; each is null or { uri, fileName, type, base64 }
    const [photos, setPhotos] = useState(Array(PHOTO_SLOTS).fill(null));
    const [saving, setSaving] = useState(false);

    const total = useMemo(() => lines.reduce((s, l) => s + l.qty * l.price, 0), [lines]);

    const searchPartners = useCallback(
        (q) => {
            if (typeof q === 'string' && q.length > 0) dispatch(fetchPartners(q));
        },
        [dispatch]
    );
    const searchProducts = useCallback(
        (q) => {
            // GET /products?search=...  (empty text -> first 30 products)
            if (typeof q === 'string') dispatch(fetchProducts(q));
        },
        [dispatch]
    );

    // load the first products so the dropdown isn't empty before typing
    useEffect(() => {
        dispatch(fetchProducts(''));
    }, [dispatch]);

    // open the camera for slot `index` (also used to retake)
    const takePhoto = useCallback(async (index) => {
        try {
            // the scanner adds the CAMERA permission to the app, so it must be granted first
            if (!(await ensureCameraPermission())) {
                return Alert.alert('Kamera', 'Kamera ygtyýarnamasy ýok');
            }
            const res = await launchCamera({
                mediaType: 'photo',
                cameraType: 'back',
                quality: PHOTO_QUALITY,
                maxWidth: PHOTO_MAX_SIZE,
                maxHeight: PHOTO_MAX_SIZE,
                saveToPhotos: false, // not to the gallery; the resized copy is saved to the app folder after sending
                includeBase64: true, // 1C expects photos as base64 in JSON
            });
            if (res.didCancel) return;
            if (res.errorCode) {
                return Alert.alert(
                    'Kamera',
                    res.errorCode === 'permission'
                        ? 'Kamera ygtyýarnamasy ýok'
                        : res.errorMessage || res.errorCode
                );
            }
            const asset = res.assets?.[0];
            if (!asset?.uri || !asset?.base64) return;
            const photo = {
                uri: asset.uri,
                fileName: asset.fileName || `photo_${Date.now()}.jpg`,
                type: asset.type || 'image/jpeg',
                base64: asset.base64,
            };
            setPhotos((prev) => prev.map((p, i) => (i === index ? photo : p)));
        } catch (e) {
            Alert.alert('Kamera', String(e?.message || e));
        }
    }, []);

    const removePhoto = (index) =>
        setPhotos((prev) => prev.map((p, i) => (i === index ? null : p)));

    // Ammar and Magazin can both be off, but never both on: checking one clears the other
    // ----- "Ammar" = ship from MAIN_WAREHOUSE: checked only if there is enough free stock -----
    const stockCache = useRef(new Map()); // product code -> { free, inStock, reserved, at }
    const [checkingKey, setCheckingKey] = useState(null);

    const getMainStock = async (code) => {
        const cached = stockCache.current.get(code);
        if (cached && Date.now() - cached.at < 30000) return cached; // 30 s cache
        const res = await fetchStock(code, MAIN_WAREHOUSE);
        const row = res.warehouses[0] || { inStock: 0, reserved: 0, free: 0 };
        const v = { ...row, at: Date.now() };
        stockCache.current.set(code, v);
        return v;
    };

    // quantity of this product on all "Ammar" rows, with this row counted as `qty`
    const ammarNeed = (code, key, qty) =>
        lines.filter((x) => x.productId === code && x.warehouse && x.key !== key).reduce((s, x) => s + x.qty, 0) + qty;

    const notEnoughAlert = (name, stock, need) =>
        Alert.alert(
            'Ammarda ýeterlik ýok',
            `${name}\n\n${MAIN_WAREHOUSE}: ${fmtQty(stock.free)} sany bar` +
                (stock.reserved ? ` (ýene ${fmtQty(stock.reserved)} rezerwde)` : '') +
                `\nGerek: ${fmtQty(need)} sany`
        );

    const toggleWarehouse = async (l) => {
        if (l.warehouse) return updateLine(l.key, { warehouse: false });
        if (!l.productId) return Alert.alert('Ammar', 'Ilki harydy saýlaň');
        updateLine(l.key, { warehouse: true, store: false });
        setCheckingKey(l.key);
        try {
            const need = ammarNeed(l.productId, l.key, l.qty);
            const stock = await getMainStock(l.productId);
            if (need > stock.free) {
                updateLine(l.key, { warehouse: false });
                notEnoughAlert(l.name, stock, need);
            }
        } catch (e) {
            updateLine(l.key, { warehouse: false });
            Alert.alert('Ammar', `Galyndyny barlap bolmady\n${e?.message || e}`);
        } finally {
            setCheckingKey(null);
        }
    };

    // "+" on an "Ammar" row must not go over the stock
    const incQty = async (l) => {
        if (!l.warehouse || !l.productId) return updateLine(l.key, { qty: l.qty + 1, qtyText: undefined });
        try {
            const need = ammarNeed(l.productId, l.key, l.qty + 1);
            const stock = await getMainStock(l.productId);
            if (need > stock.free) return notEnoughAlert(l.name, stock, need);
            updateLine(l.key, { qty: l.qty + 1, qtyText: undefined });
        } catch (e) {
            Alert.alert('Ammar', `Galyndyny barlap bolmady\n${e?.message || e}`);
        }
    };
    // quantity typed with the keyboard: digits only while typing
    const typeQty = (l, t) => {
        const text = String(t).replace(/\D/g, '').slice(0, 6);
        updateLine(l.key, { qtyText: text, qty: text ? parseInt(text, 10) : 0 });
    };

    // when the field loses focus: at least 1, and an "Ammar" row must not go over the stock
    const finishQty = async (l) => {
        const qty = Math.max(1, l.qty || 0);
        updateLine(l.key, { qty, qtyText: undefined });
        if (!l.warehouse || !l.productId) return;
        try {
            const stock = await getMainStock(l.productId);
            const others = ammarNeed(l.productId, l.key, 0);
            if (others + qty > stock.free) {
                notEnoughAlert(l.name, stock, others + qty);
                updateLine(l.key, { qty: Math.max(1, Math.floor(stock.free - others)) });
            }
        } catch (e) {
            Alert.alert('Ammar', `Galyndyny barlap bolmady\n${e?.message || e}`);
        }
    };

    const toggleStore = (l) => updateLine(l.key, l.store ? { store: false } : { store: true, warehouse: false });

    const updateLine = (key, patch) =>
        setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));

    const removeLine = (key) =>
        setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.key !== key) : prev));

    // Kredit -> customer search enabled
    const pickCredit = () => {
        setCredit(true);
        setCash(false);
    };

    // Nagt -> customer = cashCustomer from the profile
    const pickCash = () => {
        setCash(true);
        setCredit(false);
        setCustomer(null);
    };

    const reset = () => {
        customerController.current?.clear?.();
        setCustomer(null);
        setCredit(false);
        setCash(true);
        setLines([newLine()]);
        setDelivery(null);
        setDeliveryOpen(false);
        setCashPaid('');
        setMonths('');
        setWarehouseComment('');
        setClientComment('');
        setPhotos(Array(PHOTO_SLOTS).fill(null));
        stockCache.current.clear();
    };

    // returns an error text or null
    const validate = () => {
        // 1) customer
        if (cash && !cashCustomer?.name) return 'Ulanyja nagt müşderi bellenmedik';
        if (credit && !customer?.title) return 'Müşderi saýlaň';
        if (!profile?.warehouse?.name) return 'Ulanyja ammar bellenmedik';

        // 2) products: at least one; every row needs product, qty >= 1, price > 0
        if (!lines.some((l) => l.productId)) return 'Iň bolmanda bir haryt goşuň';
        for (let i = 0; i < lines.length; i++) {
            const l = lines[i];
            const row = `${i + 1}-nji setir`;
            if (!l.productId) return `${row}: haryt saýlaň`;
            if (!(l.qty >= 1)) return `${row}: sany iň az 1 bolmaly`;
            if (!(l.price > 0)) return `${row}: bahasyny giriziň`;
        }

        // 3) credit -> months >= 1
        if (credit) {
            const m = Number(months);
            if (!Number.isInteger(m) || m < 1) return 'Kredit üçin garaşykly aý iň az 1 bolmaly';
        }

        // 4) cash paid can't exceed the total
        if (toNumber(cashPaid) > total) return 'Nagt töleg jemi summadan köp bolup bilmez';

        return null;
    };

    // JSON for the 1C service (fields are found by name in 1C)
    const getPartnerName = () => (cash ? cashCustomer?.name : customer?.title) || '';

    // photos with final names: "<partner>_<yyyy-MM-dd_HH-mm-ss>_<N>.jpg"
    const namePhotos = (date) =>
        photos
            .filter(Boolean)
            .map((p, i) => ({ ...p, fileName: makePhotoName(getPartnerName(), date, i + 1) }));

    const buildBody = (namedPhotos) => {
        const partnerName = getPartnerName();
        const body = {
            Организация: ORGANIZATION,
            Партнер: partnerName,
            Контрагент: partnerName,
            Склад: profile.warehouse.name,
            Валюта: CURRENCY,
            КредитМесяц: credit ? Number(months) : 0,
            ОплатаНаличным: toNumber(cashPaid),
            КомментарийНаСклад: warehouseComment.trim(),
            КомментарийНаЧек: clientComment.trim(),
            ПровестиДокумент: false,
            Товары: lines.map((l) => ({
                КодНоменклатуры: l.productId,
                Количество: l.qty,
                Цена: l.price,
                ДоставкаИзСклада: l.warehouse, // "Ammar"   -> "Ammardan" in 1C
                ДоставкаИзМагазина: l.store, // "Magazin" -> "Доставка из магазина" in 1C
            })),
            Фото: namedPhotos.map((p) => ({ Имя: p.fileName, Данные: p.base64 })),
        };
        if (profile.seller?.name) body.Продавец = profile.seller.name;
        if (delivery) body.ТипДоставки = delivery.value; // empty -> 1C default
        return body;
    };

    const save = async () => {
        if (saving) return;
        const error = validate();
        if (error) return Alert.alert('Ýalňyşlyk', error);

        setSaving(true);
        try {
            const namedPhotos = namePhotos(new Date()); // same names in 1C and on the tablet
            const res = await postRealization(buildBody(namedPhotos));
            // keep a copy of the (resized) photos on the tablet; a failure here doesn't affect the order
            const local = await savePhotosToDevice(namedPhotos);
            let photoText = '';
            if (local.total > 0) {
                photoText =
                    `\nTabletde saklandy: ${local.saved.length} / ${local.total} (${DEVICE_FOLDER})` +
                    (local.errors.length ? `\n${local.errors.join('\n')}` : '');
            }
            Alert.alert(
                'Sargyt saklandy',
                `№ ${res.Номер}` +
                    (res.ПрикрепленоФайлов ? `\nSuratlar: ${res.ПрикрепленоФайлов}` : '') +
                    photoText
            );
            reset();
        } catch (e) {
            const text = [e?.message, ...(e?.details || [])].filter(Boolean).join('\n');
            Alert.alert('Ýalňyşlyk', text || 'Näbelli ýalňyşlyk');
        } finally {
            setSaving(false);
        }
    };

    const { isPhone, pad, twoLineRows } = useLayout();
    const photoCount = photos.filter(Boolean).length;
    const inputBox = {
        height: isPhone ? 50 : 52,
        borderWidth: 1.5,
        borderColor: C.border,
        borderRadius: 12,
        backgroundColor: C.white,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
    };


    // ----- product line pieces (shared by tablet row and phone block) -----
    const productInput = (l) => (
        <ProductPicker
            value={l.productId ? { id: l.productId, title: l.name, price: l.price } : null}
            dataSet={productsList}
            loading={productsLoading}
            onChangeText={searchProducts}
            onSelectItem={(item) => {
                if (item) {
                    updateLine(l.key, {
                        ...(item.id !== l.productId ? { warehouse: false } : null), // new product: check stock again
                        productId: item.id,
                        name: item.title,
                        price: item.price ?? 0,
                        priceText: item.price ? String(item.price) : '',
                    });
                } else {
                    updateLine(l.key, { productId: null, name: '', price: 0, priceText: '', warehouse: false });
                }
            }}
            onClear={() => updateLine(l.key, { productId: null, name: '', price: 0, priceText: '', warehouse: false })}
        />
    );
    const qtyStepper = (l, width) => (
        <View
            className="flex-row items-center overflow-hidden"
            style={{ width, height: 48, borderWidth: 1.5, borderColor: C.border, borderRadius: 12 }}
        >
            <TouchableOpacity
                accessibilityLabel="Azalt"
                onPress={() => updateLine(l.key, { qty: Math.max(1, l.qty - 1), qtyText: undefined })}
                className="items-center justify-center"
                style={{ width: 44, height: 48, backgroundColor: C.zebra }}
            >
                <Ionicons name="remove" size={22} color={C.text2} />
            </TouchableOpacity>
            <TextInput
                value={l.qtyText !== undefined ? l.qtyText : String(l.qty)}
                onChangeText={(t) => typeQty(l, t)}
                onEndEditing={() => finishQty(l)}
                keyboardType="number-pad"
                selectTextOnFocus
                maxLength={6}
                accessibilityLabel="Sany"
                style={{ flex: 1, minWidth: 0, height: 48, padding: 0, textAlign: 'center', fontSize: 18, fontWeight: '700', color: C.ink }}
            />
            <TouchableOpacity
                accessibilityLabel="Köpelt"
                onPress={() => incQty(l)}
                className="items-center justify-center"
                style={{ width: 44, height: 48, backgroundColor: C.zebra }}
            >
                <Ionicons name="add" size={22} color={C.text2} />
            </TouchableOpacity>
        </View>
    );
    const priceInput = (l, width) => (
        <TextInput
            value={l.priceText ?? (l.price ? String(l.price) : '')}
            onChangeText={(t) => {
                const text = cleanMoney(t);
                updateLine(l.key, { priceText: text, price: toNumber(text) });
            }}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={C.placeholder}
            selectTextOnFocus
            style={{
                width,
                height: 48,
                paddingHorizontal: 12,
                borderWidth: 1.5,
                borderColor: C.border,
                borderRadius: 12,
                textAlign: 'right',
                fontSize: 17,
                fontWeight: '500',
                color: C.ink,
                backgroundColor: C.white,
            }}
        />
    );
    const deleteButton = (l) =>
        lines.length > 1 ? (
            <TouchableOpacity
                onPress={() => removeLine(l.key)}
                accessibilityLabel="Setiri poz"
                className="items-center justify-center"
                style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: C.redBg }}
            >
                <Ionicons name="trash-outline" size={20} color={C.red} />
            </TouchableOpacity>
        ) : null;

    return (
        <AutocompleteDropdownContextProvider>
            <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['left', 'right']}>
                <ScrollView
                    contentContainerStyle={{ paddingHorizontal: pad, paddingTop: isPhone ? 16 : 24, paddingBottom: 12 }}
                    keyboardShouldPersistTaps="handled"
                >
                    {/* ---------- Customer ---------- */}
                    <Card style={{ padding: isPhone ? 16 : 20, zIndex: 40 }}>
                        <View className={isPhone ? 'mb-3' : 'flex-row items-center justify-between mb-4'}>
                            <H2>Müşderi</H2>
                            <View
                                className="flex-row"
                                style={{ padding: 4, backgroundColor: C.head, borderRadius: 14, gap: 4, marginTop: isPhone ? 12 : 0 }}
                            >
                                <Segment stretch={isPhone} active={cash} icon="cash-outline" label="Nagt" onPress={pickCash} />
                                <Segment stretch={isPhone} active={credit} icon="calendar-outline" label="Kredit" onPress={pickCredit} />
                            </View>
                        </View>

                        {/* "Nagt" -> fixed cashCustomer, "Kredit" -> search */}
                        {cash ? (
                            <View
                                className="flex-row items-center px-4"
                                style={{
                                    height: 56,
                                    borderRadius: 14,
                                    backgroundColor: C.mist,
                                    borderWidth: 1.5,
                                    borderColor: C.mistBorder,
                                }}
                            >
                                <Ionicons name="cash-outline" size={22} color={C.brand} />
                                <Text
                                    style={{ flex: 1, marginLeft: 12, fontSize: 18, fontWeight: '700', color: C.navy }}
                                    numberOfLines={1}
                                >
                                    {cashCustomer?.name ?? '—'}
                                </Text>
                                <Ionicons name="lock-closed-outline" size={18} color={C.muted} />
                            </View>
                        ) : (
                            <View style={{ zIndex: 30 }}>
                                <AutocompleteDropdown
                                    controller={(c) => {
                                        customerController.current = c;
                                    }}
                                    clearOnFocus={false}
                                    closeOnBlur
                                    closeOnSubmit
                                    dataSet={partnersList}
                                    onChangeText={searchPartners}
                                    onSelectItem={(item) =>
                                        setCustomer(item ? { id: item.id, title: item.title } : null)
                                    }
                                    onClear={() => setCustomer(null)}
                                    debounce={400}
                                    loading={partnersLoading}
                                    suggestionsListMaxHeight={260}
                                    textInputProps={{
                                        placeholder: 'Müşderi gözle...',
                                        placeholderTextColor: C.placeholder,
                                        style: { paddingHorizontal: 16, fontSize: 18, color: C.ink, height: 52 },
                                    }}
                                    inputContainerStyle={{
                                        backgroundColor: C.white,
                                        borderRadius: 14,
                                        borderWidth: 1.5,
                                        borderColor: C.border,
                                    }}
                                    suggestionsListContainerStyle={{ borderRadius: 14, backgroundColor: C.white, ...shadow(6) }}
                                    renderItem={(item) => (
                                        <Text style={{ padding: 16, fontSize: 17, color: C.text2 }}>{item.title}</Text>
                                    )}
                                    EmptyResultComponent={
                                        <Text style={{ padding: 16, color: C.placeholder, textAlign: 'center' }}>
                                            {partnersError ? String(partnersError) : 'Hiç zat tapylmady'}
                                        </Text>
                                    }
                                />
                            </View>
                        )}
                    </Card>

                    {/* ---------- Products ---------- */}
                    <Card style={{ zIndex: 30 }}>
                        <View
                            className="flex-row items-center justify-between"
                            style={{ paddingHorizontal: isPhone ? 16 : 20, paddingTop: isPhone ? 14 : 18, paddingBottom: isPhone ? 10 : 12 }}
                        >
                            <H2>Harytlar</H2>
                            <Text style={{ fontSize: isPhone ? 14 : 15, color: C.muted }}>{lines.length} setir</Text>
                        </View>

                        {/* Table header (tablet only) */}
                        {!isPhone && (
                            <View
                                className="flex-row items-center"
                                style={{ paddingHorizontal: 20, paddingVertical: 10, backgroundColor: C.head, gap: COL.gap }}
                            >
                                {twoLineRows ? (
                                    // 2-line rows: line 1 = product name, line 2 = these columns
                                    <>
                                        <Text style={{ width: COL.qty, fontSize: 14, fontWeight: '700', color: C.text2, textAlign: 'center' }}>SANY</Text>
                                        <Text style={{ flex: 1, fontSize: 14, fontWeight: '700', color: C.text2, textAlign: 'right' }}>BAHA</Text>
                                        <Text style={{ width: COL.amm, fontSize: 14, fontWeight: '700', color: C.text2, textAlign: 'center' }}>AMMAR</Text>
                                        <Text style={{ width: COL.mag, fontSize: 14, fontWeight: '700', color: C.text2, textAlign: 'center' }}>MAGAZIN</Text>
                                    </>
                                ) : (
                                    <>
                                        <Text style={{ flex: 1, fontSize: 14, fontWeight: '700', color: C.text2 }}>ADY</Text>
                                        <Text style={{ width: COL.qty, fontSize: 14, fontWeight: '700', color: C.text2, textAlign: 'center' }}>SANY</Text>
                                        <Text style={{ width: COL.price, fontSize: 14, fontWeight: '700', color: C.text2, textAlign: 'right' }}>BAHA</Text>
                                        <Text style={{ width: COL.amm, fontSize: 14, fontWeight: '700', color: C.text2, textAlign: 'center' }}>AMMAR</Text>
                                        <Text style={{ width: COL.mag, fontSize: 14, fontWeight: '700', color: C.text2, textAlign: 'center' }}>MAGAZIN</Text>
                                        <View style={{ width: COL.del }} />
                                    </>
                                )}
                            </View>
                        )}

                        {lines.map((l, idx) =>
                            // higher zIndex for upper rows so their dropdown lists overlap lower rows
                            isPhone ? (
                                /* Phone: one block per product */
                                <View
                                    key={l.key}
                                    style={{
                                        zIndex: lines.length - idx,
                                        paddingHorizontal: 16,
                                        paddingVertical: 14,
                                        borderTopWidth: 1,
                                        borderTopColor: C.lineSoft,
                                        gap: 10,
                                    }}
                                >
                                    <View className="flex-row items-center" style={{ gap: 10, zIndex: 2 }}>
                                        <View
                                            className="items-center justify-center"
                                            style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: C.mist }}
                                        >
                                            <Text style={{ fontSize: 13, fontWeight: '700', color: C.brand }}>{idx + 1}</Text>
                                        </View>
                                        <View style={{ flex: 1, minWidth: 0 }}>{productInput(l)}</View>
                                        {deleteButton(l)}
                                    </View>
                                    <View className="flex-row" style={{ gap: 10 }}>
                                        <View style={{ flex: 1 }}>
                                            <SmallLabel>SANY</SmallLabel>
                                            {qtyStepper(l, '100%')}
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <SmallLabel>BAHA</SmallLabel>
                                            {priceInput(l, '100%')}
                                        </View>
                                    </View>
                                    <View className="flex-row" style={{ gap: 10 }}>
                                        <CheckChip
                                            label="Ammar"
                                            checked={l.warehouse}
                                            busy={checkingKey === l.key}
                                            onPress={() => toggleWarehouse(l)}
                                        />
                                        <CheckChip
                                            label="Magazin"
                                            checked={l.store}
                                            onPress={() => toggleStore(l)}
                                        />
                                    </View>
                                </View>
                            ) : twoLineRows ? (
                                /* Small tablet: line 1 = product (+ delete), line 2 = qty, price, Ammar, Magazin */
                                <View
                                    key={l.key}
                                    style={{
                                        zIndex: lines.length - idx,
                                        paddingHorizontal: 20,
                                        paddingVertical: 12,
                                        borderTopWidth: 1,
                                        borderTopColor: C.lineSoft,
                                        gap: 10,
                                    }}
                                >
                                    <View className="flex-row items-center" style={{ gap: COL.gap, zIndex: 2 }}>
                                        <View
                                            className="items-center justify-center"
                                            style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: C.mist }}
                                        >
                                            <Text style={{ fontSize: 14, fontWeight: '700', color: C.brand }}>{idx + 1}</Text>
                                        </View>
                                        <View style={{ flex: 1, minWidth: 0 }}>{productInput(l)}</View>
                                        {deleteButton(l)}
                                    </View>
                                    <View className="flex-row items-center" style={{ gap: COL.gap }}>
                                        {qtyStepper(l, COL.qty)}
                                        <View style={{ flex: 1 }}>{priceInput(l, '100%')}</View>
                                        <View style={{ width: COL.amm, alignItems: 'center' }}>
                                            <Checkbox label="Ammardan" checked={l.warehouse} busy={checkingKey === l.key} onPress={() => toggleWarehouse(l)} />
                                        </View>
                                        <View style={{ width: COL.mag, alignItems: 'center' }}>
                                            <Checkbox label="Magazinden" checked={l.store} onPress={() => toggleStore(l)} />
                                        </View>
                                    </View>
                                </View>
                            ) : (
                                /* Tablet: one table row per product */
                                <View
                                    key={l.key}
                                    className="flex-row items-center"
                                    style={{
                                        zIndex: lines.length - idx,
                                        paddingHorizontal: 20,
                                        paddingVertical: 10,
                                        borderTopWidth: 1,
                                        borderTopColor: C.lineSoft,
                                        gap: COL.gap,
                                    }}
                                >
                                    <View style={{ flex: 1, minWidth: 0 }}>{productInput(l)}</View>
                                    {qtyStepper(l, COL.qty)}
                                    {priceInput(l, COL.price)}
                                    <View style={{ width: COL.amm, alignItems: 'center' }}>
                                        <Checkbox
                                            label="Ammardan"
                                            checked={l.warehouse}
                                            busy={checkingKey === l.key}
                                            onPress={() => toggleWarehouse(l)}
                                        />
                                    </View>
                                    <View style={{ width: COL.mag, alignItems: 'center' }}>
                                        <Checkbox
                                            label="Magazinden"
                                            checked={l.store}
                                            onPress={() => toggleStore(l)}
                                        />
                                    </View>
                                    <View style={{ width: COL.del, alignItems: 'center' }}>{deleteButton(l)}</View>
                                </View>
                            )
                        )}

                        {/* Add item */}
                        <View style={{ paddingHorizontal: isPhone ? 16 : 20, paddingTop: isPhone ? 12 : 14, paddingBottom: isPhone ? 16 : 20, borderTopWidth: 1, borderTopColor: C.lineSoft }}>
                            <TouchableOpacity
                                onPress={() => setLines((p) => [...p, newLine()])}
                                className="flex-row items-center justify-center"
                                style={{
                                    height: 52,
                                    borderRadius: 14,
                                    borderWidth: 2,
                                    borderStyle: 'dashed',
                                    borderColor: '#93B6EE',
                                    backgroundColor: '#F7FAFF',
                                }}
                            >
                                <Ionicons name="add" size={24} color={C.brand} />
                                <Text style={{ marginLeft: 8, fontSize: 17, fontWeight: '700', color: C.brand }}>Haryt goş</Text>
                            </TouchableOpacity>
                        </View>
                    </Card>

                    {/* ---------- Payment ---------- */}
                    <Card style={{ padding: isPhone ? 16 : 20, zIndex: 20 }}>
                        <View
                            className="flex-row items-center justify-between"
                            style={{
                                paddingHorizontal: isPhone ? 16 : 20,
                                paddingVertical: isPhone ? 14 : 16,
                                backgroundColor: C.navy,
                                borderRadius: isPhone ? 14 : 16,
                            }}
                        >
                            <Text style={{ fontSize: isPhone ? 17 : 20, fontWeight: '700', color: C.mistBorder, letterSpacing: 1 }}>JEMI</Text>
                            <Text style={{ fontSize: isPhone ? 26 : 32, fontWeight: '700', color: '#fff' }}>
                                {fmt(total)}{' '}
                                <Text style={{ fontSize: isPhone ? 15 : 18, fontWeight: '500', color: C.mistBorder }}>TMT</Text>
                            </Text>
                        </View>

                        <View
                            style={{ marginTop: isPhone ? 14 : 18, gap: 14, zIndex: 10, flexDirection: isPhone ? 'column' : 'row' }}
                        >
                            {/* Delivery select (options or empty) */}
                            <View style={{ flex: isPhone ? undefined : 1, zIndex: 10 }}>
                                <Label>Eltip bermek</Label>
                                <TouchableOpacity
                                    onPress={() => setDeliveryOpen((v) => !v)}
                                    style={[inputBox, { justifyContent: 'space-between' }]}
                                >
                                    <Text style={{ flex: 1, fontSize: 17, color: delivery ? C.ink : C.placeholder }} numberOfLines={1}>
                                        {delivery?.label ?? 'Saýlaň'}
                                    </Text>
                                    <Ionicons name={deliveryOpen ? 'chevron-up' : 'chevron-down'} size={20} color={C.text2} />
                                </TouchableOpacity>
                                {deliveryOpen && (
                                    <View
                                        style={[
                                            {
                                                position: 'absolute',
                                                top: 88,
                                                left: 0,
                                                right: 0,
                                                backgroundColor: C.white,
                                                borderWidth: 1,
                                                borderColor: C.line,
                                                borderRadius: 12,
                                                overflow: 'hidden',
                                                zIndex: 50,
                                            },
                                            shadow(8),
                                        ]}
                                    >
                                        <TouchableOpacity
                                            style={{ paddingHorizontal: 14, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.lineSoft }}
                                            onPress={() => {
                                                setDelivery(null);
                                                setDeliveryOpen(false);
                                            }}
                                        >
                                            <Text style={{ fontSize: 16, color: C.placeholder }}>— boş —</Text>
                                        </TouchableOpacity>
                                        {DELIVERY_OPTIONS.map((opt) => {
                                            const on = delivery?.value === opt.value;
                                            return (
                                                <TouchableOpacity
                                                    key={opt.value}
                                                    style={{
                                                        paddingHorizontal: 14,
                                                        paddingVertical: 14,
                                                        borderBottomWidth: 1,
                                                        borderBottomColor: C.lineSoft,
                                                        backgroundColor: on ? C.mist : C.white,
                                                    }}
                                                    onPress={() => {
                                                        setDelivery(opt);
                                                        setDeliveryOpen(false);
                                                    }}
                                                >
                                                    <Text style={{ fontSize: 16, fontWeight: on ? '700' : '400', color: on ? C.brand : C.ink }}>
                                                        {opt.label}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                )}
                            </View>

                            <View className="flex-row" style={{ flex: isPhone ? undefined : 2, gap: 14 }}>
                            {/* Cash paid */}
                            <View style={{ flex: 1 }}>
                                <Label>Nagt töleg</Label>
                                <View style={inputBox}>
                                    <TextInput
                                        value={cashPaid}
                                        onChangeText={(t) => setCashPaid(cleanMoney(t))}
                                        keyboardType="decimal-pad"
                                        placeholder="0"
                                        placeholderTextColor={C.placeholder}
                                        style={{ flex: 1, fontSize: 17, color: C.ink, padding: 0 }}
                                    />
                                    <Text style={{ fontSize: 15, color: C.muted }}>TMT</Text>
                                </View>
                            </View>

                            {/* Months (required >= 1 for credit) */}
                            <View style={{ flex: 1 }}>
                                <Label>
                                    Garaşykly aý{credit ? <Text style={{ color: C.red }}> *</Text> : null}
                                </Label>
                                <View
                                    style={[
                                        inputBox,
                                        credit && !(Number(months) >= 1) ? { borderColor: '#F87171' } : null,
                                    ]}
                                >
                                    <TextInput
                                        value={months}
                                        onChangeText={(t) => setMonths(t.replace(/[^0-9]/g, ''))}
                                        keyboardType="number-pad"
                                        placeholder="0"
                                        placeholderTextColor={C.placeholder}
                                        style={{ flex: 1, fontSize: 17, color: C.ink, padding: 0 }}
                                    />
                                    <Text style={{ fontSize: 15, color: C.muted }}>aý</Text>
                                </View>
                            </View>
                            </View>
                        </View>
                    </Card>

                    {/* ---------- Comments ---------- */}
                    <Card style={{ padding: isPhone ? 16 : 20 }}>
                        <View style={{ gap: 14, flexDirection: isPhone ? 'column' : 'row' }}>
                            <View style={isPhone ? null : { flex: 1 }}>
                                <Label>Ammara komentariýa</Label>
                                <TextInput
                                    value={warehouseComment}
                                    onChangeText={setWarehouseComment}
                                    multiline
                                    textAlignVertical="top"
                                    placeholder="Merkez ammar üçin goşmaça maglumat"
                                    placeholderTextColor={C.placeholder}
                                    style={{
                                        minHeight: isPhone ? 80 : 96,
                                        paddingHorizontal: 14,
                                        paddingVertical: 12,
                                        borderWidth: 1.5,
                                        borderColor: C.border,
                                        borderRadius: 12,
                                        fontSize: 16,
                                        color: C.ink,
                                        backgroundColor: C.white,
                                    }}
                                />
                            </View>
                            <View style={isPhone ? null : { flex: 1 }}>
                                <Label>Klienda kommentariýa</Label>
                                <TextInput
                                    value={clientComment}
                                    onChangeText={setClientComment}
                                    multiline
                                    textAlignVertical="top"
                                    placeholder="Klient üçin goşmaça maglumat"
                                    placeholderTextColor={C.placeholder}
                                    style={{
                                        minHeight: isPhone ? 80 : 96,
                                        paddingHorizontal: 14,
                                        paddingVertical: 12,
                                        borderWidth: 1.5,
                                        borderColor: C.border,
                                        borderRadius: 12,
                                        fontSize: 16,
                                        color: C.ink,
                                        backgroundColor: C.white,
                                    }}
                                />
                            </View>
                        </View>
                    </Card>

                    {/* ---------- Photos ---------- */}
                    <Card style={{ padding: isPhone ? 16 : 20 }}>
                        <View className="flex-row items-center justify-between mb-4">
                            <H2>Suratlar</H2>
                            <Text style={{ fontSize: 15, color: C.muted }}>
                                {photoCount} / {PHOTO_SLOTS}
                            </Text>
                        </View>
                        <View className="flex-row" style={{ gap: isPhone ? 10 : 14 }}>
                            {photos.map((photo, i) => (
                                <PhotoSlot
                                    key={i}
                                    photo={photo}
                                    onPress={() => takePhoto(i)}
                                    onRemove={() => removePhoto(i)}
                                />
                            ))}
                        </View>
                    </Card>
                </ScrollView>

                {/* ---------- Bottom buttons ---------- */}
                <View
                    className="flex-row"
                    style={{
                        paddingHorizontal: pad,
                        paddingVertical: isPhone ? 12 : 14,
                        backgroundColor: C.white,
                        borderTopWidth: 1,
                        borderTopColor: C.line,
                        gap: isPhone ? 10 : 14,
                    }}
                >
                    <TouchableOpacity
                        onPress={reset}
                        disabled={saving}
                        className="flex-row items-center justify-center"
                        style={{
                            flex: 1,
                            height: isPhone ? 52 : 58,
                            borderRadius: 16,
                            borderWidth: 2,
                            borderColor: C.redBorder,
                            backgroundColor: C.white,
                            opacity: saving ? 0.5 : 1,
                        }}
                    >
                        <Ionicons name="close" size={24} color={C.red} />
                        <Text style={{ marginLeft: 8, fontSize: isPhone ? 16 : 18, fontWeight: '700', color: C.red }}>
                            {isPhone ? 'Otmena' : 'Otmena et'}
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={save}
                        disabled={saving}
                        className="flex-row items-center justify-center"
                        style={[
                            {
                                flex: 2,
                                height: isPhone ? 52 : 58,
                                borderRadius: 16,
                                backgroundColor: saving ? '#93B6EE' : C.brand,
                            },
                            saving ? null : shadow(6, C.brand),
                        ]}
                    >
                        {saving ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <>
                                <Ionicons name="save-outline" size={22} color="#fff" />
                                <Text style={{ marginLeft: 10, fontSize: isPhone ? 16 : 18, fontWeight: '700', color: '#fff' }}>Ýatda sakla</Text>
                            </>
                        )}
                    </TouchableOpacity>
                </View>
            </SafeAreaView>
        </AutocompleteDropdownContextProvider>
    );
}
