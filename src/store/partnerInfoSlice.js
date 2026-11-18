import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';
import { BASE_URL } from '../constants';
import { getUserAuthHeaders, authErrorText } from '../api/credentials';
import { logout } from './authSlice';

export const fetchPartnerInfo = createAsyncThunk(
    'partnerInfo/fetchPartnerInfo',
    async (refKey, { rejectWithValue, signal, dispatch }) => {
        try {
            const response = await axios.get(`${BASE_URL}/mobileapi/partnerinfo`,
                {
                    params: { RefKey: refKey },
                    headers: getUserAuthHeaders(), // logged-in user
                    signal,
                })
            return response.data;
        }
        catch (error) {
            return rejectWithValue(authErrorText(error, dispatch, logout));
        }
    }
)
const initialState = {
    partnerName: '',
    data: [],
    balancesByCurrency: {},
    loading: false,
    error: null
}

const partnerInfoSlice = createSlice({
    name: 'partnerInfo',
    initialState,
    reducers: {
        clearPartnerInfo: () => initialState,
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchPartnerInfo.pending, (state) => {
                state.loading = true;
                state.error = null;
                state.partnerName = '';
                state.data = [];
                state.balancesByCurrency = {};
            })
            .addCase(fetchPartnerInfo.fulfilled, (state, action) => {
                state.loading = false;
                state.partnerName = action.payload?.Партнер || ''; // 1C returns an empty body when there is no data
                state.data = action.payload?.Данные || [];

                // Объект для агрегации данных по валютам
                const totals = {};

                // Проходим по всем элементам массива "Данные" и суммируем
                state.data.forEach((item) => {
                    const currency = item.Валюта || 'UNKNOWN';
                    if (!totals[currency]) {
                        totals[currency] = {
                            SummaDT: 0,
                            SummaKT: 0,
                            TotalDebt: 0,
                        }
                    }

                    totals[currency].SummaDT += Number(item.ОборотДт) || 0;
                    totals[currency].SummaKT += Number(item.ОборотКт) || 0;
                });

                // Вычисляем ИтогЗадолженности = СуммаДт - СуммаКт для каждой валюты
                // Object.keys(totals).forEach((currency) => {
                //     const curr = totals[currency];
                //     curr.TotalDebt = curr.SummaDT - curr.SummaKT;
                // });

                 Object.values(totals).forEach((c) => {
                    c.TotalDebt = c.SummaDT - c.SummaKT;
                });

                state.balancesByCurrency = totals;
            })
            .addCase(fetchPartnerInfo.rejected, (state, action) => {
                if (action.meta.aborted) return; // cancelled because another client was picked
                state.loading = false;
                state.error = action.payload || action.error?.message || 'Error';
            });
    }
})

export const { clearPartnerInfo } = partnerInfoSlice.actions;
export default partnerInfoSlice.reducer;