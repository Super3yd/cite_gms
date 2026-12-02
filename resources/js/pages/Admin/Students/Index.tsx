import { EmptyRow, Flash, PageHeader, Pagination, ProgramBadge, inputCls, tableWrap, td, th, useFilters } from '@/components/admin/ui';
import AdminLayout from '@/layouts/admin-layout';
import { Head, router } from '@inertiajs/react';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';

declare const route: (name: string, params?: unknown, absolute?: boolean) => string;

interface Student {
    id: number;
    student_number: string | null;
    full_name: string;
    program: string | null;
    year_level: number | null;
    gender: 'male' | 'female' | null;
    dropped_at: string | null;
    total_classes: number;
    dropped_classes: number;
}

interface Program {
    id: number;
    code: string;
}

interface Props {
    students: {
        data: Student[];
        from: number | null;
        to: number | null;
        total: number;
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    programs: Program[];
    filters: { search?: string; program_id?: string; year_level?: string; status?: string };
}

interface StudentClass {
    id: number;
    subject_code: string;
    subject_title: string;
    section: string | null;
    instructor: string | null;
    room: string | null;
    lecture_code: string | null;
    lecture_days: string | null;
    lecture_time: string | null;
    lecture_room: string | null;
    lab_code: string | null;
    lab_days: string | null;
    lab_time: string | null;
    lab_room: string | null;
    dropped: boolean;
}

interface ClassesResponse {
    term: string | null;
    classes: StudentClass[];
}

type ClassesState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: ClassesResponse };

interface Block {
    key: string;
    title: string;
    subject: string;
    section: string | null;
    room: string | null;
    timeRange: string;
    sessionType: 'Lecture' | 'Lab';
    day: string;
    startMin: number;
    endMin: number;
    color: string;
    dropped: boolean;
}

const DAY_SHORT: Record<string, string> = {
    M: 'Mon',
    T: 'Tue',
    W: 'Wed',
    TH: 'Thu',
    F: 'Fri',
    S: 'Sat',
    SU: 'Sun',
};

const START_HOUR = 7;
const END_HOUR = 20;
const ROW_HEIGHT = 16;
const TIME_COL_WIDTH = 44;

const COLORS = [
    'bg-blue-600 border-blue-400 text-white',
    'bg-teal-600 border-teal-400 text-white',
    'bg-amber-600 border-amber-500 text-white',
    'bg-violet-600 border-violet-400 text-white',
    'bg-emerald-600 border-emerald-400 text-white',
    'bg-cyan-600 border-cyan-400 text-white',
    'bg-orange-600 border-orange-400 text-white',
    'bg-indigo-600 border-indigo-400 text-white',
    'bg-sky-600 border-sky-400 text-white',
    'bg-rose-600 border-rose-400 text-white',
    'bg-fuchsia-600 border-fuchsia-400 text-white',
    'bg-lime-700 border-lime-500 text-white',
];

const DROPPED_COLOR = 'bg-slate-200 border-slate-300 text-slate-500';

const ordinal = (n: number | null) => (n ? ['1st', '2nd', '3rd', '4th', '5th'][n - 1] + ' year' : '-');

const genderLabel = (g: 'male' | 'female' | null) => (g === 'male' ? 'Male' : g === 'female' ? 'Female' : '-');

const rowAction = 'inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium transition';

function routeExists(name: string): boolean {
    try {
        route(name, 0);
        return true;
    } catch {
        return false;
    }
}

function parseTimeToMinutes(time: string): number | null {
    const match = time.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!match) return null;
    let hour = parseInt(match[1], 10);
    const minute = parseInt(match[2], 10);
    const meridiem = match[3].toUpperCase();
    if (meridiem === 'PM' && hour !== 12) hour += 12;
    if (meridiem === 'AM' && hour === 12) hour = 0;
    return hour * 60 + minute;
}

function parseRange(range: string): { startMin: number; endMin: number } | null {
    const [startStr, endStr] = range.split('-').map((s) => s.trim());
    if (!startStr || !endStr) return null;
    const startMin = parseTimeToMinutes(startStr);
    const endMin = parseTimeToMinutes(endStr);
    if (startMin === null || endMin === null || endMin <= startMin) return null;
    return { startMin, endMin };
}

function shortRange(range: string): string {
    const [a, b] = range.split('-').map((s) => s.trim());
    if (!a || !b) return range;
    return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)}–${b}` : `${a}–${b}`;
}

function dayCodes(days: string): string[] {
    return (days.match(/su|th|m|t|w|f|s/gi) ?? []).map((d) => d.toUpperCase());
}

function buildBlocks(classes: StudentClass[]): Block[] {
    const colorMap = new Map<string, string>();
    const blocks: Block[] = [];
    const rangeStart = START_HOUR * 60;
    const rangeEnd = END_HOUR * 60;

    classes.forEach((c) => {
        if (!colorMap.has(c.subject_code)) colorMap.set(c.subject_code, COLORS[colorMap.size % COLORS.length]);
        const color = c.dropped ? DROPPED_COLOR : (colorMap.get(c.subject_code) ?? COLORS[0]);

        const sessions = [
            { days: c.lecture_days, time: c.lecture_time, room: c.lecture_room, code: c.lecture_code, type: 'Lecture' as const },
            { days: c.lab_days, time: c.lab_time, room: c.lab_room, code: c.lab_code, type: 'Lab' as const },
        ];

        sessions.forEach(({ days, time, room, code, type }) => {
            if (!days || !time) return;
            const parsed = parseRange(time);
            if (!parsed || parsed.startMin < rangeStart || parsed.startMin >= rangeEnd) return;

            dayCodes(days).forEach((day) => {
                blocks.push({
                    key: `${c.id}-${type}-${day}`,
                    title: `${code ? `${code} - ` : ''}${c.subject_code}`,
                    subject: c.subject_title,
                    section: c.section,
                    room,
                    timeRange: time,
                    sessionType: type,
                    day,
                    startMin: parsed.startMin,
                    endMin: Math.min(parsed.endMin, rangeEnd),
                    color,
                    dropped: c.dropped,
                });
            });
        });
    });

    return blocks;
}

function hourLabel(hour24: number): string {
    const h = hour24 % 12 === 0 ? 12 : hour24 % 12;
    return `${h} ${hour24 >= 12 ? 'PM' : 'AM'}`;
}

function ScheduleGrid({ blocks }: { blocks: Block[] }) {
    const { days, startHour, endHour } = useMemo(() => {
        const base = ['M', 'T', 'W', 'TH', 'F', 'S'];
        const minStart = Math.min(...blocks.map((b) => b.startMin));
        const maxEnd = Math.max(...blocks.map((b) => b.endMin));
        const start = Math.max(START_HOUR, Math.floor(minStart / 60));
        const end = Math.min(END_HOUR, Math.max(start + 1, Math.ceil(maxEnd / 60)));

        return {
            days: blocks.some((b) => b.day === 'SU') ? [...base, 'SU'] : base,
            startHour: start,
            endHour: end,
        };
    }, [blocks]);

    const totalRows = (endHour - startHour) * 2;
    const columnHeight = totalRows * ROW_HEIGHT;
    const gridTemplateColumns = `${TIME_COL_WIDTH}px repeat(${days.length}, minmax(0, 1fr))`;

    const hours: number[] = [];
    for (let h = startHour; h <= endHour; h++) hours.push(h);

    return (
        <div className="overflow-x-auto">
            <div className="min-w-[30rem]">
                <div className="grid divide-x divide-slate-200 border-b border-slate-200 bg-slate-50" style={{ gridTemplateColumns }}>
                    <div />
                    {days.map((d) => (
                        <div key={d} className="px-1 py-1 text-center text-[10px] font-semibold tracking-wide text-slate-600 uppercase">
                            {DAY_SHORT[d]}
                        </div>
                    ))}
                </div>

                <div className="grid divide-x divide-slate-200" style={{ gridTemplateColumns }}>
                    <div className="relative" style={{ height: columnHeight }}>
                        {hours.map((h) => {
                            const top = (h - startHour) * 2 * ROW_HEIGHT;
                            const edge = h === startHour ? { top: 1 } : h === endHour ? { bottom: 1 } : { top, transform: 'translateY(-50%)' };
                            return (
                                <div key={h} className="absolute right-0 pr-1.5 text-[9px] leading-none font-medium text-slate-500" style={edge}>
                                    {hourLabel(h)}
                                </div>
                            );
                        })}
                    </div>

                    {days.map((day) => (
                        <div key={day} className="relative" style={{ height: columnHeight }}>
                            {Array.from({ length: totalRows }).map((_, i) => (
                                <div key={i} className={i % 2 === 1 ? 'border-b border-slate-200' : 'border-b border-slate-100'} style={{ height: ROW_HEIGHT }} />
                            ))}

                            {blocks
                                .filter((b) => b.day === day)
                                .map((b) => {
                                    const top = ((b.startMin - startHour * 60) / 30) * ROW_HEIGHT;
                                    const height = ((b.endMin - b.startMin) / 30) * ROW_HEIGHT;
                                    const tier = height < 28 ? 'one' : height < 46 ? 'two' : 'three';

                                    return (
                                        <div
                                            key={b.key}
                                            title={`${b.title} — ${b.subject}\n${b.sessionType} · ${b.timeRange}${b.room ? `\nRoom: ${b.room}` : ''}${b.section ? `\nSection: ${b.section}` : ''}${b.dropped ? '\nDropped' : ''}`}
                                            className={`absolute right-0.5 left-0.5 flex flex-col overflow-hidden rounded border px-1 text-[9px] leading-[1.2] font-medium ${
                                                tier === 'one' ? 'justify-center' : 'justify-start py-0.5'
                                            } ${b.color} ${b.dropped ? 'line-through' : ''}`}
                                            style={{ top, height }}
                                        >
                                            <div className="truncate font-bold">{b.title}</div>
                                            {tier === 'two' && (
                                                <div className="truncate opacity-90">
                                                    {shortRange(b.timeRange)}
                                                    {b.room ? ` · ${b.room}` : ''}
                                                </div>
                                            )}
                                            {tier === 'three' && (
                                                <>
                                                    <div className="truncate opacity-90">{b.timeRange}</div>
                                                    {b.room && <div className="truncate opacity-80">{b.room}</div>}
                                                </>
                                            )}
                                        </div>
                                    );
                                })}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

function ClassesList({ list }: { list: StudentClass[] }) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse">
                <thead>
                    <tr className="border-b border-slate-100">
                        <th className={th}>Subject</th>
                        <th className={th}>Section</th>
                        <th className={th}>Instructor</th>
                        <th className={th}>Room</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {list.map((c) => (
                        <tr key={c.id} className={c.dropped ? 'bg-slate-50/70 text-slate-400' : 'text-slate-700'}>
                            <td className={td}>
                                <span className={`block font-medium ${c.dropped ? '' : 'text-slate-900'}`}>{c.subject_code}</span>
                                <span className="block text-xs text-slate-500">{c.subject_title}</span>
                                {c.dropped && <span className="mt-0.5 block text-xs text-red-600">Dropped</span>}
                            </td>
                            <td className={`${td} whitespace-nowrap`}>{c.section ?? '—'}</td>
                            <td className={td}>{c.instructor ?? '—'}</td>
                            <td className={td}>{c.room ?? '—'}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function ClassesPanel({ state, onRetry }: { state: ClassesState | undefined; onRetry: () => void }) {
    const [view, setView] = useState<'grid' | 'list'>('grid');
    const classes = state?.status === 'ready' ? state.data.classes : null;
    const blocks = useMemo(() => (classes ? buildBlocks(classes) : []), [classes]);

    if (!state || state.status === 'loading') {
        return (
            <div className="animate-pulse space-y-3 px-4 py-4" aria-busy="true">
                <div className="h-3 w-48 rounded bg-slate-200" />
                <div className="h-3 w-full rounded bg-slate-100" />
                <div className="h-3 w-5/6 rounded bg-slate-100" />
            </div>
        );
    }

    if (state.status === 'error') {
        return (
            <div className="flex items-center justify-between gap-3 px-4 py-4">
                <p className="text-sm text-red-600">Could not load this student's classes.</p>
                <button type="button" onClick={onRetry} className="text-sm font-medium text-blue-600 hover:text-blue-700">
                    Try again
                </button>
            </div>
        );
    }

    const { term } = state.data;
    const list = state.data.classes;
    const active = list.filter((c) => !c.dropped).length;
    const dropped = list.length - active;
    const showGrid = view === 'grid' && blocks.length > 0;

    const toggleBtn = (active: boolean) =>
        `px-2.5 py-1 text-xs font-medium transition ${active ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`;

    return (
        <div>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-100 px-4 py-2">
                <div className="flex flex-wrap items-baseline gap-x-3">
                    <p className="text-sm font-medium text-slate-900">{term ?? 'No active term'}</p>
                    {term && (
                        <p className="text-xs text-slate-500">
                            {active} {active === 1 ? 'subject' : 'subjects'}
                            {dropped > 0 && ` · ${dropped} dropped`}
                        </p>
                    )}
                </div>

                {list.length > 0 && (
                    <div className="inline-flex overflow-hidden rounded-md border border-slate-200" role="group" aria-label="Schedule view">
                        <button type="button" onClick={() => setView('grid')} className={toggleBtn(showGrid)} aria-pressed={showGrid}>
                            Schedule
                        </button>
                        <button type="button" onClick={() => setView('list')} className={`${toggleBtn(!showGrid)} border-l border-slate-200`} aria-pressed={!showGrid}>
                            List
                        </button>
                    </div>
                )}
            </div>

            {list.length === 0 ? (
                <p className="px-4 py-4 text-sm text-slate-500">Not enrolled in any class this term.</p>
            ) : showGrid ? (
                <ScheduleGrid blocks={blocks} />
            ) : (
                <>
                    {blocks.length === 0 && <p className="border-b border-slate-100 px-4 py-2 text-xs text-slate-500">No schedule has been set for these classes yet.</p>}
                    <ClassesList list={list} />
                </>
            )}
        </div>
    );
}

export default function StudentsIndex({ students, programs, filters: initial }: Props) {
    const [filters, setFilter] = useFilters('admin.students.index', {
        search: initial.search ?? '',
        program_id: initial.program_id ?? '',
        year_level: initial.year_level ?? '',
        status: initial.status ?? '',
    });

    const [openId, setOpenId] = useState<number | null>(null);
    const [classes, setClasses] = useState<Record<number, ClassesState>>({});

    const canViewClasses = useMemo(() => routeExists('admin.students.classes'), []);

    const hasFilters = Boolean(filters.search || filters.program_id || filters.year_level || filters.status);

    const clearFilters = () => router.get(route('admin.students.index'), {}, { preserveState: false, preserveScroll: true });

    const loadClasses = async (id: number) => {
        setClasses((p) => ({ ...p, [id]: { status: 'loading' } }));
        try {
            const res = await fetch(route('admin.students.classes', id), {
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                credentials: 'same-origin',
            });
            if (!res.ok) throw new Error(String(res.status));
            const data: ClassesResponse = await res.json();
            setClasses((p) => ({ ...p, [id]: { status: 'ready', data } }));
        } catch {
            setClasses((p) => ({ ...p, [id]: { status: 'error' } }));
        }
    };

    const refreshClasses = (id: number) => {
        if (openId === id) {
            loadClasses(id);
            return;
        }
        setClasses((p) => {
            const next = { ...p };
            delete next[id];
            return next;
        });
    };

    const drop = (s: Student) => {
        if (confirm(`Drop ${s.full_name}? They will be marked as dropped in all their classes.`)) {
            router.patch(route('admin.students.drop', s.id), {}, { preserveScroll: true, onSuccess: () => refreshClasses(s.id) });
        }
    };

    const undrop = (s: Student) => {
        router.patch(route('admin.students.undrop', s.id), {}, { preserveScroll: true, onSuccess: () => refreshClasses(s.id) });
    };

    const toggleClasses = (s: Student) => {
        if (openId === s.id) {
            setOpenId(null);
            return;
        }
        setOpenId(s.id);
        if (classes[s.id]?.status !== 'ready') loadClasses(s.id);
    };

    return (
        <AdminLayout>
            <Head title="Students" />
            <PageHeader title="Students" />
            <Flash />

            <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
                <div className="relative flex-1 md:min-w-64">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                        className={`${inputCls} pl-9`}
                        placeholder="Search by name or student number"
                        value={filters.search}
                        onChange={(e) => setFilter('search', e.target.value)}
                    />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 md:flex md:items-center">
                    <select className={`${inputCls} md:w-40`} value={filters.program_id} onChange={(e) => setFilter('program_id', e.target.value)}>
                        <option value="">All programs</option>
                        {programs.map((p) => (
                            <option key={p.id} value={String(p.id)}>
                                {p.code}
                            </option>
                        ))}
                    </select>
                    <select className={`${inputCls} md:w-40`} value={filters.year_level} onChange={(e) => setFilter('year_level', e.target.value)}>
                        <option value="">All year levels</option>
                        {[1, 2, 3, 4, 5].map((y) => (
                            <option key={y} value={y}>
                                {ordinal(y)}
                            </option>
                        ))}
                    </select>
                    <select className={`${inputCls} md:w-40`} value={filters.status} onChange={(e) => setFilter('status', e.target.value)}>
                        <option value="">Any status</option>
                        <option value="active">Active</option>
                        <option value="dropped">Dropped</option>
                    </select>
                </div>
                {hasFilters && (
                    <button type="button" onClick={clearFilters} className="shrink-0 self-start text-sm font-medium text-blue-600 hover:text-blue-700 md:self-auto">
                        Clear filters
                    </button>
                )}
            </div>

            <div className={tableWrap}>
                <div className="overflow-x-auto">
                    <table className="w-full border-collapse">
                        <thead className="border-b border-slate-200 bg-slate-50">
                            <tr>
                                <th className={th}>Student</th>
                                <th className={th}>Program</th>
                                <th className={`${th} hidden md:table-cell`}>Year level</th>
                                <th className={`${th} hidden lg:table-cell`}>Gender</th>
                                <th className={th}>Status</th>
                                <th className={`${th} text-right`}>Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {students.data.length === 0 && <EmptyRow cols={6}>No students found.</EmptyRow>}
                            {students.data.map((s) => {
                                const open = openId === s.id;
                                const dim = Boolean(s.dropped_at);

                                return (
                                    <Fragment key={s.id}>
                                        <tr className={open ? 'bg-slate-50' : dim ? 'bg-slate-50/70 text-slate-400' : 'hover:bg-slate-50/60'}>
                                            <td className={`${td} ${open ? 'shadow-[inset_2px_0_0_0_#2563eb]' : ''}`}>
                                                <span className={`block font-medium ${dim ? '' : 'text-slate-900'}`}>{s.full_name}</span>
                                                <span className="block text-xs tabular-nums text-slate-500">{s.student_number ?? '-'}</span>
                                            </td>
                                            <td className={td}>
                                                <ProgramBadge program={s.program} />
                                            </td>
                                            <td className={`${td} hidden whitespace-nowrap md:table-cell`}>{ordinal(s.year_level)}</td>
                                            <td className={`${td} hidden lg:table-cell`}>{genderLabel(s.gender)}</td>
                                            <td className={td}>
                                                {s.dropped_at ? (
                                                    <span className="text-red-600">Dropped</span>
                                                ) : (
                                                    <>
                                                        <span className="text-slate-700">Active</span>
                                                        {s.dropped_classes > 0 && (
                                                            <span className="mt-0.5 block text-xs text-slate-500">
                                                                Dropped in {s.dropped_classes} of {s.total_classes}{' '}
                                                                {s.total_classes === 1 ? 'class' : 'classes'}
                                                            </span>
                                                        )}
                                                    </>
                                                )}
                                            </td>
                                            <td className={`${td} text-right`}>
                                                <div className="inline-flex items-center gap-4">
                                                    {canViewClasses && (
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleClasses(s)}
                                                            aria-expanded={open}
                                                            aria-controls={`student-classes-${s.id}`}
                                                            className={`${rowAction} ${open ? 'text-slate-900' : 'text-blue-600 hover:text-blue-700'}`}
                                                        >
                                                            {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                                                            Classes
                                                        </button>
                                                    )}
                                                    {s.dropped_at ? (
                                                        <button type="button" onClick={() => undrop(s)} className={`${rowAction} text-blue-600 hover:text-blue-700`}>
                                                            Undrop
                                                        </button>
                                                    ) : (
                                                        <button type="button" onClick={() => drop(s)} className={`${rowAction} text-slate-600 hover:text-red-600`}>
                                                            Drop
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>

                                        {open && (
                                            <tr id={`student-classes-${s.id}`}>
                                                <td colSpan={6} className="bg-slate-50 px-3 pb-4 pt-1">
                                                    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                                                        <ClassesPanel state={classes[s.id]} onRetry={() => loadClasses(s.id)} />
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </Fragment>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                <Pagination meta={students} noun="students" />
            </div>
        </AdminLayout>
    );
}