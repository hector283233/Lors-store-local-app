import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';
import { createAsyncStorage } from '@react-native-async-storage/async-storage';
import { BASE_URL } from '../constants';

import { setCredentials, clearCredentials, basicAuthHeader } from '../api/credentials';

const storage = createAsyncStorage('auth');
const SESSION_KEY = 'session';

// Local calendar day, e.g. "2026-11-15". The session is valid only for this day.
export const todayKey = () => {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
};

// GET /mobileapi/login  ->  { user, seller, cashCustomer, warehouse }
export const login = createAsyncThunk(
    'auth/login',
    async ({ username, password }, { rejectWithValue }) => {
        try {
            const response = await axios.get(`${BASE_URL}/mobileapi/login`, {
                timeout: 10000,
                headers: { Authorization: basicAuthHeader(username.trim(), password) },
            });
            const profile = response.data;
            const loginDate = todayKey();

            // NOTE: the password is stored so other API calls keep working after an app restart
            // on the same day. AsyncStorage is NOT encrypted - move this to react-native-keychain
            // before production.
            await storage.setItem(
                SESSION_KEY,
                JSON.stringify({ profile, username: username.trim(), password, loginDate })
            );
            setCredentials(username.trim(), password);
            return { profile, loginDate };
        } catch (err) {
            if (err.response?.status === 401) return rejectWithValue('Ulanyjy ady ýa-da parol nädogry');
            if (!err.response) return rejectWithValue('Serwere birigip bolmady');
            return rejectWithValue(err.response?.data?.message || err.message || 'Error');
        }
    }
);

// Run once at app start. Valid only if the saved session is from TODAY.
export const restoreSession = createAsyncThunk('auth/restoreSession', async () => {
    try {
        const raw = await storage.getItem(SESSION_KEY);
        if (!raw) return null;
        const s = JSON.parse(raw);
        if (s.loginDate !== todayKey()) {
            await storage.removeItem(SESSION_KEY); // new day -> ask to log in again
            clearCredentials();
            return null;
        }
        setCredentials(s.username, s.password);
        return { profile: s.profile, loginDate: s.loginDate };
    } catch (e) {
        return null;
    }
});



export const logout = createAsyncThunk('auth/logout', async () => {
    clearCredentials();
    try {
        await storage.removeItem(SESSION_KEY);
    } catch (e) {
        // ignore
    }
});


// Call when the app comes to the foreground and at midnight:
// logs out if the day has changed while the app was open.
export const checkDay = createAsyncThunk('auth/checkDay', async (_, { getState, dispatch }) => {
    const { profile, loginDate } = getState().auth;
    if (profile && loginDate !== todayKey()) {
        await dispatch(logout());
    }
});

const authSlice = createSlice({
    name: 'auth',
    initialState: {
        profile: null, // { user, seller, cashCustomer, warehouse }
        loginDate: null,
        loading: false,
        restored: false, // true after restoreSession finished (avoids login-screen flicker)
        error: null,
    },
    reducers: {
        clearError: (state) => {
            state.error = null;
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(login.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(login.fulfilled, (state, action) => {
                state.loading = false;
                state.profile = action.payload.profile;
                state.loginDate = action.payload.loginDate;
            })
            .addCase(login.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload || action.error?.message || 'Error';
            })
            .addCase(restoreSession.fulfilled, (state, action) => {
                state.restored = true;
                state.profile = action.payload?.profile ?? null;
                state.loginDate = action.payload?.loginDate ?? null;
            })
            .addCase(restoreSession.rejected, (state) => {
                state.restored = true;
            })
            .addCase(logout.fulfilled, (state) => {
                state.profile = null;
                state.loginDate = null;
                state.error = null;
            });
    },
});

export const { clearError } = authSlice.actions;
export default authSlice.reducer;
