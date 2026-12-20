// «Satyn alyşlar» — administrator only: one day, one warehouse, purchases grouped by supplier.
import React from 'react';
import { fetchPurchases } from '../../api/purchases';
import GroupedDayReport from './GroupedDayReport';

export default function PurchasesReport({ onBack }) {
    return (
        <GroupedDayReport
            onBack={onBack}
            title="Satyn alyşlar"
            headTitle="SATYN ALYŞLAR"
            fetchData={fetchPurchases}
            countKey="suppliers"
            countLabel="üpjünçi"
            partyLabel="ÜPJÜNÇI / HARYT"
            partyIcon="bus-outline"
            emptyText="Bu gün bu ammara satyn alyş ýok"
        />
    );
}
