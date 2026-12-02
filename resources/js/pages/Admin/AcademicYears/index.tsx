import { Flash, PageHeader, inputCls, primaryBtn } from '@/components/admin/ui';
import AdminLayout from '@/layouts/admin-layout';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { AlertCircle, Plus, Trash2 } from 'lucide-react';
import { FormEvent } from 'react';

declare const route: (name: string, params?: unknown, absolute?: boolean) => string;

interface TermRow {
    id: number;
    semester: string;
    label: string;
    isActive: boolean;
    classCount: number;
}

interface YearRow {
    id: number;
    yearStart: number;
    yearEnd: number;
    isCurrent: boolean;
    classCount: number;
    terms: TermRow[];
    missing: { semester: string; label: string }[];
}

interface AcademicYearsProps {
    years: YearRow[];
    suggestedStart: number;
}

const SEMESTER_OPTIONS = [
    { value: '1st', label: '1st Semester' },
    { value: '2nd', label: '2nd Semester' },
    { value: 'mid_year', label: 'Mid-Year' },
];

const th = 'text-xs font-medium text-slate-500';
const row = 'flex items-center gap-3 px-5 py-3';
const iconBtn =
    'rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-400';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function AcademicYears({ years, suggestedStart }: AcademicYearsProps) {
    const { errors: pageErrors } = usePage<{ errors: Record<string, string> }>().props;

    const form = useForm<{ year_start: string; semesters: string[]; make_active: boolean }>({
        year_start: String(suggestedStart),
        semesters: ['1st', '2nd', 'mid_year'],
        make_active: false,
    });

    const toggleSemester = (value: string) => {
        form.setData(
            'semesters',
            form.data.semesters.includes(value) ? form.data.semesters.filter((s) => s !== value) : [...form.data.semesters, value],
        );
    };

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post(route('admin.academic-years.store'), {
            preserveScroll: true,
            onSuccess: () => form.setData((prev) => ({ ...prev, year_start: String(Number(prev.year_start) + 1), make_active: false })),
        });
    };

    const activate = (termId: number) => {
        router.patch(route('admin.terms.activate', termId), {}, { preserveScroll: true });
    };

    const addTerm = (yearId: number, semester: string) => {
        router.post(route('admin.academic-years.terms.store', yearId), { semester }, { preserveScroll: true });
    };

    const removeTerm = (term: TermRow) => {
        if (!confirm(`Delete ${term.label}? This can't be undone.`)) return;
        router.delete(route('admin.terms.destroy', term.id), { preserveScroll: true });
    };

    const removeYear = (year: YearRow) => {
        if (!confirm(`Delete A.Y. ${year.yearStart}–${year.yearEnd} and all of its terms? This can't be undone.`)) return;
        router.delete(route('admin.academic-years.destroy', year.id), { preserveScroll: true });
    };

    const startNum = Number(form.data.year_start);
    const yearValid = form.data.year_start !== '' && !Number.isNaN(startNum);
    const formError = form.errors.year_start || form.errors.semesters;

    return (
        <AdminLayout>
            <Head title="Academic Years" />

            <PageHeader title="Academic Years" />
            <Flash />

            {pageErrors.academic_years && (
                <div className="mb-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    {pageErrors.academic_years}
                </div>
            )}

            <div className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
                <div className="order-2 space-y-4 lg:order-1">
                    {years.length === 0 ? (
                        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
                            <p className="text-sm font-medium text-slate-700">No academic years yet</p>
                            <p className="mt-1 text-sm text-slate-500">Use the form to add the first school year.</p>
                        </div>
                    ) : (
                        years.map((year) => (
                            <section key={year.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                                <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-baseline gap-x-3">
                                            <h2 className="font-semibold text-slate-900">
                                                A.Y. {year.yearStart}–{year.yearEnd}
                                            </h2>
                                            {year.isCurrent && <span className="text-xs font-medium text-blue-600">Current</span>}
                                        </div>
                                        <p className="mt-0.5 text-sm text-slate-500">
                                            {plural(year.terms.length, 'term', 'terms')} · {plural(year.classCount, 'class', 'classes')}
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => removeYear(year)}
                                        disabled={year.classCount > 0 || year.isCurrent}
                                        title={year.classCount > 0 ? 'Has classes' : year.isCurrent ? 'Has the active term' : 'Delete year'}
                                        aria-label={`Delete A.Y. ${year.yearStart}–${year.yearEnd}`}
                                        className={iconBtn}
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </header>

                                <div className={`${row} hidden border-b border-slate-100 bg-slate-50 py-2 sm:flex`}>
                                    <span className={`${th} flex-1`}>Term</span>
                                    <span className={`${th} w-20 text-right`}>Classes</span>
                                    <span className={`${th} w-24 text-right`}>Status</span>
                                    <span className="w-8" />
                                </div>

                                <ul className="divide-y divide-slate-100">
                                    {year.terms.map((term) => (
                                        <li key={term.id} className={row}>
                                            <div className="min-w-0 flex-1">
                                                <p className="text-sm font-medium text-slate-900">{term.label}</p>
                                                <p className="text-xs text-slate-500 sm:hidden">{plural(term.classCount, 'class', 'classes')}</p>
                                            </div>
                                            <span className="hidden w-20 text-right text-sm text-slate-600 tabular-nums sm:block">{term.classCount}</span>

                                            <div className="w-24 text-right">
                                                {term.isActive ? (
                                                    <span className="text-sm font-medium text-slate-900">Active</span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => activate(term.id)}
                                                        className="text-sm font-medium text-blue-600 hover:text-blue-700"
                                                    >
                                                        Set active
                                                    </button>
                                                )}
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => removeTerm(term)}
                                                disabled={term.isActive || term.classCount > 0}
                                                title={term.isActive ? 'This is the active term' : term.classCount > 0 ? 'Has classes' : 'Delete term'}
                                                aria-label={`Delete ${term.label}`}
                                                className={iconBtn}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </li>
                                    ))}

                                    {year.missing.map((m) => (
                                        <li key={m.semester} className={row}>
                                            <p className="flex-1 text-sm text-slate-400">{m.label}</p>
                                            <span className="hidden w-20 sm:block" />
                                            <div className="w-24 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => addTerm(year.id, m.semester)}
                                                    className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700"
                                                >
                                                    <Plus className="h-4 w-4" /> Add
                                                </button>
                                            </div>
                                            <span className="w-8" />
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        ))
                    )}
                </div>

                <form onSubmit={submit} className="order-1 rounded-xl border border-slate-200 bg-white lg:sticky lg:top-6 lg:order-2">
                    <div className="border-b border-slate-200 px-5 py-4">
                        <h2 className="font-semibold text-slate-900">Add academic year</h2>
                    </div>

                    <div className="space-y-5 p-5">
                        <div>
                            <label htmlFor="year_start" className="mb-1.5 block text-sm font-medium text-slate-700">
                                School year starts
                            </label>
                            <input
                                id="year_start"
                                type="number"
                                min={2000}
                                max={2100}
                                value={form.data.year_start}
                                onChange={(e) => form.setData('year_start', e.target.value)}
                                className={`${inputCls} ${formError ? 'border-red-400 focus:border-red-400 focus:ring-red-400' : ''}`}
                            />
                            <p className="mt-1.5 text-xs text-slate-500">{yearValid ? `A.Y. ${startNum}–${startNum + 1}` : 'Enter a year'}</p>
                        </div>

                        <fieldset>
                            <legend className="mb-2 text-sm font-medium text-slate-700">Terms to create</legend>
                            <div className="space-y-2">
                                {SEMESTER_OPTIONS.map((opt) => (
                                    <label key={opt.value} className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                                        <input
                                            type="checkbox"
                                            checked={form.data.semesters.includes(opt.value)}
                                            onChange={() => toggleSemester(opt.value)}
                                            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                        />
                                        {opt.label}
                                    </label>
                                ))}
                            </div>
                        </fieldset>

                        <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-700">
                            <input
                                type="checkbox"
                                checked={form.data.make_active}
                                onChange={(e) => form.setData('make_active', e.target.checked)}
                                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            />
                            <span>
                                Make the first term active
                                <span className="block text-xs text-slate-500">Instructors switch to it right away.</span>
                            </span>
                        </label>

                        {formError && (
                            <p className="flex items-center gap-1.5 text-sm text-red-600">
                                <AlertCircle className="h-4 w-4 shrink-0" />
                                {formError}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={form.processing || form.data.semesters.length === 0 || !yearValid}
                            className={`${primaryBtn} w-full justify-center disabled:cursor-not-allowed disabled:opacity-50`}
                        >
                            Add year
                        </button>
                    </div>
                </form>
            </div>
        </AdminLayout>
    );
}