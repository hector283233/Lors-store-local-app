// name=Home.js[cite: 1]
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Text, View, SafeAreaView, ActivityIndicator } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { fetchPartners } from '../store/partnerSlice'; // Update path as needed
import { fetchPartnerInfo } from '../store/partnerInfoSlice';

import {
    AutocompleteDropdown,
    AutocompleteDropdownContextProvider
} from 'react-native-autocomplete-dropdown';
import Ionicons from '@react-native-vector-icons/ionicons';

export default function HomeScreen() {
    const dispatch = useDispatch<any>();
    const { list: partnersList, loading } = useSelector((state) => state.partners);

    const [selectedItem, setSelectedItem] = useState(null);
    const dropdownController = useRef(null);

    useEffect(() => {
        if (!selectedItem) return;

        fetchPartnerInfo(selectedItem)
    }, [selectedItem])

    // Fetch suggestions dynamically when user types
    const getSuggestions = useCallback(async (query: string) => {
        if (typeof query !== 'string' || query.length < 1) {
            return;
        }
        dispatch(fetchPartners(query as any) as any);
    }, [dispatch]);

    const { partnerName, data, balancesByCurrency, error } = useSelector((state: any) => state.partnerInfo);

    return (
        <>
            <AutocompleteDropdownContextProvider>
                <SafeAreaView className="flex-1 bg-slate-100 items-center p-4 md:p-8">
                    <View className="w-full max-w-xl bg-white p-4 md:p-6 rounded-2xl shadow-xl border border-slate-200 z-10">
                        <Text className="text-xl md:text-2xl font-bold text-slate-800 mb-4">
                            Müşderi Saýla:
                        </Text>

                        <AutocompleteDropdown
                            ref={dropdownController}
                            clearOnFocus={false}
                            closeOnBlur={true}
                            closeOnSubmit={true}
                            dataSet={partnersList}
                            onChangeText={getSuggestions}
                            onSelectItem={(item) => item && setSelectedItem(item.id as any)}
                            debounce={400}
                            suggestionsListMaxHeight={250}
                            loading={loading}
                            textInputProps={{
                                placeholder: 'Type to search partner...',
                                placeholderTextColor: '#94a3b8',
                                style: {
                                    backgroundColor: '#f8fafc',
                                    borderRadius: 10,
                                    paddingHorizontal: 16,
                                    fontSize: 16,
                                    color: '#0f172a',
                                    height: 50,
                                },
                            }}
                            inputContainerStyle={{
                                backgroundColor: '#f8fafc',
                                borderRadius: 10,
                                borderWidth: 1,
                                borderColor: '#cbd5e1',
                                paddingVertical: 4,
                            }}
                            suggestionsListContainerStyle={{
                                backgroundColor: '#ffffff',
                                borderRadius: 10,
                                elevation: 6,
                                shadowColor: '#000',
                                shadowOffset: { width: 0, height: 4 },
                                shadowOpacity: 0.15,
                                shadowRadius: 6,
                            }}
                            renderItem={(item, text) => (
                                <Text className="p-4 text-slate-700 text-base">{item.title}</Text>
                            )}
                        />


                    </View>

                    {error && (
                        <View className="w-full max-w-xl bg-red-100 p-4 md:p-6 rounded-2xl shadow-xl border border-red-200 mt-4">
                            <Text className="text-lg font-bold text-red-800 mb-2">Error:</Text>
                            <Text className="text-base text-red-700">{error}</Text>
                        </View>
                    )}


                    {selectedItem && (
                        <View className="w-full mt-8 h-28 flex-row items-center overflow-hidden rounded-3xl bg-[#1E6FE8] mx-24 px-6">
                            <Ionicons name="people" size={52} color="#fff" />
                            <View className="ml-5">
                                <Text className="text-lg font-medium text-white">Jemi Bergi: </Text>
                                <Text className="text-3xl font-bold text-white">
                                    {/* 1256.00 <Text className="text-xl">TMT</Text> */}
                                    <Text className="text-xl">{partnerName || 'Debt Information'}</Text>
                                </Text>
                            </View>
                            <View className="absolute -right-2 bottom-0 opacity-40 mr-8">
                                <Ionicons name="trending-up" size={84} color="#fff" />
                            </View>
                        </View>
                    )}
                </SafeAreaView>
            </AutocompleteDropdownContextProvider>
        </>
    );
}