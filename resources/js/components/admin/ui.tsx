import { router, usePage } from '@inertiajs/react';
import { X } from 'lucide-react';
import { ReactNode, useEffect, useRef, useState } from 'react';

declare const route: (name: string, params?: unknown, absolute?: boolean) => string;

export const inputCls =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-[#2f7fe8] focus:ring-2 focus:ring-[#2f7fe8]/20';

export const primaryBtn =
    'inline-flex items-center justify-center gap-2 rounded-lg bg-[#2f7fe8] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#1f6fd8] disabled:cursor-not-allowed disabled:opacity-60';

export const ghostBtn =
    'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50';

/** Digits only, and a leading zero never sticks (typing over 0 gives 5, not 05). */
export const digitsOnly = (v: string) => v.replace(/\D/g, '').replace(/^0+(?=\d)/, '');

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
    return (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
                <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
                {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
            </div>
            {action}
        </div>
    );
}

export function Flash() {
    const { flash } = usePage<{ flash?: { success?: string; error?: string } }>().props;
    const message = flash?.error ?? flash?.success ?? '';
    const isError = !!flash?.error;
    const [visible, setVisible] = useState(!!message);

    useEffect(() => {
        setVisible(!!message);
        if (!message) return;
        const t = setTimeout(() => setVisible(false), 5000);
        return () => clearTimeout(t);
    }, [message]);

    if (!visible || !message) return null;

    return (
        <div
            role="status"
            className={`mb-4 flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
                isError ? 'border-red-200 bg-red-50 text-red-700' : 'border-teal-200 bg-teal-50 text-teal-800'
            }`}
        >
            <span>{message}</span>
            <button onClick={() => setVisible(false)} aria-label="Dismiss" className="opacity-60 hover:opacity-100">
                <X className="h-4 w-4" />
            </button>
        </div>
    );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4" onMouseDown={onClose}>
            <div
                className={`max-h-[90vh] w-full overflow-y-auto rounded-xl bg-white shadow-xl ${wide ? 'max-w-xl' : 'max-w-md'}`}
                onMouseDown={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                    <h2 className="text-base font-semibold text-slate-900">{title}</h2>
                    <button onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-700">
                        <X className="h-5 w-5" />
                    </button>
                </div>
                <div className="p-5">{children}</div>
            </div>
        </div>
    );
}

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
    return (
        <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
            {children}
            {hint && !error && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
            {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
        </label>
    );
}

export function Badge({ tone, children }: { tone: 'blue' | 'amber' | 'emerald' | 'slate' | 'sky' | 'violet'; children: ReactNode }) {
    const tones = {
        blue: 'bg-blue-50 text-blue-700 ring-blue-200',
        amber: 'bg-amber-50 text-amber-800 ring-amber-200',
        emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
        slate: 'bg-slate-100 text-slate-600 ring-slate-200',
        sky: 'bg-sky-50 text-sky-700 ring-sky-200',
        violet: 'bg-violet-50 text-violet-700 ring-violet-200',
    };
    return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tones[tone]}`}>{children}</span>;
}

/** Program colour is reserved for program only: BSIT blue, BLIS amber. */
export function ProgramBadge({ program }: { program: string | null }) {
    if (!program) return <span className="text-slate-400">-</span>;
    return <Badge tone={program === 'BSIT' ? 'blue' : 'amber'}>{program}</Badge>;
}

/** Plain-text status (no badge or dot). */
export function ActiveBadge({ active }: { active: boolean }) {
    return <span className={active ? 'text-slate-700' : 'text-slate-400'}>{active ? 'Active' : 'Inactive'}</span>;
}

/** Full-width footer for a table card. Pass `noun` to read "Showing 1-10 of 42 instructors". */
export function Pagination({
    meta,
    noun,
}: {
    meta: { from: number | null; to: number | null; total: number; prev_page_url: string | null; next_page_url: string | null };
    noun?: string;
}) {
    const go = (url: string | null) => url && router.get(url, {}, { preserveState: true, preserveScroll: true });
    const suffix = noun ? ` ${noun}` : '';

    return (
        <div className="flex w-full flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-500">
            <span>{meta.total === 0 ? `No${suffix || ' results'}` : `Showing ${meta.from}-${meta.to} of ${meta.total}${suffix}`}</span>
            <div className="flex gap-2">
                <button disabled={!meta.prev_page_url} onClick={() => go(meta.prev_page_url)} className={`${ghostBtn} px-3 py-1.5 disabled:opacity-40`}>
                    Previous
                </button>
                <button disabled={!meta.next_page_url} onClick={() => go(meta.next_page_url)} className={`${ghostBtn} px-3 py-1.5 disabled:opacity-40`}>
                    Next
                </button>
            </div>
        </div>
    );
}

export function EmptyRow({ cols, children }: { cols: number; children: ReactNode }) {
    return (
        <tr>
            <td colSpan={cols} className="px-4 py-12 text-center text-sm text-slate-500">
                {children}
            </td>
        </tr>
    );
}

/** Debounced server-side filtering. Keeps filter state local, reloads the page via Inertia. */
export function useFilters<T extends Record<string, string>>(routeName: string, initial: T) {
    const [filters, setFilters] = useState<T>(initial);
    const first = useRef(true);

    useEffect(() => {
        if (first.current) {
            first.current = false;
            return;
        }
        const t = setTimeout(() => {
            const clean = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''));
            router.get(route(routeName), clean, { preserveState: true, replace: true });
        }, 300);
        return () => clearTimeout(t);
    }, [filters]); // eslint-disable-line react-hooks/exhaustive-deps

    const set = (key: keyof T, value: string) => setFilters((p) => ({ ...p, [key]: value }));

    return [filters, set] as const;
}

export const tableWrap = 'overflow-hidden rounded-xl border border-slate-200 bg-white';
export const th = 'whitespace-nowrap px-3 py-2.5 text-left text-xs font-medium text-slate-500';
export const td = 'px-3 py-2.5 text-sm text-slate-700';