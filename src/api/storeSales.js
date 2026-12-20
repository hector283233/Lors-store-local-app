import axios from 'axios';
import { BASE_URL } from '../constants';
import { getUserAuthHeaders } from './credentials';
import { isoDay } from './daily';

/**
 * GET /mobileapi/storesales?date=YYYY-MM-DD[&warehouse=uuid] — «Ammar satuwlary», administrator only.
 * Without warehouseId 1C uses Merkez Ammar.
 * @returns {Promise<{ date, warehouse, warehouseId, documents, customers,
 *   totals: {currency, sum}[], groups: { customer, totals: {currency, sum}[], items: [] }[] }>}
 * @throws  {{ message: string }}
 */
export function fetchStoreSales(date, warehouseId) {
    return fetchGrouped('storesales', date, warehouseId);
}

// shared by /storesales and /purchases (same answer shape)
export async function fetchGrouped(service, date, warehouseId) {
    let headers;
    try {
        headers = getUserAuthHeaders();
    } catch (e) {
        throw { message: 'Ulgama täzeden giriň' };
    }
    const params = { date: isoDay(date) };
    if (warehouseId) params.warehouse = warehouseId;
    try {
        const res = await axios.get(`${BASE_URL}/mobileapi/${service}`, { params, headers, timeout: 30000 });
        const d = res.data || {};
        return {
            ...d,
            totals: Array.isArray(d.totals) ? d.totals : [],
            groups: Array.isArray(d.groups) ? d.groups : [],
        };
    } catch (err) {
        const status = err.response?.status;
        if (status === 401) throw { message: 'Ulanyjy ady ýa-da parol nädogry' };
        if (status === 403) throw { message: 'Diňe administrator üçin' };
        if ((status === 404 || status === 405) && typeof err.response?.data !== 'object') {
            throw { message: `Serwerde /${service} hyzmaty ýok (${status})` };
        }
        if (!err.response) throw { message: 'Serwere birigip bolmady' };
        throw { message: err.response?.data?.Ошибка || err.message || 'Error' };
    }
}
