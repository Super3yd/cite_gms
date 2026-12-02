import { useMemo, useState } from 'react';
import { DAY_FULL, DAYS, dayCodeOf, formatMinutes, minutesOf, RoomSession, sessionRange, useNow, who } from './rooms';

interface Props {
    sessions: RoomSession[];
    openMinutes: number;
    closeMinutes: number;
}

const STEP = 30;
const ROW_HEIGHT = 16;
const TIME_COL_WIDTH = 68;
const RIGHT_EDGE_DAYS = new Set(['S', 'SU']);

const COLORS = [
    'bg-blue-600 border-blue-400 text-white',
    'bg-teal-600 border-teal-400 text-white',
    'bg-amber-600 border-amber-500 text-white',
    'bg-violet-600 border-violet-400 text-white',
    'bg-emerald-600 border-emerald-400 text-white',
    'bg-cyan-600 border-cyan-400 text-white',
    'bg-orange-600 border-orange-400 text-white',
    'bg-indigo-600 border-indigo-400 text-white',
];

const colorKeyFor = (subjectCode: string) => subjectCode.replace(/L$/i, '');

export default function RoomScheduleGrid({ sessions, openMinutes, closeMinutes }: Props) {
    const now = useNow(60_000);
    const todayCode = dayCodeOf(now);
    const nowMin = minutesOf(now);
    const [hoveredKey, setHoveredKey] = useState<string | null>(null);

    const totalRows = Math.max(1, Math.ceil((closeMinutes - openMinutes) / STEP));
    const columnHeight = totalRows * ROW_HEIGHT;
    const gridTemplateColumns = `${TIME_COL_WIDTH}px repeat(7, 1fr)`;

    const colorMap = useMemo(() => {
        const map = new Map<string, string>();
        sessions.forEach((s) => {
            const key = colorKeyFor(s.subjectCode);
            if (!map.has(key)) map.set(key, COLORS[map.size % COLORS.length]);
        });
        return map;
    }, [sessions]);

    const byDay = useMemo(() => {
        const map = new Map<string, RoomSession[]>();
        DAYS.forEach((d) => map.set(d, []));
        sessions.forEach((s) => map.get(s.day)?.push(s));
        return map;
    }, [sessions]);

    const hourMarks: { label: string; top: number; align: 'below' | 'center' | 'above' }[] = [];
    for (let i = 0; i < totalRows; i++) {
        const minutes = openMinutes + i * STEP;
        if (i === 0 || minutes % 60 === 0) {
            hourMarks.push({ label: formatMinutes(minutes), top: i * ROW_HEIGHT, align: i === 0 ? 'below' : 'center' });
        }
    }
    hourMarks.push({ label: formatMinutes(closeMinutes), top: columnHeight, align: 'above' });

    const nowTop = nowMin >= openMinutes && nowMin <= closeMinutes ? ((nowMin - openMinutes) / STEP) * ROW_HEIGHT : null;

    return (
        <div className="w-full rounded-lg border border-slate-300 bg-white">
            <div className="grid divide-x divide-slate-300 rounded-t-lg border-b-2 border-slate-300" style={{ gridTemplateColumns }}>
                <div />
                {DAYS.map((day) => (
                    <div
                        key={day}
                        className={`px-1 py-1.5 text-center text-[10px] font-bold tracking-wide uppercase ${
                            day === todayCode ? 'bg-blue-50 text-blue-700' : 'text-slate-700'
                        }`}
                    >
                        {DAY_FULL[day]}
                    </div>
                ))}
            </div>

            <div className="relative grid divide-x divide-slate-300" style={{ gridTemplateColumns }}>
                <div className="relative" style={{ height: columnHeight }}>
                    {hourMarks.map((mark) => {
                        const base = 'absolute right-0 pr-2 text-[9px] leading-none font-semibold text-slate-600';

                        if (mark.align === 'below') {
                            return (
                                <div key={mark.label + mark.top} className={base} style={{ top: 0 }}>
                                    {mark.label}
                                </div>
                            );
                        }

                        if (mark.align === 'above') {
                            return (
                                <div key={mark.label + mark.top} className={base} style={{ bottom: 0 }}>
                                    {mark.label}
                                </div>
                            );
                        }

                        return (
                            <div key={mark.label + mark.top} className={`${base} -translate-y-1/2`} style={{ top: mark.top }}>
                                {mark.label}
                            </div>
                        );
                    })}
                </div>

                {DAYS.map((day) => {
                    const isToday = day === todayCode;
                    const tooltipOnLeft = RIGHT_EDGE_DAYS.has(day);

                    return (
                        <div key={day} className={isToday ? 'relative bg-blue-50/40' : 'relative'} style={{ height: columnHeight }}>
                            {Array.from({ length: totalRows }).map((_, i) => {
                                const onHour = (openMinutes + (i + 1) * STEP) % 60 === 0;

                                return (
                                    <div
                                        key={i}
                                        className={`border-b ${onHour ? 'border-slate-200' : 'border-slate-100'}`}
                                        style={{ height: ROW_HEIGHT }}
                                    />
                                );
                            })}

                            {(byDay.get(day) ?? []).map((s, i) => {
                                const start = Math.max(s.start, openMinutes);
                                const end = Math.min(s.end, closeMinutes);
                                if (end <= start) return null;

                                const key = `${day}-${s.start}-${i}`;
                                const top = ((start - openMinutes) / STEP) * ROW_HEIGHT;
                                const height = ((end - start) / STEP) * ROW_HEIGHT;
                                const color = colorMap.get(colorKeyFor(s.subjectCode)) ?? COLORS[0];

                                return (
                                    <div
                                        key={key}
                                        className="absolute right-0.5 left-0.5"
                                        style={{ top, height }}
                                        onMouseEnter={() => setHoveredKey(key)}
                                        onMouseLeave={() => setHoveredKey((h) => (h === key ? null : h))}
                                    >
                                        <div className={`h-full overflow-hidden rounded border px-1.5 py-0.5 text-[10px] leading-tight shadow-sm ${color}`}>
                                            <div className="truncate text-[9px] font-semibold opacity-90">{sessionRange(s)}</div>
                                            <div className="truncate font-bold">{s.subjectCode}</div>
                                            <div className="truncate opacity-90">{s.section}</div>
                                            <div className="truncate opacity-80">{who(s)}</div>
                                        </div>

                                        {hoveredKey === key && (
                                            <div
                                                className={`absolute top-0 z-30 w-56 rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-lg ${
                                                    tooltipOnLeft ? 'right-full mr-2' : 'left-full ml-2'
                                                }`}
                                            >
                                                <p className="mb-1 text-sm font-bold text-slate-900">
                                                    {s.subjectCode} — {s.subject}
                                                </p>
                                                <div className="space-y-0.5 text-slate-600">
                                                    <p>
                                                        <span className="font-semibold text-slate-500">Section:</span> {s.section}
                                                    </p>
                                                    {s.classCode && (
                                                        <p>
                                                            <span className="font-semibold text-slate-500">Class code:</span> {s.classCode}
                                                        </p>
                                                    )}
                                                    <p>
                                                        <span className="font-semibold text-slate-500">Type:</span> {s.type}
                                                    </p>
                                                    <p>
                                                        <span className="font-semibold text-slate-500">Time:</span> {sessionRange(s)}
                                                    </p>
                                                    <p>
                                                        <span className="font-semibold text-slate-500">Day:</span> {DAY_FULL[s.day]}
                                                    </p>
                                                    <p>
                                                        <span className="font-semibold text-slate-500">Instructor:</span> {who(s)}
                                                    </p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    );
                })}

                {nowTop !== null && (
                    <div className="pointer-events-none absolute z-20 flex items-center" style={{ top: nowTop, left: TIME_COL_WIDTH, right: 0 }}>
                        <div className="h-2.5 w-2.5 -translate-x-1 rounded-full bg-red-500 shadow" />
                        <div className="h-[2px] flex-1 bg-red-500" />
                    </div>
                )}
            </div>
        </div>
    );
}