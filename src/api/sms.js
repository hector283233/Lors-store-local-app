import axios from 'axios';
import { BASE_URL } from '../constants';
import { getUserAuthHeaders } from './credentials';

// HTTP service MobileAPI, URL template /sms, method POST
export const SMS_URL = `${BASE_URL}/mobileapi/sms`;

// Text of the debt reminder (1C register limit: 150 characters)
// balances: { TMT: { TotalDebt }, USD: {...} }, fmt: number -> "9 530,00"
export function buildDebtSmsText(balances, fmt) {
    const lines = Object.keys(balances || {}).map((cur) => {
        const d = Number(balances[cur]?.TotalDebt) || 0;
        return `Bergiňiz: ${d < 0 ? '-' : ''}${fmt(d)} ${cur}`;
    });
    return ['"Lors" elektronika dükany.', ...lines].join('\n');
}

/**
 * Adds an SMS to 1C register СписокСМСНаОтправку for the client.
 * 1C takes the phone (Мобильный) from the client card itself.
 * @returns {Promise<{ Успех: true, Мобильный: string }>}
 * @throws  {{ message: string }}
 */
export async function queueDebtSms(refKey, text) {
    let headers;
    try {
        headers = getUserAuthHeaders();
    } catch (e) {
        throw { message: 'Ulgama täzeden giriň' };
    }
    try {
        const res = await axios.post(
            SMS_URL,
            { RefKey: refKey, Текст: text },
            { headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' }, timeout: 15000 }
        );
        if (!res.data?.Успех) throw { message: res.data?.Ошибка || 'Näbelli ýalňyşlyk' };
        return res.data;
    } catch (err) {
        if (err && err.message && !err.isAxiosError && !err.response) throw err; // ours
        const status = err.response?.status;
        if (status === 401) throw { message: 'Ulanyjy ady ýa-da parol nädogry' };
        if (!err.response) throw { message: 'Serwere birigip bolmady' };
        throw { message: err.response?.data?.Ошибка || err.message || 'Error' };
    }
}
