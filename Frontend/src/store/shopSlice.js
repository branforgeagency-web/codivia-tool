/* CODIVIA platform — chart store catalog (GET /shop/catalog): store settings (currency, limits,
   wording, whether payments work), difficulty labels and departments with prices. Loaded once. */
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { get } from '../services/apiHelper.js';
import { SHOP_CATALOG } from '../services/endpoints.js';

export const fetchCatalog = createAsyncThunk('shop/fetchCatalog', () => get(SHOP_CATALOG), {
  condition: (force, { getState }) => force === true || !['loading', 'ready'].includes(getState().shop.status),
});

const shopSlice = createSlice({
  name: 'shop',
  initialState: { catalog: null, status: 'idle', error: '' },
  reducers: {},
  extraReducers: (b) => {
    b.addCase(fetchCatalog.pending, (s) => {
      s.status = 'loading';
      s.error = '';
    })
      .addCase(fetchCatalog.fulfilled, (s, a) => {
        s.status = 'ready';
        s.catalog = a.payload;
      })
      .addCase(fetchCatalog.rejected, (s, a) => {
        s.status = 'error';
        s.error = a.error.message || 'Could not load the store.';
      });
  },
});

export const selectCatalog = (state) => state.shop.catalog;
export const selectShopSettings = (state) => (state.shop.catalog ? state.shop.catalog.settings : null);
export const selectShopStatus = (state) => state.shop;
export default shopSlice.reducer;
