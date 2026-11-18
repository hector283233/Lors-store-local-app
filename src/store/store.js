import { configureStore } from '@reduxjs/toolkit';
import partnerReducer from './partnerSlice';
import partnerInfoReducer from './partnerInfoSlice';
import productReducer from './productSlice';
import authReducer from './authSlice';

const store = configureStore({
    reducer: {
        partners: partnerReducer,
        partnerInfo: partnerInfoReducer,
        products: productReducer,
        auth: authReducer,
    },
});

export default store;