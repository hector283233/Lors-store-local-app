import { fetchGrouped } from './storeSales';

/**
 * GET /mobileapi/purchases?date=YYYY-MM-DD[&warehouse=uuid] — «Satyn alyşlar», administrator only.
 * Without warehouseId 1C uses Merkez Ammar. Same answer shape as /storesales, with "suppliers".
 */
export function fetchPurchases(date, warehouseId) {
    return fetchGrouped('purchases', date, warehouseId);
}
