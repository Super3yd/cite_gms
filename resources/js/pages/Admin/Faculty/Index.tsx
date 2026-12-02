import {
    EmptyRow,
    Field,
    Flash,
    PageHeader,
    Pagination,
    ProgramBadge,
    ghostBtn,
    inputCls,
    primaryBtn,
    useFilters,
} from '@/components/admin/ui';
import AdminLayout from '@/layouts/admin-layout';
import { PreviewRow, parseFacultyFile } from '@/lib/faculty-import';
import { downloadFacultyCsvTemplate, downloadFacultyXlsxTemplate } from '@/lib/faculty-template';
import { Head, router, useForm } from '@inertiajs/react';
import { CalendarDays, Download, KeyRound, Pencil, Plus, Power, Search, Trash2, Upload, X } from 'lucide-react';
import { DragEvent, FormEvent, Fragment, KeyboardEvent as ReactKeyboardEvent, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';

declare const route: (name: string, params?: unknown, absolute?: boolean) => string;

interface Faculty {
    id: number;
    name: string;
    email: string;
    program: string | null;
    is_active: boolean;
    faculty_id?: string | null;
    given_name?: string | null;
    middle_initial?: string | null;
    last_name?: string | null;
    extension_name?: string | null;
}

interface Props {
    faculty: {
        data: Faculty[];
        from: number | null;
        to: number | null;
        total: number;
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    filters: { search?: string; program?: string; status?: string };
}

type ModalState =
    | { kind: 'create' }
    | { kind: 'edit'; user: Faculty }
    | { kind: 'password'; user: Faculty }
    | { kind: 'import' }
    | null;

interface ScheduleClass {
    id: number;
    subject_code: string;
    subject_title: string;
    section: string | null;
    student_count: number;
    lecture_code: string | null;
    lecture_days: string | null;
    lecture_time: string | null;
    lecture_room: string | null;
    lab_code: string | null;
    lab_days: string | null;
    lab_time: string | null;
    lab_room: string | null;
}

interface ScheduleResponse {
    term: string | null;
    classes: ScheduleClass[];
}

type ScheduleState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: ScheduleResponse };

interface Block {
    key: string;
    title: string;
    subject: string;
    section: string | null;
    students: number;
    room: string | null;
    timeRange: string;
    sessionType: 'Lecture' | 'Lab';
    day: string;
    startMin: number;
    endMin: number;
    color: string;
}

const th = 'whitespace-nowrap px-3 py-2.5 text-left text-xs font-medium text-slate-500';
const td = 'px-3 py-2.5 text-sm text-slate-700';
const actionBtn = 'rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-800';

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

function routeExists(name: string): boolean {
    try {
        route(name, 0);
        return true;
    } catch {
        return false;
    }
}

const formatInitial = (value?: string | null) => {
    const v = (value ?? '').trim();
    return v ? `${v.replace(/\.+$/, '')}.` : '';
};

const displayName = (u: Faculty) => {
    if (!u.last_name && !u.given_name) return u.name;
    const rest = [u.given_name, formatInitial(u.middle_initial), u.extension_name].filter(Boolean).join(' ');
    return [u.last_name, rest].filter(Boolean).join(', ');
};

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

function sessionsOf(c: ScheduleClass) {
    return [
        { type: 'Lecture' as const, label: 'Lec', code: c.lecture_code, days: c.lecture_days, time: c.lecture_time, room: c.lecture_room },
        { type: 'Lab' as const, label: 'Lab', code: c.lab_code, days: c.lab_days, time: c.lab_time, room: c.lab_room },
    ];
}

function buildBlocks(classes: ScheduleClass[]): Block[] {
    const colorMap = new Map<string, string>();
    const blocks: Block[] = [];
    const rangeStart = START_HOUR * 60;
    const rangeEnd = END_HOUR * 60;

    classes.forEach((c) => {
        if (!colorMap.has(c.subject_code)) colorMap.set(c.subject_code, COLORS[colorMap.size % COLORS.length]);
        const color = colorMap.get(c.subject_code) ?? COLORS[0];

        sessionsOf(c).forEach(({ type, code, days, time, room }) => {
            if (!days || !time) return;
            const parsed = parseRange(time);
            if (!parsed || parsed.startMin < rangeStart || parsed.startMin >= rangeEnd) return;

            dayCodes(days).forEach((day) => {
                blocks.push({
                    key: `${c.id}-${type}-${day}`,
                    title: `${code ? `${code} - ` : ''}${c.subject_code}`,
                    subject: c.subject_title,
                    section: c.section,
                    students: c.student_count,
                    room,
                    timeRange: time,
                    sessionType: type,
                    day,
                    startMin: parsed.startMin,
                    endMin: Math.min(parsed.endMin, rangeEnd),
                    color,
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
                                            title={`${b.title} — ${b.subject}\n${b.sessionType} · ${b.timeRange}${b.room ? `\nRoom: ${b.room}` : ''}${b.section ? `\nSection: ${b.section}` : ''}\nStudents: ${b.students}`}
                                            className={`absolute right-0.5 left-0.5 flex flex-col overflow-hidden rounded border px-1 text-[9px] leading-[1.2] font-medium ${
                                                tier === 'one' ? 'justify-center' : 'justify-start py-0.5'
                                            } ${b.color}`}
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
                                                    <div className="truncate opacity-80">{[b.section, b.room].filter(Boolean).join(' · ')}</div>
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

function ScheduleList({ list }: { list: ScheduleClass[] }) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse">
                <thead>
                    <tr className="border-b border-slate-100">
                        <th className={th}>Subject</th>
                        <th className={th}>Section</th>
                        <th className={`${th} text-right`}>Students</th>
                        <th className={th}>Schedule</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {list.map((c) => {
                        const sessions = sessionsOf(c).filter((s) => s.days && s.time);

                        return (
                            <tr key={c.id} className="text-slate-700">
                                <td className={td}>
                                    <span className="block font-medium text-slate-900">{c.subject_code}</span>
                                    <span className="block text-xs text-slate-500">{c.subject_title}</span>
                                </td>
                                <td className={`${td} whitespace-nowrap`}>{c.section ?? '—'}</td>
                                <td className={`${td} text-right tabular-nums`}>{c.student_count}</td>
                                <td className={td}>
                                    {sessions.length === 0
                                        ? '—'
                                        : sessions.map((s) => (
                                              <span key={s.type} className="block whitespace-nowrap">
                                                  <span className="mr-1.5 inline-block w-6 text-xs text-slate-400">{s.label}</span>
                                                  {s.days} {shortRange(s.time ?? '')}
                                                  {s.room ? <span className="text-slate-500"> · {s.room}</span> : null}
                                              </span>
                                          ))}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

function SchedulePanel({ state, onRetry }: { state: ScheduleState | undefined; onRetry: () => void }) {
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
                <p className="text-sm text-red-600">Could not load this instructor's schedule.</p>
                <button type="button" onClick={onRetry} className="text-sm font-medium text-blue-600 hover:text-blue-700">
                    Try again
                </button>
            </div>
        );
    }

    const { term } = state.data;
    const list = state.data.classes;
    const students = list.reduce((sum, c) => sum + c.student_count, 0);
    const showGrid = view === 'grid' && blocks.length > 0;

    const toggleBtn = (on: boolean) => `px-2.5 py-1 text-xs font-medium transition ${on ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`;

    return (
        <div>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-100 px-4 py-2">
                <div className="flex flex-wrap items-baseline gap-x-3">
                    <p className="text-sm font-medium text-slate-900">{term ?? 'No active term'}</p>
                    {term && (
                        <p className="text-xs text-slate-500">
                            {list.length} {list.length === 1 ? 'class' : 'classes'} · {students} {students === 1 ? 'student' : 'students'}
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
                <p className="px-4 py-4 text-sm text-slate-500">No classes assigned this term.</p>
            ) : showGrid ? (
                <ScheduleGrid blocks={blocks} />
            ) : (
                <>
                    {blocks.length === 0 && <p className="border-b border-slate-100 px-4 py-2 text-xs text-slate-500">No schedule has been set for these classes yet.</p>}
                    <ScheduleList list={list} />
                </>
            )}
        </div>
    );
}

function Panel({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode }) {
    const ref = useRef<HTMLElement>(null);

    useEffect(() => {
        ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <section ref={ref} className="mb-5 rounded-xl border border-slate-200 bg-white">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
                <div>
                    <h2 className="font-semibold text-slate-900">{title}</h2>
                    {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
                </div>
                <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                    <X className="h-5 w-5" />
                </button>
            </div>
            <div className="p-5">{children}</div>
        </section>
    );
}

const cellInput =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-[#2f7fe8] focus:ring-2 focus:ring-[#2f7fe8]/20';
const subLabel = 'mb-1 block text-xs text-slate-500';
const editRow = 'bg-slate-50 align-top';
const editFirstCell = 'shadow-[inset_3px_0_0_#2f7fe8]';
const smallPrimary =
    'inline-flex items-center rounded-lg bg-[#2f7fe8] px-3.5 py-2 text-sm font-medium text-white transition hover:bg-[#1f6fd8] disabled:cursor-not-allowed disabled:opacity-60';
const smallGhost =
    'inline-flex items-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50';

function FacultyEditRow({ user, no, onClose }: { user?: Faculty; no: ReactNode; onClose: () => void }) {
    const form = useForm({
        faculty_id: user?.faculty_id ?? '',
        given_name: user?.given_name ?? '',
        middle_initial: user?.middle_initial ?? '',
        last_name: user?.last_name ?? '',
        extension_name: user?.extension_name ?? '',
        name: user?.name ?? '',
        email: user?.email ?? '',
        program: user?.program ?? '',
    });

    const submit = () => {
        const d = form.data;
        const rest = [d.given_name.trim(), formatInitial(d.middle_initial), d.extension_name.trim()].filter(Boolean).join(' ');
        const fullName = [d.last_name.trim(), rest].filter(Boolean).join(', ');

        form.transform((data) => ({ ...data, name: fullName || data.name }));

        const options = { preserveScroll: true, onSuccess: onClose };
        if (user) form.put(route('admin.faculty.update', user.id), options);
        else form.post(route('admin.faculty.store'), options);
    };

    const onKeyDown = (e: ReactKeyboardEvent<HTMLTableRowElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            submit();
        }
        if (e.key === 'Escape') onClose();
    };

    const errors = Object.values(form.errors).filter(Boolean);

    return (
        <>
            <tr onKeyDown={onKeyDown} className={editRow}>
                <td className={`${td} ${editFirstCell} pt-5 text-slate-400`}>{no}</td>
                <td className={td}>
                    <input
                        className={`${cellInput} mt-5 min-w-28`}
                        value={form.data.faculty_id}
                        onChange={(e) => form.setData('faculty_id', e.target.value)}
                        autoFocus
                    />
                </td>
                <td className={td}>
                    <div className="grid min-w-72 grid-cols-2 gap-x-2 gap-y-2.5">
                        <label>
                            <span className={subLabel}>Last name</span>
                            <input className={cellInput} value={form.data.last_name} onChange={(e) => form.setData('last_name', e.target.value)} />
                        </label>
                        <label>
                            <span className={subLabel}>Given name</span>
                            <input className={cellInput} value={form.data.given_name} onChange={(e) => form.setData('given_name', e.target.value)} />
                        </label>
                        <label>
                            <span className={subLabel}>M.I.</span>
                            <input
                                className={cellInput}
                                maxLength={5}
                                value={form.data.middle_initial}
                                onChange={(e) => form.setData('middle_initial', e.target.value)}
                            />
                        </label>
                        <label>
                            <span className={subLabel}>Extension</span>
                            <input
                                className={cellInput}
                                placeholder="Jr., III"
                                value={form.data.extension_name}
                                onChange={(e) => form.setData('extension_name', e.target.value)}
                            />
                        </label>
                    </div>
                </td>
                <td className={td}>
                    <input
                        type="email"
                        className={`${cellInput} mt-5 min-w-52`}
                        value={form.data.email}
                        onChange={(e) => form.setData('email', e.target.value)}
                    />
                </td>
                <td className={td}>
                    <select className={`${cellInput} mt-5`} value={form.data.program} onChange={(e) => form.setData('program', e.target.value)}>
                        <option value="">Both</option>
                        <option value="BSIT">BSIT</option>
                        <option value="BLIS">BLIS</option>
                    </select>
                </td>
                <td className={`${td} pt-8`}>
                    {user ? <span className={user.is_active ? 'text-slate-700' : 'text-slate-400'}>{user.is_active ? 'Active' : 'Inactive'}</span> : '—'}
                </td>
                <td className={`${td} pt-5 text-right`}>
                    <div className="inline-flex gap-1.5">
                        <button type="button" onClick={onClose} className={smallGhost}>
                            Cancel
                        </button>
                        <button type="button" onClick={submit} disabled={form.processing} className={smallPrimary}>
                            {user ? 'Save' : 'Add'}
                        </button>
                    </div>
                </td>
            </tr>
            {(errors.length > 0 || !user) && (
                <tr className="bg-slate-50">
                    <td />
                    <td colSpan={6} className="px-3 pb-3 text-xs">
                        {errors.map((msg, i) => (
                            <p key={i} className="text-red-600">
                                {msg}
                            </p>
                        ))}
                        {!user && errors.length === 0 && (
                            <p className="text-slate-500">A temporary password is generated automatically and emailed to the instructor with their login details.</p>
                        )}
                    </td>
                </tr>
            )}
        </>
    );
}

function ImportDialog({ onClose }: { onClose: () => void }) {
    const form = useForm<{ file: File | null }>({ file: null });
    const inputRef = useRef<HTMLInputElement>(null);
    const [rows, setRows] = useState<PreviewRow[]>([]);
    const [parseError, setParseError] = useState<string | null>(null);
    const [parsing, setParsing] = useState(false);
    const [dragging, setDragging] = useState(false);

    const valid = rows.filter((r) => r.errors.length === 0).length;
    const invalid = rows.length - valid;

    const reset = () => {
        setRows([]);
        setParseError(null);
        form.setData('file', null);
        form.clearErrors();
        if (inputRef.current) inputRef.current.value = '';
    };

    const loadFile = async (file: File | undefined) => {
        if (!file) return;

        reset();
        setParsing(true);

        try {
            const parsed = await parseFacultyFile(file);

            if (parsed.length === 0) {
                setParseError('No instructors were found below the headings.');
            } else {
                setRows(parsed);
                form.setData('file', file);
            }
        } catch (err) {
            setParseError(err instanceof Error ? err.message : 'This file could not be read.');
        } finally {
            setParsing(false);
        }
    };

    const onDrop = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setDragging(false);
        loadFile(e.dataTransfer.files?.[0]);
    };

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post(route('admin.faculty.import'), { forceFormData: true, preserveScroll: true, onSuccess: onClose });
    };

    const previewName = (r: PreviewRow) => {
        const rest = [r.given_name, formatInitial(r.middle_initial), r.extension_name].filter(Boolean).join(' ');
        return [r.last_name, rest].filter(Boolean).join(', ') || '—';
    };

    return (
        <form onSubmit={submit} className="space-y-5">
            <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-600">
                    <span>Start from a template:</span>
                    <button type="button" onClick={() => downloadFacultyXlsxTemplate()} className="inline-flex items-center gap-1.5 font-medium text-blue-600 hover:text-blue-700">
                        <Download className="h-4 w-4" /> Excel
                    </button>
                    <button type="button" onClick={downloadFacultyCsvTemplate} className="inline-flex items-center gap-1.5 font-medium text-blue-600 hover:text-blue-700">
                        <Download className="h-4 w-4" /> CSV
                    </button>
                </div>

                <input ref={inputRef} type="file" accept=".xlsx,.csv" className="hidden" onChange={(e) => loadFile(e.target.files?.[0])} />

                {rows.length === 0 ? (
                    <div
                        onDragOver={(e) => {
                            e.preventDefault();
                            setDragging(true);
                        }}
                        onDragLeave={() => setDragging(false)}
                        onDrop={onDrop}
                        className={`rounded-lg border border-slate-300 px-6 py-10 text-center transition-colors ${dragging ? 'bg-blue-50' : 'bg-slate-50'}`}
                    >
                        <p className="text-sm text-slate-700">{parsing ? 'Reading file…' : 'Drop your filled template here, or'}</p>
                        <button type="button" onClick={() => inputRef.current?.click()} disabled={parsing} className={`${ghostBtn} mt-3`}>
                            Choose file
                        </button>
                        <p className="mt-3 text-xs text-slate-500">Excel (.xlsx) or CSV</p>
                    </div>
                ) : (
                    <>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0 text-sm">
                                <p className="truncate font-medium text-slate-900">{form.data.file?.name}</p>
                                <p className="text-slate-500">
                                    {rows.length} {rows.length === 1 ? 'row' : 'rows'} · <span className="text-emerald-600">{valid} ready</span>
                                    {invalid > 0 && (
                                        <>
                                            {' '}
                                            · <span className="text-red-600">{invalid} with issues (will be skipped)</span>
                                        </>
                                    )}
                                </p>
                            </div>
                            <button type="button" onClick={reset} className={ghostBtn}>
                                Change file
                            </button>
                        </div>

                        <div className="max-h-80 overflow-auto rounded-lg border border-slate-200">
                            <table className="w-full border-collapse text-sm">
                                <thead className="sticky top-0 bg-slate-50">
                                    <tr>
                                        <th className={th}>Row</th>
                                        <th className={th}>Faculty ID</th>
                                        <th className={th}>Name</th>
                                        <th className={th}>Email</th>
                                        <th className={th}>Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {rows.map((r) => (
                                        <tr key={r.line} className={r.errors.length ? 'bg-red-50/60' : ''}>
                                            <td className={`${td} text-slate-500`}>{r.line}</td>
                                            <td className={td}>{r.faculty_id || '—'}</td>
                                            <td className={`${td} font-medium text-slate-900`}>{previewName(r)}</td>
                                            <td className={td}>{r.email || '—'}</td>
                                            <td className={td}>
                                                {r.errors.length === 0 ? (
                                                    <span className="text-emerald-600">Ready</span>
                                                ) : (
                                                    <span className="text-red-600">{r.errors.join(', ')}</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <p className="text-sm text-slate-500">
                            Faculty IDs and emails that already exist in the system are checked when you import and will be skipped.
                        </p>
                    </>
                )}

                {parseError && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{parseError}</p>}
                {form.errors.file && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{form.errors.file}</p>}
            </div>

            <div className="flex justify-end gap-2">
                <button type="button" onClick={onClose} className={ghostBtn}>
                    Cancel
                </button>
                <button type="submit" disabled={form.processing || valid === 0} className={primaryBtn}>
                    {valid > 0 ? `Import ${valid} ${valid === 1 ? 'instructor' : 'instructors'}` : 'Import'}
                </button>
            </div>
        </form>
    );
}

function PasswordRow({ user, no, onClose }: { user: Faculty; no: ReactNode; onClose: () => void }) {
    const form = useForm({ password: '' });

    const submit = () => form.patch(route('admin.faculty.password', user.id), { preserveScroll: true, onSuccess: onClose });

    const onKeyDown = (e: ReactKeyboardEvent<HTMLTableRowElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            submit();
        }
        if (e.key === 'Escape') onClose();
    };

    return (
        <tr onKeyDown={onKeyDown} className="bg-slate-50 align-middle">
            <td className={`${td} ${editFirstCell} text-slate-400`}>{no}</td>
            <td className={td}>{user.faculty_id || '—'}</td>
            <td className={`${td} font-medium text-slate-900`}>{displayName(user)}</td>
            <td className={td} colSpan={3}>
                <input
                    type="text"
                    className={`${cellInput} max-w-xs`}
                    placeholder="New password (at least 8 characters)"
                    value={form.data.password}
                    onChange={(e) => form.setData('password', e.target.value)}
                    autoFocus
                />
                {form.errors.password && <p className="mt-1 text-xs text-red-600">{form.errors.password}</p>}
            </td>
            <td className={`${td} text-right`}>
                <div className="inline-flex gap-1.5">
                    <button type="button" onClick={onClose} className={smallGhost}>
                        Cancel
                    </button>
                    <button type="button" onClick={submit} disabled={form.processing} className={smallPrimary}>
                        Reset
                    </button>
                </div>
            </td>
        </tr>
    );
}

export default function FacultyIndex({ faculty, filters: initial }: Props) {
    const [panel, setPanel] = useState<ModalState>(null);
    const [filters, setFilter] = useFilters('admin.faculty.index', {
        search: initial.search ?? '',
        program: initial.program ?? '',
        status: initial.status ?? '',
    });

    const [openId, setOpenId] = useState<number | null>(null);
    const [schedules, setSchedules] = useState<Record<number, ScheduleState>>({});

    const canViewSchedule = useMemo(() => routeExists('admin.faculty.schedule'), []);

    const close = useCallback(() => setPanel(null), []);
    const hasFilters = Boolean(filters.search || filters.program || filters.status);

    const clearFilters = () => router.get(route('admin.faculty.index'), {}, { preserveState: false, preserveScroll: true });

    const toggle = (u: Faculty) => router.patch(route('admin.faculty.status', u.id), {}, { preserveScroll: true });

    const remove = (u: Faculty) => {
        if (confirm(`Delete ${displayName(u)}? This cannot be undone. To keep their records, deactivate the account instead.`)) {
            router.delete(route('admin.faculty.destroy', u.id), { preserveScroll: true });
        }
    };

    const loadSchedule = async (id: number) => {
        setSchedules((p) => ({ ...p, [id]: { status: 'loading' } }));
        try {
            const res = await fetch(route('admin.faculty.schedule', id), {
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                credentials: 'same-origin',
            });
            if (!res.ok) throw new Error(String(res.status));
            const data: ScheduleResponse = await res.json();
            setSchedules((p) => ({ ...p, [id]: { status: 'ready', data } }));
        } catch {
            setSchedules((p) => ({ ...p, [id]: { status: 'error' } }));
        }
    };

    const toggleSchedule = (u: Faculty) => {
        if (openId === u.id) {
            setOpenId(null);
            return;
        }
        setOpenId(u.id);
        if (schedules[u.id]?.status !== 'ready') loadSchedule(u.id);
    };

    return (
        <AdminLayout>
            <Head title="Faculty Management" />

            <div>
                <PageHeader
                    title="Faculty Management"
                    action={
                        <div className="flex items-center gap-2">
                            <button className={ghostBtn} onClick={() => setPanel({ kind: 'import' })}>
                                <Upload className="h-4 w-4" /> Import
                            </button>
                            <button className={primaryBtn} onClick={() => setPanel({ kind: 'create' })}>
                                <Plus className="h-4 w-4" /> Add faculty
                            </button>
                        </div>
                    }
                />
                <Flash />

                {panel?.kind === 'import' && (
                    <Panel
                        onClose={close}
                        title="Import faculty"
                        subtitle="Each instructor gets an account and a generated password sent to their email."
                    >
                        <ImportDialog onClose={close} />
                    </Panel>
                )}

                <div className="mb-4 flex flex-wrap items-center gap-3">
                    <div className="relative min-w-64 flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            className={`${inputCls} pl-9`}
                            placeholder="Search by name, faculty ID or email"
                            value={filters.search}
                            onChange={(e) => setFilter('search', e.target.value)}
                        />
                    </div>
                    <div className="w-40 shrink-0">
                        <select className={inputCls} value={filters.program} onChange={(e) => setFilter('program', e.target.value)}>
                            <option value="">All programs</option>
                            <option value="BSIT">BSIT</option>
                            <option value="BLIS">BLIS</option>
                        </select>
                    </div>
                    <div className="w-40 shrink-0">
                        <select className={inputCls} value={filters.status} onChange={(e) => setFilter('status', e.target.value)}>
                            <option value="">Any status</option>
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                        </select>
                    </div>
                    {hasFilters && (
                        <button onClick={clearFilters} className="shrink-0 text-sm font-medium text-blue-600 hover:text-blue-700">
                            Clear filters
                        </button>
                    )}
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse">
                            <thead className="border-b border-slate-200 bg-slate-50">
                                <tr>
                                    <th className={`${th} w-12`}>No.</th>
                                    <th className={th}>Faculty ID</th>
                                    <th className={th}>Name</th>
                                    <th className={th}>Email</th>
                                    <th className={th}>Program</th>
                                    <th className={th}>Status</th>
                                    <th className={`${th} text-right`}>Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {panel?.kind === 'create' && <FacultyEditRow no="+" onClose={close} />}
                                {faculty.data.length === 0 && panel?.kind !== 'create' && (
                                    <EmptyRow cols={7}>No faculty match. Import a file or add an instructor to get started.</EmptyRow>
                                )}
                                {faculty.data.map((u, i) => {
                                    const no = (faculty.from ?? 1) + i;

                                    if (panel?.kind === 'edit' && panel.user.id === u.id) {
                                        return <FacultyEditRow key={u.id} user={u} no={no} onClose={close} />;
                                    }
                                    if (panel?.kind === 'password' && panel.user.id === u.id) {
                                        return <PasswordRow key={u.id} user={u} no={no} onClose={close} />;
                                    }

                                    const open = openId === u.id;

                                    return (
                                        <Fragment key={u.id}>
                                            <tr className={open ? 'bg-slate-50' : 'hover:bg-slate-50/60'}>
                                                <td className={`${td} text-slate-400 ${open ? editFirstCell : ''}`}>{no}</td>
                                                <td className={td}>{u.faculty_id || '—'}</td>
                                                <td className={`${td} font-medium text-slate-900`}>{displayName(u)}</td>
                                                <td className={td}>{u.email}</td>
                                                <td className={td}>
                                                    <ProgramBadge program={u.program} />
                                                </td>
                                                <td className={td}>
                                                    <span className={u.is_active ? 'text-slate-700' : 'text-slate-400'}>{u.is_active ? 'Active' : 'Inactive'}</span>
                                                </td>
                                                <td className={`${td} text-right`}>
                                                    <div className="inline-flex gap-0.5">
                                                        {canViewSchedule && (
                                                            <button
                                                                title="View schedule"
                                                                aria-label="View schedule"
                                                                aria-expanded={open}
                                                                aria-controls={`faculty-schedule-${u.id}`}
                                                                onClick={() => toggleSchedule(u)}
                                                                className={`${actionBtn} ${open ? 'bg-slate-100 text-slate-800' : ''}`}
                                                            >
                                                                <CalendarDays className="h-4 w-4" />
                                                            </button>
                                                        )}
                                                        <button title="Edit" aria-label="Edit" onClick={() => setPanel({ kind: 'edit', user: u })} className={actionBtn}>
                                                            <Pencil className="h-4 w-4" />
                                                        </button>
                                                        <button
                                                            title="Reset password"
                                                            aria-label="Reset password"
                                                            onClick={() => setPanel({ kind: 'password', user: u })}
                                                            className={actionBtn}
                                                        >
                                                            <KeyRound className="h-4 w-4" />
                                                        </button>
                                                        <button
                                                            title={u.is_active ? 'Deactivate' : 'Activate'}
                                                            aria-label={u.is_active ? 'Deactivate' : 'Activate'}
                                                            onClick={() => toggle(u)}
                                                            className={actionBtn}
                                                        >
                                                            <Power className="h-4 w-4" />
                                                        </button>
                                                        <button
                                                            title="Delete"
                                                            aria-label="Delete"
                                                            onClick={() => remove(u)}
                                                            className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>

                                            {open && (
                                                <tr id={`faculty-schedule-${u.id}`}>
                                                    <td colSpan={7} className="bg-slate-50 px-3 pb-4 pt-1">
                                                        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                                                            <SchedulePanel state={schedules[u.id]} onRetry={() => loadSchedule(u.id)} />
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
                    <Pagination meta={faculty} noun="instructors" />
                </div>
            </div>
        </AdminLayout>
    );
}