// LORS tablet design tokens (same as tailwind.config.js + a few greys)
export const C = {
    navy: '#0F2A6B',
    brand: '#1565D8',
    mist: '#EEF3FF',
    mistBorder: '#DCE8FB',
    ink: '#1E293B',
    text2: '#334155',
    label: '#475569',
    muted: '#64748B',
    placeholder: '#94A3B8',
    border: '#CBD5E1',
    line: '#E2E8F0',
    lineSoft: '#EEF2F7',
    bg: '#F4F7FC',
    head: '#F1F5F9',
    zebra: '#F8FAFC',
    white: '#FFFFFF',
    green: '#15803D',
    greenBg: '#ECFDF3',
    red: '#B91C1C',
    redBg: '#FEF2F2',
    redBorder: '#FCA5A5',
    orange: '#B45309',
    orangeBg: '#FFF7ED',
};

// soft card shadow (Android elevation + iOS shadow)
export const shadow = (level = 2, color = '#0F2A6B') => ({
    elevation: level,
    shadowColor: color,
    shadowOpacity: 0.12,
    shadowRadius: level * 3,
    shadowOffset: { width: 0, height: level },
});
