import axios from 'axios';
import { BASE_URL } from '../constants';
import { getUserAuthHeaders } from './credentials';

// Warehouse that the "Ammar" checkbox ships from (1C Склады, by name)
export const MAIN_WAREHOUSE = 'Merkez Ammar';

/**
 * GET /mobileapi/stock?code=...&warehouse=...
 * @returns {Promise<{ code, name, warehouses: { warehouse, inStock, reserved, free }[] }>}
 * @throws  {{ message: string }}
 */
export async function fetchStock(code, warehouse) {
    let headers;
    try {
        headers = getUserAuthHeaders();
    } catch (e) {
        throw { message: 'Ulgama täzeden giriň' };
    }
    const params = { code };
    if (warehouse) params.warehouse = String(warehouse).replace(/ /g, '~');
    try {
        const res = await axios.get(`${BASE_URL}/mobileapi/stock`, { params, headers, timeout: 15000 });
        const data = res.data || {};
        return { ...data, warehouses: Array.isArray(data.warehouses) ? data.warehouses : [] };
    } catch (err) {
        const status = err.response?.status;
        if (status === 401) throw { message: 'Ulanyjy ady ýa-da parol nädogry' };
        if (status === 404 && typeof err.response?.data !== 'object') {
            throw { message: 'Serwerde /stock hyzmaty ýok (1C-ni täzeläň)' };
        }
        if (!err.response) throw { message: 'Serwere birigip bolmady' };
        throw { message: err.response?.data?.Ошибка || err.message || 'Error' };
    }
}

// 5 -> "5", 2.5 -> "2,5"
export const fmtQty = (n) => {
    const v = Math.round((Number(n) || 0) * 1000) / 1000;
    return String(v).replace('.', ',');
};

/**
 * GET /mobileapi/stocklist?search=...&limit=160
 * Free stock of ALL products matching the text, in the report's warehouses
 * (Merkez Ammar + store warehouses). Only products with free stock > 0 somewhere.
 * @returns {Promise<{ search, warehouses: string[], missing: string[], count, truncated,
 *   items: { code, name, free: number[] }[] }>}
 * @throws  {{ message: string }}
 */
export async function fetchStockList(search, limit = 160) {
    let headers;
    try {
        headers = getUserAuthHeaders();
    } catch (e) {
        throw { message: 'Ulgama täzeden giriň' };
    }
    const params = { limit };
    const q = String(search || '').trim().replace(/ /g, '~');
    if (q) params.search = q;
    try {
        const res = await axios.get(`${BASE_URL}/mobileapi/stocklist`, { params, headers, timeout: 30000 });
        const d = res.data || {};
        return {
            ...d,
            warehouses: Array.isArray(d.warehouses) ? d.warehouses : [],
            missing: Array.isArray(d.missing) ? d.missing : [],
            items: Array.isArray(d.items) ? d.items : [],
        };
    } catch (err) {
        const status = err.response?.status;
        if (status === 401) throw { message: 'Ulanyjy ady ýa-da parol nädogry' };
        if ((status === 404 || status === 405) && typeof err.response?.data !== 'object') {
            throw { message: `Serwerde /stocklist hyzmaty ýok (${status})` };
        }
        if (!err.response) throw { message: 'Serwere birigip bolmady' };
        throw { message: err.response?.data?.Ошибка || err.message || 'Error' };
    }
}
