import ColorPicker from '@/components/color-picker';
import { cardColor } from '@/lib/class-color';
import { Head, Link, router } from '@inertiajs/react';
import { Search, Settings } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import DashboardLayout from '../../../layouts/dashboard-layout';

interface ClassOption {
    id: number;
    subjectCode: string;
    subjectTitle?: string | null;
    subject?: string | null;
    section: string | null;
    studentCount?: number;
    courseCode?: string | null;
    color?: string | null;
}

function ColorModal({ item, onClose }: { item: ClassOption; onClose: () => void }) {
    const [color, setColor] = useState<string | null>(item.color ?? null);
    const [saving, setSaving] = useState(false);
    const preview = cardColor(item.subjectCode, color);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);

        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);

    const save = () => {
        setSaving(true);
        router.patch(
            route('instructor.classes.color', item.id),
            { color },
            { preserveScroll: true, onSuccess: onClose, onFinish: () => setSaving(false) },
        );
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onMouseDown={onClose}>
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Card color"
                className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl"
                onMouseDown={(e) => e.stopPropagation()}
            >
                <h2 className="text-base font-semibold text-slate-900">Card color</h2>
                <p className="mt-0.5 text-sm text-slate-500">{item.subjectCode}</p>

                <div style={preview.style} className={`${preview.className} my-4 flex h-20 flex-col justify-end rounded-lg px-4 py-3`}>
                    <p className={`${preview.title} truncate text-base font-medium`}>{item.subjectCode}</p>
                    <p className={`${preview.sub} truncate text-xs`}>{item.subjectTitle || item.subject || ''}</p>
                </div>

                <ColorPicker value={color} onChange={setColor} label="Choose a color" />

                <div className="mt-5 flex justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={save}
                        disabled={saving}
                        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                        Save
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function GradeEncodingIndex({ classes }: { classes: ClassOption[] }) {
    const [query, setQuery] = useState('');
    const [coloring, setColoring] = useState<ClassOption | null>(null);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();

        if (!q) return classes;

        return classes.filter((c) => [c.subjectCode, c.subjectTitle ?? '', c.subject ?? '', c.section ?? '', c.courseCode ?? ''].join(' ').toLowerCase().includes(q));
    }, [classes, query]);

    const open = (id: number) => router.visit(route('instructor.classes.show', id));

    return (
        <DashboardLayout>
            <Head title="Course Management" />

            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h1 className="text-xl font-semibold text-slate-900">Course Management</h1>
                </div>

                <Link
                    href={route('instructor.classes.create')}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:outline-none"
                >
                    Add course
                </Link>
            </div>

            <div className="group relative mb-5 w-full sm:max-w-md">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-blue-600" />
                <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search by subject, course or section"
                    aria-label="Search classes"
                    className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pr-3 pl-10 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                />
            </div>

            {filtered.length === 0 ? (
                <div className="rounded-lg border border-slate-200 bg-white px-4 py-12 text-center">
                    <p className="text-sm font-medium text-slate-700">{query ? 'No matching classes' : 'No classes for this term'}</p>
                    <p className="mt-1 text-sm text-slate-500">
                        {query ? `Nothing matches “${query}”. Try a different subject, course, or section.` : 'Classes assigned to you will appear here.'}
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                    {filtered.map((c) => {
                        const meta = [c.courseCode, c.section].filter(Boolean).join(' | ');
                        const title = c.subjectTitle || c.subject || '';
                        const tone = cardColor(c.subjectCode, c.color);

                        return (
                            <div key={c.id} className="relative">
                                <a
                                    href={route('instructor.classes.show', c.id)}
                                    onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        open(c.id);
                                    }}
                                    className="group flex h-full flex-col overflow-hidden rounded-lg border border-slate-200 bg-white transition-colors hover:border-slate-400 focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:outline-none"
                                >
                                    <div style={tone.style} className={`${tone.className} flex h-28 flex-col justify-end px-4 py-3`}>
                                        <h2 className={`${tone.title} truncate pr-8 text-lg font-medium group-hover:underline`} title={c.subjectCode}>
                                            {c.subjectCode}
                                        </h2>
                                        {title && (
                                            <p className={`${tone.sub} mt-0.5 truncate text-sm font-medium`} title={title}>
                                                {title}
                                            </p>
                                        )}
                                        {meta && (
                                            <p className={`${tone.meta} mt-0.5 truncate text-xs`} title={meta}>
                                                {meta}
                                            </p>
                                        )}
                                    </div>

                                    <div className="min-h-[72px] flex-1" />

                                    <div className="border-t border-slate-200 px-4 py-2.5">
                                        <p className="text-xs text-slate-500 tabular-nums">
                                            {c.studentCount ?? 0} {(c.studentCount ?? 0) === 1 ? 'student' : 'students'}
                                        </p>
                                    </div>
                                </a>

                                <button
                                    type="button"
                                    onClick={() => setColoring(c)}
                                    aria-label={`Customize ${c.subjectCode} card`}
                                    title="Customize card"
                                    className={`${tone.title} absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/10 transition hover:bg-black/25 focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none`}
                                >
                                    <Settings className="h-4 w-4" />
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}

            {coloring && <ColorModal item={coloring} onClose={() => setColoring(null)} />}
        </DashboardLayout>
    );
}