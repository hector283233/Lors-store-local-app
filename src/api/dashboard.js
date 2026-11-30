import axios from 'axios';
import { BASE_URL } from '../constants';
import { getUserAuthHeaders } from './credentials';

/**
 * GET /mobileapi/dashboard?from=YYYY-MM-DD&to=YYYY-MM-DD  (administrator only)
 * @throws {{ message: string }}
 */
export async function fetchDashboard(from, to) {
    let headers;
    try {
        headers = getUserAuthHeaders();
    } catch (e) {
        throw { message: 'Ulgama täzeden giriň' };
    }
    try {
        const res = await axios.get(`${BASE_URL}/mobileapi/dashboard`, {
            params: { from, to },
            headers,
            timeout: 60000, // a year of data can take a while
        });
        return res.data || {};
    } catch (err) {
        const status = err.response?.status;
        if (status === 401) throw { message: 'Ulanyjy ady ýa-da parol nädogry' };
        if (status === 403) throw { message: 'Bu sahypa diňe administrator üçin' };
        if (!err.response) throw { message: 'Serwere birigip bolmady' };
        throw { message: err.response?.data?.Ошибка || err.message || 'Error' };
    }
}

// ---------- period helpers ----------
const pad = (n) => String(n).padStart(2, '0');
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toDMY = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');

// 'day' | 'week' | 'month' | 'year' -> { from, to } ending today
export function periodRange(kind, now = new Date()) {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let from = today;
    if (kind === 'week') from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
    if (kind === 'month') from = new Date(today.getFullYear(), today.getMonth(), 1);
    if (kind === 'year') from = new Date(today.getFullYear(), 0, 1);
    return { from: toISO(from), to: toISO(today) };
}

const WEEKDAYS = ['Ýekşenbe', 'Duşenbe', 'Sişenbe', 'Çarşenbe', 'Penşenbe', 'Anna', 'Şenbe'];
export const todayTitle = (now = new Date()) =>
    `${WEEKDAYS[now.getDay()]}, ${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()}`;

// ---------- numbers / currencies ----------
// 4700 -> "4 700", 4700.5 -> "4 700,50"
export const fmtMoney = (n, forceDecimals = false) => {
    const v = Math.round((Number(n) || 0) * 100) / 100;
    const [int, dec] = Math.abs(v).toFixed(2).split('.');
    const s = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (dec === '00' && !forceDecimals ? '' : `,${dec}`);
    return v < 0 ? `-${s}` : s;
};

// TMT first, then M, then anything else alphabetically
export const sortCurrencies = (list) =>
    [...new Set(list)].sort((a, b) => {
        const rank = (c) => (c === 'TMT' ? 0 : c === 'M' ? 1 : 2);
        return rank(a) - rank(b) || String(a).localeCompare(String(b));
    });

// % change, or null when there is nothing to compare with
export const pctChange = (cur, prev) => {
    const c = Number(cur) || 0;
    const p = Number(prev) || 0;
    if (!p) return null;
    return ((c - p) / Math.abs(p)) * 100;
};
