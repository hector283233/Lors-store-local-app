import axios from 'axios';
import { BASE_URL } from '../constants';
import { getUserAuthHeaders } from './credentials';

// HTTP service "РеализацияСФото", URL template "Realization", method POST.
// BASE_URL is ".../<base>/hs" (same as for /mobileapi/...).
// CHECK: the root URL of the service in the configurator (comment in 1C says "sales").
export const REALIZATION_URL = `${BASE_URL}/sales/realization`;

// The 1C service finds these by NAME (НайтиПоНаименованию)
export const ORGANIZATION = 'LORS Electronics';
export const CURRENCY = 'TMT';

/**
 * POST a new "Реализация товаров и услуг" (saved, not posted).
 * Auth = the logged-in user -> 1C sets Менеджер = this user.
 *
 * @returns {Promise<{Успех, Ссылка, Номер, Дата, Проведен, СтрокТоваров, ПрикрепленоФайлов, Сообщения}>}
 * @throws  {{ message: string, details: string[], status?: number }}
 */
export async function postRealization(body) {
    let authHeaders;
    try {
        authHeaders = getUserAuthHeaders();
    } catch (e) {
        throw { message: 'Ulgama täzeden giriň', details: [] };
    }

    try {
        const res = await axios.post(REALIZATION_URL, body, {
            headers: {
                ...authHeaders,
                'Content-Type': 'application/json; charset=utf-8',
            },
            timeout: 60000, // photos make the body large
            maxBodyLength: Infinity,
            maxContentLength: Infinity,
        });

        const data = res.data || {};
        if (!data.Успех) {
            throw {
                message: data.Ошибка || 'Näbelli ýalňyşlyk',
                details: Array.isArray(data.Сообщения) ? data.Сообщения : [],
                status: res.status,
            };
        }
        return data;
    } catch (err) {
        if (err && err.message && Array.isArray(err.details)) throw err; // already ours

        const status = err.response?.status;
        const data = err.response?.data;

        if (status === 401) {
            throw { message: 'Ulanyjy ady ýa-da parol nädogry', details: [], status };
        }
        if (status === 403) {
            throw { message: 'Bu amal üçin hukugyňyz ýok', details: [], status };
        }
        if (!err.response) {
            throw {
                message: err.code === 'ECONNABORTED' ? 'Serwer jogap bermedi' : 'Serwere birigip bolmady',
                details: [],
            };
        }
        throw {
            // 400 / 422 / 500 from the 1C service: { Успех:false, Ошибка, Сообщения }
            message: data?.Ошибка || data?.message || err.message || 'Error',
            details: Array.isArray(data?.Сообщения) ? data.Сообщения : [],
            status,
        };
    }
}
