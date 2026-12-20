import axios from 'axios';
import { BASE_URL } from '../constants';
import { getUserAuthHeaders } from './credentials';
import { ORGANIZATION } from './realization';

function authHeaders() {
    try {
        return getUserAuthHeaders();
    } catch (e) {
        throw { message: 'Ulgama täzeden giriň' };
    }
}

function toError(err, service) {
    const status = err.response?.status;
    if (status === 401) return { message: 'Ulanyjy ady ýa-da parol nädogry' };
    if ((status === 404 || status === 405) && typeof err.response?.data !== 'object') {
        return { message: `Serwerde /${service} hyzmaty ýok (1C-ni täzeläň)` };
    }
    if (!err.response) return { message: 'Serwere birigip bolmady' };
    return {
        message: err.response?.data?.Ошибка || err.message || 'Error',
        shortages: err.response?.data?.shortages,
    };
}

/**
 * GET /mobileapi/warehouses
 * @returns {Promise<{ id: string, name: string }[]>}
 */
export async function fetchWarehouses() {
    const headers = authHeaders();
    try {
        const res = await axios.get(`${BASE_URL}/mobileapi/warehouses`, { headers, timeout: 15000 });
        const list = res.data?.warehouses;
        return Array.isArray(list) ? list : [];
    } catch (err) {
        throw toError(err, 'warehouses');
    }
}

/**
 * POST /mobileapi/transfer — creates «Перемещение товаров» (saved, not posted).
 * @param {{ from: string, to: string, comment?: string, items: { code: string, qty: number }[] }} body
 * @returns {Promise<{ number: string, date: string, ref: string }>}
 * @throws  {{ message: string, shortages?: { code, name, qty, free }[] }}
 */
export async function postTransfer({ from, to, comment, items }) {
    const headers = { ...authHeaders(), 'Content-Type': 'application/json; charset=utf-8' };
    try {
        const res = await axios.post(
            `${BASE_URL}/mobileapi/transfer`,
            { organization: ORGANIZATION, from, to, comment: comment || '', items },
            { headers, timeout: 30000 }
        );
        const d = res.data || {};
        if (d.Успех === false) throw { response: { status: 400, data: d } };
        return d;
    } catch (err) {
        throw toError(err, 'transfer');
    }
}
