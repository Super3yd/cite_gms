import { useEffect, useState, type InputHTMLAttributes } from 'react';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'min' | 'max'> & {
    value: string | number | null | undefined;
    onChange: (value: string) => void; 
    max?: number; 
    allowDecimal?: boolean;
    fallback?: string; 
};

function clean(raw: string, allowDecimal: boolean, max?: number): string {
    let s = raw.replace(allowDecimal ? /[^0-9.]/g : /[^0-9]/g, '');

    if (allowDecimal) {
        const i = s.indexOf('.');
        if (i !== -1) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '');
    }

    s = s.replace(/^0+(?=\d)/, ''); 
    if (s.startsWith('.')) s = '0' + s; 

    if (max !== undefined && s !== '' && Number(s) > max) s = String(max);

    return s;
}

const asText = (v: string | number | null | undefined) => (v === null || v === undefined ? '' : String(v));
const asNumber = (s: string) => (s === '' ? 0 : Number(s));

export default function NumberInput({ value, onChange, max, allowDecimal = false, fallback, onFocus, onBlur, ...rest }: Props) {
    const [text, setText] = useState(asText(value));

    // Follow outside changes, but don't overwrite what the user is mid-typing ("12." vs 12).
    useEffect(() => {
        setText((current) => (asNumber(current) === asNumber(asText(value)) ? current : asText(value)));
    }, [value]);

    return (
        <input
            {...rest}
            type="text"
            inputMode={allowDecimal ? 'decimal' : 'numeric'}
            autoComplete="off"
            value={text}
            onChange={(e) => {
                const next = clean(e.target.value, allowDecimal, max);
                setText(next);
                onChange(next);
            }}
            onFocus={(e) => {
                const el = e.currentTarget;
                setTimeout(() => el.select(), 0); 
                onFocus?.(e);
            }}
            onBlur={(e) => {
                let next = text;
                if (next.endsWith('.')) next = next.slice(0, -1); // "5." -> "5"
                if (next === '' && fallback !== undefined) next = fallback;
                if (next !== text) {
                    setText(next);
                    onChange(next);
                }
                onBlur?.(e);
            }}
        />
    );
}