import { cardColor } from '@/lib/class-color';
import { Head, Link } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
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

const formatSection = (section: string | null) => {
    if (!section) return '';

    const m = section.trim().match(/^(.+?)\s*(\d)\s*-\s*([A-Za-z0-9]+)$/);

    return m ? `${m[1].trim()} ${m[2]} - Block ${m[3]}` : section;
};

export default function GradeEncodingIndex({ classes }: { classes: ClassOption[] }) {
    const [query, setQuery] = useState('');

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();

        if (!q) return classes;

        return classes.filter((c) =>
            [c.subjectCode, c.subjectTitle ?? '', c.subject ?? '', c.section ?? '', c.courseCode ?? ''].join(' ').toLowerCase().includes(q),
        );
    }, [classes, query]);

    return (
        <DashboardLayout>
            <Head title="Grade Encoding" />

            <div className="mb-5">
                <h1 className="text-xl font-semibold text-slate-900">Grade Encoding</h1>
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
                        const meta = [c.courseCode, formatSection(c.section)].filter(Boolean).join(' | ');
                        const title = c.subjectTitle || c.subject || '';
                        const tone = cardColor(c.subjectCode, c.color);

                        return (
                            <Link
                                key={c.id}
                                href={route('instructor.classes.grades.show', [c.id, 'prelim'])}
                                className="group flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white transition-colors hover:border-slate-400 focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:outline-none"
                            >
                                <div style={tone.style} className={`${tone.className} flex h-28 flex-col justify-end px-4 py-3`}>
                                    <h2 className={`${tone.title} truncate text-lg font-medium group-hover:underline`} title={c.subjectCode}>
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

                                <div className="flex items-center justify-between border-t border-slate-200 px-4 py-2.5">
                                    <p className="text-xs text-slate-500 tabular-nums">
                                        {c.studentCount ?? 0} {(c.studentCount ?? 0) === 1 ? 'student' : 'students'}
                                    </p>
                                    <span className="text-xs font-medium text-blue-600 group-hover:text-blue-700">Encode grades</span>
                                </div>
                            </Link>
                        );
                    })}
                </div>
            )}
        </DashboardLayout>
    );
}