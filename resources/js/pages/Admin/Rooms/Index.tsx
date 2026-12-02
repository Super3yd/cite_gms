import { Field, Flash, PageHeader, digitsOnly, ghostBtn, inputCls, primaryBtn } from '@/components/admin/ui';
import {
    AdminBuilding,
    AdminRoom,
    DAY_SHORT,
    DAYS,
    dayCodeOf,
    durationOf,
    formatMinutes,
    getStatus,
    isBookable,
    LECTURE_MINUTES,
    minutesOf,
    overlaps,
    RoomSession,
    RoomStatus,
    sessionRange,
    statusText,
    statusTone,
    timeOptions,
    TONE_TEXT,
    TYPE_LABEL,
    useNow,
    who,
    type Tone,
} from '@/components/rooms/rooms';
import AdminLayout from '@/layouts/admin-layout';
import { Head, Link, useForm } from '@inertiajs/react';
import { Clock, Plus, Search, X } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';

declare const route: (name: string, params?: unknown, absolute?: boolean) => string;

interface Props {
    buildings: AdminBuilding[];
    buildingNames: string[];
    sessions: RoomSession[];
    openMinutes: number;
    closeMinutes: number;
    hasTerm: boolean;
}

type TypeFilter = 'all' | 'lecture' | 'lab';

interface Win {
    from: number;
    to: number;
}

interface RoomView {
    room: AdminRoom;
    daySessions: RoomSession[];
    win: Win | null;
    fits: boolean;
    conflicts: RoomSession[];
    status: RoomStatus | null;
    free: boolean;
}

interface TileInfo {
    tone: Tone;
    headline?: string;
    tag?: string;
    session?: RoomSession;
    note?: string;
    list?: RoomSession[];
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function describe(view: RoomView, isToday: boolean, nowMin: number): TileInfo {
    const { room, daySessions, conflicts, win, fits, status } = view;

    if (!room.is_active) {
        return { tone: 'slate', headline: 'Unavailable for scheduling' };
    }

    if (win) {
        if (!fits) {
            const hours = durationOf(room.type) / 60;
            return {
                tone: 'slate',
                headline: `Closes before ${formatMinutes(win.to)}`,
                note: `A ${hours}-hour ${room.type === 'lab' ? 'lab' : 'lecture'} won't fit`,
            };
        }

        if (conflicts.length > 0) {
            const first = conflicts[0];
            return {
                tone: 'rose',
                headline: `Taken ${formatMinutes(first.start)} – ${formatMinutes(first.end)}`,
                session: first,
                note: conflicts.length > 1 ? `+${conflicts.length - 1} more in this window` : undefined,
            };
        }

        const next = daySessions.find((s) => s.start >= win.to);
        return {
            tone: 'emerald',
            headline: `Free ${formatMinutes(win.from)} – ${formatMinutes(win.to)}`,
            tag: next ? 'Next' : undefined,
            session: next,
        };
    }

    if (isToday && status) {
        const tone = statusTone(status);

        if (status.kind === 'occupied') {
            return { tone, headline: statusText(status, daySessions.length), tag: 'Now', session: status.session };
        }

        if (status.kind === 'free') {
            if (daySessions.length === 0) return { tone, headline: 'Free all day' };

            const next = daySessions.find((s) => s.start > nowMin);
            return {
                tone,
                headline: statusText(status, daySessions.length),
                tag: next ? 'Next' : undefined,
                session: next,
                note: next ? undefined : 'No more classes today',
            };
        }

        return {
            tone,
            headline: statusText(status, daySessions.length),
            note: daySessions.length > 0 ? `${plural(daySessions.length, 'class', 'classes')} scheduled` : undefined,
        };
    }

    if (daySessions.length === 0) {
        return { tone: 'emerald', headline: 'Free all day' };
    }

    return {
        tone: 'slate',
        headline: `${formatMinutes(daySessions[0].start)} – ${formatMinutes(daySessions[daySessions.length - 1].end)}`,
        list: daySessions,
    };
}

function RoomTile({ view, isToday, nowMin }: { view: RoomView; isToday: boolean; nowMin: number }) {
    const { room } = view;
    const info = describe(view, isToday, nowMin);
    const { session } = info;
    const hasDetail = Boolean(session || info.list || info.note);

    return (
        <Link
            href={route('admin.rooms.show', room.id)}
            className={`flex h-full min-h-[84px] flex-col rounded-lg border border-slate-200 p-3.5 transition hover:border-blue-300 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none ${
                room.is_active ? 'bg-white' : 'bg-slate-50'
            }`}
        >
            <div className="flex items-baseline justify-between gap-2">
                <p className="truncate text-sm font-semibold text-slate-900">{room.name}</p>
                <p className="shrink-0 text-xs text-slate-400">{TYPE_LABEL[room.type]}</p>
            </div>

            {info.headline && <p className={`mt-1.5 text-sm font-medium ${TONE_TEXT[info.tone]}`}>{info.headline}</p>}

            {hasDetail && (
                <div className="mt-3 space-y-0.5 border-t border-slate-100 pt-3 text-xs">
                    {session && (
                        <>
                            <p className="truncate font-medium text-slate-800">
                                {info.tag && <span className="mr-1.5 font-normal text-slate-400">{info.tag}</span>}
                                {session.subjectCode} — {session.subject}
                            </p>
                            <p className="truncate text-slate-600">{[session.section, session.classCode].filter(Boolean).join(' · ')}</p>
                            <p className="truncate text-slate-500">
                                {session.type} · {sessionRange(session)}
                            </p>
                            <p className="truncate text-slate-500">{who(session)}</p>
                        </>
                    )}

                    {info.list && (
                        <>
                            {info.list.slice(0, 3).map((s, i) => (
                                <p key={`${s.start}-${i}`} className="flex gap-2 text-slate-600">
                                    <span className="shrink-0 text-slate-400 tabular-nums">{formatMinutes(s.start)}</span>
                                    <span className="truncate">
                                        {s.subjectCode} · {s.section}
                                    </span>
                                </p>
                            ))}
                            {info.list.length > 3 && <p className="text-slate-400">+{info.list.length - 3} more</p>}
                        </>
                    )}

                    {info.note && <p className="text-slate-500">{info.note}</p>}
                </div>
            )}
        </Link>
    );
}

function StatCard({ value, label, valueCls = 'text-slate-900' }: { value: number; label: string; valueCls?: string }) {
    return (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="truncate text-xs text-slate-500">{label}</p>
            <p className={`mt-1 text-2xl font-semibold tabular-nums ${valueCls}`}>{value}</p>
        </div>
    );
}

function ClockCard({ now }: { now: Date }) {
    return (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs text-slate-500">
                    {now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                </p>
                <Clock className="h-4 w-4 shrink-0 text-slate-400" />
            </div>
            <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
                {now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
            </p>
        </div>
    );
}

/** Full-width inline card for adding a room (no popup). */
function AddRoomCard({ buildingNames, onClose }: { buildingNames: string[]; onClose: () => void }) {
    const buildings = buildingNames.length > 0 ? buildingNames : ['TEC Building', 'RW Building'];
    const ref = useRef<HTMLFormElement>(null);

    const form = useForm<{
        name: string;
        building: string;
        floor: string;
        type: string;
        capacity: string;
        is_active: boolean;
    }>({
        name: '',
        building: buildings[0],
        floor: '',
        type: 'lecture',
        capacity: '40',
        is_active: true,
    });

    useEffect(() => {
        ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, []);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post(route('admin.rooms.store'), { preserveScroll: true, onSuccess: onClose });
    };

    return (
        <form ref={ref} onSubmit={submit} className="mb-6 rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <h2 className="font-semibold text-slate-900">Add room</h2>
                <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                    <X className="h-5 w-5" />
                </button>
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-6">
                <div className="lg:col-span-2">
                    <Field label="Room name" error={form.errors.name}>
                        <input
                            className={inputCls}
                            placeholder="e.g. TEC 401"
                            value={form.data.name}
                            onChange={(e) => form.setData('name', e.target.value)}
                            autoFocus
                        />
                    </Field>
                </div>
                <Field label="Building" error={form.errors.building}>
                    <select className={inputCls} value={form.data.building} onChange={(e) => form.setData('building', e.target.value)}>
                        {buildings.map((b) => (
                            <option key={b} value={b}>
                                {b}
                            </option>
                        ))}
                    </select>
                </Field>
                <Field label="Floor" error={form.errors.floor}>
                    <input
                        className={inputCls}
                        inputMode="numeric"
                        placeholder="e.g. 4"
                        value={form.data.floor}
                        onChange={(e) => form.setData('floor', digitsOnly(e.target.value))}
                    />
                </Field>
                <Field label="Type" error={form.errors.type}>
                    <select className={inputCls} value={form.data.type} onChange={(e) => form.setData('type', e.target.value)}>
                        <option value="lecture">Lecture</option>
                        <option value="lab">Laboratory</option>
                    </select>
                </Field>
                <Field label="Capacity" error={form.errors.capacity}>
                    <input
                        className={inputCls}
                        inputMode="numeric"
                        value={form.data.capacity}
                        onChange={(e) => form.setData('capacity', digitsOnly(e.target.value))}
                    />
                </Field>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-4">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                    <input
                        type="checkbox"
                        checked={form.data.is_active}
                        onChange={(e) => form.setData('is_active', e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    Available for scheduling
                </label>
                <div className="flex gap-2">
                    <button type="button" onClick={onClose} className={ghostBtn}>
                        Cancel
                    </button>
                    <button type="submit" disabled={form.processing} className={primaryBtn}>
                        Add room
                    </button>
                </div>
            </div>
        </form>
    );
}

export default function RoomsIndex({ buildings, buildingNames, sessions, openMinutes, closeMinutes, hasTerm }: Props) {
    const now = useNow();
    const todayCode = dayCodeOf(now);
    const nowMin = minutesOf(now);

    const [dayCode, setDayCode] = useState<string>(todayCode);
    const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
    const [availableOnly, setAvailableOnly] = useState(false);
    const [from, setFrom] = useState<number | null>(null);
    const [search, setSearch] = useState('');
    const [adding, setAdding] = useState(false);

    const closeAdd = useCallback(() => setAdding(false), []);

    const isToday = dayCode === todayCode;

    const startOptions = useMemo(() => timeOptions(openMinutes, closeMinutes - LECTURE_MINUTES), [openMinutes, closeMinutes]);

    const resetFilters = () => {
        setTypeFilter('all');
        setAvailableOnly(false);
        setFrom(null);
        setSearch('');
    };

    const byRoom = useMemo(() => {
        const map = new Map<string, RoomSession[]>();
        sessions.forEach((s) => {
            const list = map.get(s.room) ?? [];
            list.push(s);
            map.set(s.room, list);
        });
        return map;
    }, [sessions]);

    const viewOf = (room: AdminRoom): RoomView => {
        const daySessions = room.code
            ? (byRoom.get(room.code) ?? []).filter((s) => s.day === dayCode).sort((a, b) => a.start - b.start)
            : [];

        const win: Win | null = from !== null ? { from, to: from + durationOf(room.type) } : null;
        const fits = !win || win.to <= closeMinutes;
        const conflicts = win && fits ? daySessions.filter((s) => overlaps(s, win.from, win.to)) : [];
        const status = isToday && room.code ? getStatus(daySessions, nowMin, openMinutes, closeMinutes) : null;

        const free = !room.is_active ? false : win ? fits && conflicts.length === 0 : status ? status.kind === 'free' : daySessions.length === 0;

        return { room, daySessions, win, fits, conflicts, status, free };
    };

    const visible = (v: RoomView): boolean => {
        if (typeFilter !== 'all' && v.room.type !== typeFilter) return false;
        if (availableOnly && !v.free) return false;

        const q = search.trim().toLowerCase();
        if (q && !v.room.name.toLowerCase().includes(q)) return false;

        return true;
    };

    const buildingData = buildings.map((b) => ({
        building: b,
        floors: b.floors.map((f) => ({ floor: f, views: f.rooms.filter(isBookable).map(viewOf) })),
    }));

    const allViews = buildingData.flatMap((b) => b.floors.flatMap((f) => f.views));
    const activeViews = allViews.filter((v) => v.room.is_active);
    const unavailableCount = allViews.length - activeViews.length;

    const buildingViews = buildingData
        .map((b) => {
            const views = b.floors.flatMap((f) => f.views);

            return {
                building: b.building,
                roomCount: views.length,
                floors: b.floors.map((f) => ({ floor: f.floor, views: f.views.filter(visible) })).filter((f) => f.views.length > 0),
            };
        })
        .filter((b) => b.floors.length > 0);

    const freeCount = activeViews.filter((v) => v.free).length;
    const busyCount = activeViews.filter((v) =>
        from !== null ? v.fits && !v.free : v.status ? v.status.kind === 'occupied' : v.daySessions.length > 0,
    ).length;

    const freeLabel = from !== null ? 'Free at that time' : isToday ? 'Available now' : 'No classes';
    const busyLabel = from !== null ? 'Taken at that time' : isToday ? 'In use now' : 'With classes';
    const totalLabel = unavailableCount > 0 ? `Total rooms (${unavailableCount} unavailable)` : 'Total rooms';

    const filtersActive = typeFilter !== 'all' || availableOnly || from !== null || search.trim() !== '';

    return (
        <AdminLayout>
            <Head title="Rooms" />

            <PageHeader
                title="Rooms"
               
                action={
                    <button className={primaryBtn} onClick={() => setAdding(true)}>
                        <Plus className="h-4 w-4" /> Add room
                    </button>
                }
            />
            <Flash />

            {adding && <AddRoomCard buildingNames={buildingNames} onClose={closeAdd} />}

            {!hasTerm && (
                <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
                    There is no active term right now, so no class schedules are loaded.
                </div>
            )}

            <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
                <ClockCard now={now} />
                <StatCard value={freeCount} label={freeLabel} valueCls="text-emerald-600" />
                <StatCard value={busyCount} label={busyLabel} valueCls="text-rose-600" />
                <StatCard value={allViews.length} label={totalLabel} />
            </div>

            <div className="mb-4 flex flex-wrap gap-1 border-b border-slate-200">
                {DAYS.map((d) => {
                    const selected = dayCode === d;

                    return (
                        <button
                            key={d}
                            type="button"
                            onClick={() => setDayCode(d)}
                            className={`-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition ${
                                selected ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                            }`}
                        >
                            {DAY_SHORT[d]}
                            {d === todayCode && <span title="Today" className="h-1.5 w-1.5 rounded-full bg-blue-500" />}
                        </button>
                    );
                })}
            </div>

            <div className="mb-6 flex flex-wrap items-center gap-3">
                <div className="w-48 shrink-0">
                    <select
                        value={from ?? ''}
                        onChange={(e) => setFrom(e.target.value === '' ? null : Number(e.target.value))}
                        title="Lectures are checked for 2 hours, laboratories for 3 hours"
                        className={inputCls}
                    >
                        <option value="">Any start time</option>
                        {startOptions.map((m) => (
                            <option key={m} value={m}>
                                Starting at {formatMinutes(m)}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="w-40 shrink-0">
                    <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as TypeFilter)} className={inputCls}>
                        <option value="all">All room types</option>
                        <option value="lecture">Lecture rooms</option>
                        <option value="lab">Laboratories</option>
                    </select>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                    <input
                        type="checkbox"
                        checked={availableOnly}
                        onChange={(e) => setAvailableOnly(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    Available only
                </label>

                {filtersActive && (
                    <button type="button" onClick={resetFilters} className="text-sm font-medium text-blue-600 hover:text-blue-700">
                        Clear filters
                    </button>
                )}

                <div className="relative ml-auto w-full min-w-56 sm:w-64">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search room" className={`${inputCls} pl-9`} />
                </div>
            </div>

            {buildingViews.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
                    <p className="text-sm text-slate-500">{filtersActive ? 'No rooms match these filters.' : 'No rooms yet. Add the first room.'}</p>
                </div>
            ) : (
                <div className="space-y-6">
                    {buildingViews.map(({ building, floors, roomCount }) => (
                        <section key={building.key} className="rounded-xl border border-slate-200 bg-white">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-slate-200 px-5 py-4">
                                <h2 className="font-semibold text-slate-900">{building.name}</h2>
                                <p className="text-sm text-slate-500">{plural(roomCount, 'room', 'rooms')}</p>
                            </div>

                            <div className="space-y-5 p-5">
                                {floors.map(({ floor, views }) => (
                                    <div key={floor.level + floor.label}>
                                        <h3 className="mb-2.5 text-sm font-medium text-slate-500">{floor.level ? `Floor ${floor.level}` : 'Other rooms'}</h3>

                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                                            {views.map((v) => (
                                                <RoomTile key={v.room.id} view={v} isToday={isToday} nowMin={nowMin} />
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    ))}
                </div>
            )}
        </AdminLayout>
    );
}