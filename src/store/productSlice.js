import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';
import { BASE_URL } from '../constants';
import { getUserAuthHeaders, authErrorText } from '../api/credentials';
import { logout } from './authSlice';

const PRODUCTS_URL = `${BASE_URL}/mobileapi/products`;
const PAGE_LIMIT = 30;

// API returns { name, code } -> AutocompleteDropdown expects { id, title }
const mapProduct = (item) => ({
    id: item.code,
    title: item.name,
    price: Number(item.price) || 0, // the API doesn't return price yet, so this is 0
});

// GET /mobileapi/products?search=<query>&limit=30
export const fetchProducts = createAsyncThunk(
    'products/fetchProducts',
    async (searchQuery = '', { rejectWithValue, dispatch }) => {
        try {
            // same convention as partners: spaces are sent as "~"
            const cleanQuery = String(searchQuery).trim().replace(/ /g, '~');

            const params = { limit: PAGE_LIMIT };
            if (cleanQuery) params.search = cleanQuery;

            const response = await axios.get(PRODUCTS_URL, {
                params,
                timeout: 10000,
                headers: getUserAuthHeaders(), // logged-in user
            });

            const data = Array.isArray(response.data) ? response.data : [];
            return data.map(mapProduct);
        } catch (err) {
            return rejectWithValue(authErrorText(err, dispatch, logout));
        }
    }
);

const productSlice = createSlice({
    name: 'products',
    initialState: {
        list: [],
        loading: false,
        error: null,
        currentRequestId: null,
    },
    reducers: {},
    extraReducers: (builder) => {
        builder
            .addCase(fetchProducts.pending, (state, action) => {
                state.loading = true;
                state.error = null;
                state.currentRequestId = action.meta.requestId;
            })
            .addCase(fetchProducts.fulfilled, (state, action) => {
                // ignore stale responses
                if (state.currentRequestId !== action.meta.requestId) return;
                state.loading = false;
                state.list = action.payload;
            })
            .addCase(fetchProducts.rejected, (state, action) => {
                if (state.currentRequestId !== action.meta.requestId) return;
                state.loading = false;
                state.error = action.payload || action.error?.message || 'Error';
            });
    },
});

export default productSlice.reducer;
