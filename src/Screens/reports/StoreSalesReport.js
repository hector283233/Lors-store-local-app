// «Ammar satuwlary» — administrator only: one day, one warehouse, sales grouped by customer.
import React from 'react';
import { fetchStoreSales } from '../../api/storeSales';
import GroupedDayReport from './GroupedDayReport';

export default function StoreSalesReport({ onBack }) {
    return (
        <GroupedDayReport
            onBack={onBack}
            title="Ammar satuwlary"
            headTitle="AMMAR SATUWLARY"
            fetchData={fetchStoreSales}
            countKey="customers"
            countLabel="müşderi"
            partyLabel="MÜŞDERI / HARYT"
            partyIcon="person-outline"
            emptyText="Bu gün bu ammardan satuw ýok"
        />
    );
}
