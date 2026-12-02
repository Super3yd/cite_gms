import type { CSSProperties } from 'react';

// Default (automatic) colours. Unchanged: used whenever an instructor does not pick a colour.
// Same palette, same order and same hash as the schedule grid on the dashboard.
const AUTO_COLOR_CLASSES = [
    'bg-blue-600',
    'bg-teal-600',
    'bg-amber-600',
    'bg-violet-600',
    'bg-emerald-600',
    'bg-cyan-600',
    'bg-orange-600',
    'bg-indigo-600',
    'bg-sky-600',
    'bg-rose-600',
    'bg-fuchsia-600',
    'bg-lime-700',
    'bg-pink-600',
    'bg-purple-600',
    'bg-green-700',
    'bg-slate-600',
];

export const autoColorClass = (subjectCode: string) => {
    const key = subjectCode.replace(/L$/i, '').toUpperCase();
    let hash = 0;

    for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;

    return AUTO_COLOR_CLASSES[hash % AUTO_COLOR_CLASSES.length];
};

// Preset swatches for the picker: 3 rows of 8.
export const COLOR_PALETTE = [
    '#AC725E', '#D06B64', '#F83A22', '#FA573C', '#FF7537', '#FFAD46', '#FAD165', '#FBE983',
    '#B3DC6C', '#7BD148', '#16A765', '#42D692', '#92E1C0', '#9FE1E7', '#9FC6E7', '#4986E7',
    '#9A9CFF', '#B99AFF', '#A47AE2', '#CD74E6', '#F691B2', '#CCA6AC', '#CABDBF', '#434343',
];

export const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export const isHex = (value: string | null | undefined): value is string => !!value && HEX_RE.test(value);

export const normalizeHex = (value: string): string | null => {
    const v = value.trim().replace(/^#?/, '#').toUpperCase();

    return HEX_RE.test(v) ? v : null;
};

// True when white text would be hard to read on this colour.
export const isLight = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;

    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62;
};

export interface CardColor {
    className: string;
    style?: CSSProperties;
    /** text classes for title / subtitle / meta so they stay readable */
    title: string;
    sub: string;
    meta: string;
}

/** Colour for a class card or schedule block: custom hex if set, otherwise the automatic colour. */
export const cardColor = (subjectCode: string, color?: string | null): CardColor => {
    if (isHex(color)) {
        const light = isLight(color);

        return {
            className: '',
            style: { backgroundColor: color },
            title: light ? 'text-slate-900' : 'text-white',
            sub: light ? 'text-slate-800' : 'text-white/90',
            meta: light ? 'text-slate-700' : 'text-white/80',
        };
    }

    return { className: autoColorClass(subjectCode), title: 'text-white', sub: 'text-white/90', meta: 'text-white/80' };
};