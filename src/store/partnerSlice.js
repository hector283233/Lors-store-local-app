import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

import { BASE_URL } from '../constants';
import { getUserAuthHeaders, authErrorText } from '../api/credentials';
import { logout } from './authSlice';

export const fetchPartners = createAsyncThunk(
    'partners/fetchPartners',
    async (searchQuery = '', { rejectWithValue, dispatch }) => {
        try {
            const cleanQuery = String(searchQuery).replace(/ /g, '~');
            const response = await axios.get(`${BASE_URL}/mobileapi/partners`, {
                params: { search: cleanQuery },
                headers: getUserAuthHeaders(), // logged-in user
                timeout: 10000,
            });
            const data = Array.isArray(response.data) ? response.data : [];
            return data.map((item) => ({
                id: item.code,
                title: item.name,
            }));
        } catch (error) {
            return rejectWithValue(authErrorText(error, dispatch, logout));
        }
    }
);

const partnerSlice = createSlice({
    name: 'partners',
    initialState: {
        list: [],
        loading: false,
        error: null,
    },
    reducers: {},
    extraReducers: (builder) => {
        builder
            .addCase(fetchPartners.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchPartners.fulfilled, (state, action) => {
                state.loading = false;
                state.list = action.payload;
            })
            .addCase(fetchPartners.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            });
    },
});

export default partnerSlice.reducer;
