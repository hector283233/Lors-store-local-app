import axios from 'axios';
import { BASE_URL } from '../constants';
import { getUserAuthHeaders } from './credentials';

// Date -> "2026-12-03" (local day)
export const isoDay = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function authHeaders() {
    try {
        return getUserAuthHeaders();
    } catch (e) {
        throw { message: 'Ulgama täzeden giriň' };
    }
}

/**
 * GET /mobileapi/daily?date=YYYY-MM-DD — Реализации for that day
 * (posted and only saved, without deletion-marked).
 * Seller: only own documents. Администратор: all sellers (all = true, every row has seller).
 * @returns {Promise<{ date, user, all, sellers, totals: {[cur]: number}, documents, rows: [] }>}
 * @throws  {{ message: string }}
 */
export async function fetchDaily(date) {
    const headers = authHeaders();
    const params = { date: isoDay(date) };
    try {
        const res = await axios.get(`${BASE_URL}/mobileapi/daily`, { params, headers, timeout: 20000 });
        const d = res.data || {};
        return { ...d, totals: d.totals || {}, rows: Array.isArray(d.rows) ? d.rows : [] };
    } catch (err) {
        const status = err.response?.status;
        if (status === 401) throw { message: 'Ulanyjy ady ýa-da parol nädogry' };
        if ((status === 404 || status === 405) && typeof err.response?.data !== 'object') {
            throw { message: 'Serwerde /daily hyzmaty ýok (1C-ni täzeläň)' };
        }
        if (!err.response) throw { message: 'Serwere birigip bolmady' };
        throw { message: err.response?.data?.Ошибка || err.message || 'Error' };
    }
}
