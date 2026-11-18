import { useWindowDimensions } from 'react-native';

// One breakpoint for the whole app: below 600 dp = phone layout, otherwise tablet.
export const PHONE_MAX_WIDTH = 600;
// Below this width the tablet product table can't fit name + all columns on one line.
export const TWO_LINE_MAX_WIDTH = 860;

export function useLayout() {
    const { width } = useWindowDimensions();
    const isPhone = width < PHONE_MAX_WIDTH;
    return {
        isPhone,
        width,
        // small tablets (e.g. Samsung Tab A9 in portrait): product row splits into 2 lines
        twoLineRows: !isPhone && width < TWO_LINE_MAX_WIDTH,
        pad: isPhone ? 16 : 28, // horizontal screen padding
        gap: isPhone ? 14 : 18, // space between cards
        radius: isPhone ? 18 : 22, // card radius
    };
}