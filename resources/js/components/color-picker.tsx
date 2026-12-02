import { COLOR_PALETTE, isHex, normalizeHex } from '@/lib/class-color';
import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';

interface Props {
    /** null = automatic colour */
    value: string | null;
    onChange: (value: string | null) => void;
    label?: string;
}

export default function ColorPicker({ value, onChange, label = 'Card color' }: Props) {
    const [hex, setHex] = useState(value ?? '');

    useEffect(() => {
        setHex(value ?? '');
    }, [value]);

    const commit = (raw: string) => {
        setHex(raw);
        const next = normalizeHex(raw);

        if (next) onChange(next);
    };

    const custom = isHex(value) && !COLOR_PALETTE.includes(value.toUpperCase());

    return (
        <div>
            <p className="mb-2 text-sm font-medium text-slate-700">{label}</p>

            <div className="grid grid-cols-8 gap-2 sm:max-w-sm">
                {COLOR_PALETTE.map((c) => {
                    const selected = value?.toUpperCase() === c;

                    return (
                        <button
                            key={c}
                            type="button"
                            onClick={() => onChange(c)}
                            aria-label={`Use color ${c}`}
                            aria-pressed={selected}
                            title={c}
                            style={{ backgroundColor: c }}
                            className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/70 transition hover:scale-110 focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:outline-none"
                        >
                            {selected && <Check className="h-4 w-4 text-white mix-blend-difference" />}
                        </button>
                    );
                })}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                    type="color"
                    value={isHex(value) ? value : '#4986E7'}
                    onChange={(e) => commit(e.target.value)}
                    aria-label="Pick a custom color"
                    className="h-9 w-12 cursor-pointer rounded-md border border-slate-300 bg-white p-1"
                />
                <input
                    type="text"
                    value={hex}
                    onChange={(e) => commit(e.target.value)}
                    placeholder="#4986E7"
                    maxLength={7}
                    spellCheck={false}
                    aria-label="Hex color"
                    className={`w-28 rounded-lg border bg-white px-3 py-2 text-sm uppercase focus:ring-2 focus:outline-none ${
                        hex && !normalizeHex(hex)
                            ? 'border-red-400 focus:ring-red-500/20'
                            : 'border-slate-300 focus:border-blue-500 focus:ring-blue-500/20'
                    }`}
                />
                {custom && <span className="text-xs text-slate-500">Custom color</span>}

                <button
                    type="button"
                    onClick={() => {
                        setHex('');
                        onChange(null);
                    }}
                    disabled={value === null}
                    className="ml-auto rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:cursor-default disabled:opacity-50"
                >
                    Use default
                </button>
            </div>

            <p className="mt-2 text-xs text-slate-500">
                {value === null ? 'Default: a color is picked automatically from the subject.' : 'Choose "Use default" to go back to the automatic color.'}
            </p>
        </div>
    );
}