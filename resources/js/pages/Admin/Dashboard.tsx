import AdminLayout from '@/layouts/admin-layout';
import { Head, Link } from '@inertiajs/react';
import { AlertTriangle, ArrowRight, ChevronRight, ClipboardList, GraduationCap, ShieldCheck, Users } from 'lucide-react';

declare const route: (name: string, params?: unknown, absolute?: boolean) => string;

interface ActiveTerm {
    id: number;
    semester: string;
    schoolYear: string;
}

interface ProgramSnapshot {
    code: string;
    name: string;
    students: number;
    byYear: Record<string, number>;
    subjects: number;
}

interface DashboardProps {
    activeTerm: ActiveTerm | null;
    isSuperAdmin: boolean;
    canManageAdmins: boolean;
    stats: { instructors: number; admins: number | null; students: number; classes: number };
    programs: ProgramSnapshot[];
}

const YEARS = ['1', '2', '3', '4'];
const ordinal = (y: string) => ({ '1': '1st', '2': '2nd', '3': '3rd', '4': '4th' })[y] ?? y;

const card = 'rounded-xl border border-slate-200 bg-white';
const linkBtn =
    'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50';

function TermCard({ activeTerm }: { activeTerm: ActiveTerm | null }) {
    if (!activeTerm) {
        return (
            <div className="flex flex-col gap-4 rounded-xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                    <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
                    <div className="min-w-0">
                        <p className="text-sm font-semibold text-amber-900">No active term</p>
                        <p className="text-sm text-amber-800">Instructors cannot add classes until a term is active.</p>
                    </div>
                </div>
                <Link
                    href={route('admin.academic-years.index')}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-amber-700"
                >
                    Set active term <ArrowRight className="h-4 w-4" />
                </Link>
            </div>
        );
    }

    return (
        <div className={`${card} flex flex-col gap-4 border-l-4 border-l-blue-600 p-5 sm:flex-row sm:items-center sm:justify-between`}>
            <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">Current term</p>
                <p className="mt-1 truncate text-xl leading-tight font-semibold text-slate-900">{activeTerm.semester}</p>
                <p className="mt-0.5 text-sm text-slate-500">A.Y. {activeTerm.schoolYear}</p>
            </div>
            <Link href={route('admin.academic-years.index')} className={linkBtn}>
                Manage terms <ChevronRight className="h-4 w-4" />
            </Link>
        </div>
    );
}

export default function AdminDashboard({ activeTerm, canManageAdmins, stats, programs }: DashboardProps) {
    const statCards: { label: string; value: number; icon: typeof Users; href: string | null }[] = [
        { label: 'Instructors', value: stats.instructors, icon: Users, href: 'admin.faculty.index' },
        { label: 'Students', value: stats.students, icon: GraduationCap, href: 'admin.students.index' },
        { label: 'Classes this term', value: stats.classes, icon: ClipboardList, href: null },
    ];

    if (canManageAdmins && stats.admins !== null) {
        statCards.splice(1, 0, { label: 'Admins', value: stats.admins, icon: ShieldCheck, href: 'admin.admins.index' });
    }

    const isOdd = programs.length % 2 === 1;

    return (
        <AdminLayout>
            <Head title="Dashboard" />

            <div className="space-y-6">
                <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>

                <TermCard activeTerm={activeTerm} />

                <div className={`grid gap-4 ${statCards.length === 4 ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'}`}>
                    {statCards.map((s) => {
                        const body = (
                            <>
                                <div className="flex items-center justify-between">
                                    <p className="text-sm text-slate-500">{s.label}</p>
                                    <s.icon className="h-4 w-4 text-slate-400" />
                                </div>
                                <p className="mt-2 text-3xl leading-none font-semibold text-slate-900 tabular-nums">{s.value}</p>
                            </>
                        );
                        const cls = `${card} block min-w-0 p-5`;

                        return s.href ? (
                            <Link key={s.label} href={route(s.href)} className={`${cls} transition-colors hover:border-slate-300 hover:bg-slate-50/60`}>
                                {body}
                            </Link>
                        ) : (
                            <div key={s.label} className={cls}>
                                {body}
                            </div>
                        );
                    })}
                </div>

                <section>
                    <div className="mb-3 flex items-baseline justify-between">
                        <h2 className="text-base font-semibold text-slate-900">Programs</h2>
                        <span className="text-xs text-slate-500">{programs.length} total</span>
                    </div>

                    {programs.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-500">
                            No programs found.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {programs.map((p, i) => {
                                const max = Math.max(1, ...YEARS.map((y) => p.byYear[y] ?? 0));
                                const spanFull = isOdd && i === programs.length - 1;

                                return (
                                    <div key={p.code} className={`${card} flex min-w-0 flex-col ${spanFull ? 'md:col-span-2' : ''}`}>
                                        <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
                                            <div className="min-w-0">
                                                <p className="text-base font-semibold text-slate-900">{p.code}</p>
                                                <p className="mt-0.5 text-sm leading-snug text-slate-500">{p.name}</p>
                                            </div>
                                            <div className="shrink-0 text-right">
                                                <p className="text-2xl leading-none font-semibold text-slate-900 tabular-nums">{p.students}</p>
                                                <p className="mt-1 text-xs text-slate-500">students</p>
                                            </div>
                                        </div>

                                        <div className="space-y-2.5 p-5">
                                            {YEARS.map((y) => {
                                                const n = p.byYear[y] ?? 0;
                                                const pct = p.students > 0 ? Math.round((n / p.students) * 100) : 0;
                                                return (
                                                    <div key={y} className="grid grid-cols-[2.25rem_1fr_4.5rem] items-center gap-3 text-xs">
                                                        <span className="text-slate-500">{ordinal(y)}</span>
                                                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                                                            <div className="h-full rounded-full bg-blue-600" style={{ width: `${(n / max) * 100}%` }} />
                                                        </div>
                                                        <span className="text-right text-slate-700 tabular-nums">
                                                            <span className="font-medium">{n}</span>
                                                            <span className="ml-1 text-slate-400">{pct}%</span>
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>

                                        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-slate-100 px-5 py-3 text-xs">
                                            <span className={p.subjects === 0 ? 'font-medium text-amber-700' : 'text-slate-500'}>
                                                {p.subjects === 0 ? 'No curriculum yet' : `${p.subjects} subjects`}
                                            </span>
                                            <Link
                                                href={route('admin.curriculum.index', { program: p.code })}
                                                className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700"
                                            >
                                                View curriculum <ChevronRight className="h-3.5 w-3.5" />
                                            </Link>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>
            </div>
        </AdminLayout>
    );
}