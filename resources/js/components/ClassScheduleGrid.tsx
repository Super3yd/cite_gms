import { Link } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';

interface ClassRecordRow {
    id: number;
    subject: string;
    subjectCode: string;
    section: string;
    studentCount: number;
    color?: string | null;
    lectureCode: string | null;
    lectureDays: string | null;
    lectureTime: string | null;
    lectureRoom: string | null;
    labCode: string | null;
    labDays: string | null;
    labTime: string | null;
    labRoom: string | null;
}

interface Props {
    classRecords: ClassRecordRow[];
}

const DAY_LABELS: Record<string, string> = {
    M: 'Monday',
    T: 'Tuesday',
    W: 'Wednesday',
    TH: 'Thursday',
    F: 'Friday',
    S: 'Saturday',
    SU: 'Sunday',
};

const DAYS = ['M', 'T', 'W', 'TH', 'F', 'S', 'SU'];

const RIGHT_EDGE_DAYS = new Set(['S', 'SU']);

const JS_DAY_TO_CODE: Record<number, string> = {
    0: 'SU',
    1: 'M',
    2: 'T',
    3: 'W',
    4: 'TH',
    5: 'F',
    6: 'S',
};

const START_HOUR = 7;
const END_HOUR = 20;
const MIN_ROW_HEIGHT = 16;
const TOTAL_ROWS = (END_HOUR - START_HOUR) * 2;
const TIME_COL_WIDTH = 68;

// Automatic palette, used when a class has no custom color.
// Keep it, its order and colorFor() identical to the course cards page.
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
    'bg-pink-600 border-pink-400 text-white',
    'bg-purple-600 border-purple-400 text-white',
    'bg-green-700 border-green-500 text-white',
    'bg-slate-600 border-slate-400 text-white',
];

const HEX_REGEX = /^#[0-9A-Fa-f]{6}$/;

function colorKeyFor(subjectCode: string): string {
    return subjectCode.replace(/L$/i, '').toUpperCase();
}

function colorFor(subjectCode: string): string {
    const key = colorKeyFor(subjectCode);
    let hash = 0;

    for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;

    return COLORS[hash % COLORS.length];
}

// Dark text on light custom colors, white text on dark ones.
function readableText(hex: string): string {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    return luminance > 0.6 ? '#0F172A' : '#FFFFFF';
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
    if (startMin === null || endMin === null) return null;
    return { startMin, endMin };
}

function shortRange(range: string): string {
    const [a, b] = range.split('-').map((s) => s.trim());
    if (!a || !b) return range;
    return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)}–${b}` : `${a}–${b}`;
}

interface Block {
    classId: number;
    subject: string;
    subjectCode: string;
    classCode: string | null;
    section: string;
    studentCount: number;
    room: string | null;
    timeRange: string;
    sessionType: 'Lecture' | 'Lab';
    day: string;
    startMin: number;
    endMin: number;
    color: string;
    customColor: string | null;
}

function dayCodes(days: string): string[] {
    return (days.match(/su|th|m|t|w|f|s/gi) ?? []).map((d) => d.toUpperCase());
}

function buildBlocks(classRecords: ClassRecordRow[]): Block[] {
    const blocks: Block[] = [];
    const rangeStartMin = START_HOUR * 60;
    const rangeEndMin = END_HOUR * 60;

    classRecords.forEach((cr) => {
        const color = colorFor(cr.subjectCode);
        const customColor = cr.color && HEX_REGEX.test(cr.color) ? cr.color : null;

        const sessions: {
            days: string | null;
            time: string | null;
            room: string | null;
            code: string | null;
            type: 'Lecture' | 'Lab';
        }[] = [
            { days: cr.lectureDays, time: cr.lectureTime, room: cr.lectureRoom, code: cr.lectureCode, type: 'Lecture' },
            { days: cr.labDays, time: cr.labTime, room: cr.labRoom, code: cr.labCode, type: 'Lab' },
        ];

        sessions.forEach(({ days, time, room, code, type }) => {
            if (!days || !time) return;
            const parsed = parseRange(time);
            if (!parsed) return;

            const { startMin, endMin } = parsed;

            if (startMin < rangeStartMin || startMin >= rangeEndMin) return;

            dayCodes(days).forEach((day) => {
                blocks.push({
                    classId: cr.id,
                    subject: cr.subject,
                    subjectCode: cr.subjectCode,
                    classCode: code,
                    section: cr.section,
                    studentCount: cr.studentCount,
                    room,
                    timeRange: time,
                    sessionType: type,
                    day,
                    startMin,
                    endMin,
                    color,
                    customColor,
                });
            });
        });
    });

    return blocks;
}

function useNowLine() {
    const [minutesSinceStart, setMinutesSinceStart] = useState<number | null>(null);
    const [todayCode, setTodayCode] = useState<string | null>(null);

    useEffect(() => {
        const update = () => {
            const now = new Date();
            const mins = now.getHours() * 60 + now.getMinutes();
            const startMin = START_HOUR * 60;
            const endMin = END_HOUR * 60;
            setMinutesSinceStart(mins >= startMin && mins <= endMin ? mins - startMin : null);
            setTodayCode(JS_DAY_TO_CODE[now.getDay()]);
        };
        update();
        const interval = setInterval(update, 60_000);
        return () => clearInterval(interval);
    }, []);

    return { minutesSinceStart, todayCode };
}

export default function ClassScheduleGrid({ classRecords }: Props) {
    const blocks = useMemo(() => buildBlocks(classRecords), [classRecords]);
    const { minutesSinceStart, todayCode } = useNowLine();
    const [hoveredKey, setHoveredKey] = useState<string | null>(null);
    const [rowHeight, setRowHeight] = useState(MIN_ROW_HEIGHT);
    const bodyRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const el = bodyRef.current;
        if (!el) return;

        const update = () => setRowHeight(Math.max(MIN_ROW_HEIGHT, el.clientHeight / TOTAL_ROWS));

        update();
        const observer = new ResizeObserver(update);
        observer.observe(el);

        return () => observer.disconnect();
    }, []);

    const columnHeight = TOTAL_ROWS * rowHeight;

    const hourMarks: { label: string; top: number; align: 'center' | 'below' | 'above' }[] = [];
    for (let i = 0; i < TOTAL_ROWS; i += 2) {
        const totalMin = START_HOUR * 60 + i * 30;
        const hour24 = Math.floor(totalMin / 60);
        let hour12 = hour24 % 12;
        if (hour12 === 0) hour12 = 12;
        const meridiem = hour24 >= 12 ? 'PM' : 'AM';
        hourMarks.push({ label: `${hour12}:00 ${meridiem}`, top: i * rowHeight, align: i === 0 ? 'below' : 'center' });
    }
    const endHour12 = END_HOUR % 12 === 0 ? 12 : END_HOUR % 12;
    const endMeridiem = END_HOUR >= 12 ? 'PM' : 'AM';
    hourMarks.push({ label: `${endHour12}:00 ${endMeridiem}`, top: columnHeight, align: 'above' });

    const nowLineTop = minutesSinceStart !== null ? (minutesSinceStart / 30) * rowHeight : null;

    const gridTemplateColumns = `${TIME_COL_WIDTH}px repeat(7, 1fr)`;

    return (
        <div className="relative min-h-[450px] w-full flex-1">
            <div className="absolute inset-0 flex flex-col rounded-lg border border-slate-300 bg-white">
                <div className="grid shrink-0 divide-x divide-slate-300 rounded-t-lg border-b-2 border-slate-300" style={{ gridTemplateColumns }}>
                    <div />
                    {DAYS.map((day) => {
                        const isToday = day === todayCode;
                        return (
                            <div
                                key={day}
                                className={
                                    isToday
                                        ? 'bg-blue-50 px-1 py-1.5 text-center text-[10px] font-bold tracking-wide text-blue-700 uppercase'
                                        : 'px-1 py-1.5 text-center text-[10px] font-bold tracking-wide text-slate-700 uppercase'
                                }
                            >
                                {DAY_LABELS[day] ?? day}
                            </div>
                        );
                    })}
                </div>

                <div ref={bodyRef} className="relative grid min-h-0 flex-1 divide-x divide-slate-300" style={{ gridTemplateColumns }}>
                    <div className="relative" style={{ height: columnHeight }}>
                        {hourMarks.map((mark) => {
                            const baseClass = 'absolute right-0 pr-2 text-[9px] leading-none font-semibold text-slate-600';
                            if (mark.align === 'below') {
                                return (
                                    <div key={mark.label + mark.top} className={baseClass} style={{ top: 0 }}>
                                        {mark.label}
                                    </div>
                                );
                            }
                            if (mark.align === 'above') {
                                return (
                                    <div key={mark.label + mark.top} className={baseClass} style={{ bottom: 0 }}>
                                        {mark.label}
                                    </div>
                                );
                            }
                            return (
                                <div key={mark.label + mark.top} className={`${baseClass} -translate-y-1/2`} style={{ top: mark.top }}>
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
                                {Array.from({ length: TOTAL_ROWS }).map((_, i) => (
                                    <div key={i} className="border-b border-slate-200" style={{ height: rowHeight }} />
                                ))}

                                {blocks
                                    .filter((b) => b.day === day)
                                    .map((b, i) => {
                                        const key = `${b.classId}-${b.sessionType}-${day}-${i}`;
                                        const isHovered = hoveredKey === key;
                                        const top = ((b.startMin - START_HOUR * 60) / 30) * rowHeight;
                                        const height = ((b.endMin - b.startMin) / 30) * rowHeight;
                                        const tier = height < 22 ? 'one' : height < 46 ? 'two' : 'three';
                                        const tooltipOnTop = top > columnHeight / 2;
                                        const title = `${b.classCode ? `${b.classCode} - ` : ''}${b.subjectCode}`;

                                        return (
                                            <div
                                                key={key}
                                                className="absolute right-0.5 left-0.5"
                                                style={{ top, height }}
                                                onMouseEnter={() => setHoveredKey(key)}
                                                onMouseLeave={() => setHoveredKey((h) => (h === key ? null : h))}
                                            >
                                                <Link
                                                    href={route('instructor.classes.show', b.classId)}
                                                    className={`flex h-full flex-col overflow-hidden rounded border px-1.5 text-[9px] leading-[1.25] font-medium shadow-sm transition hover:opacity-90 ${
                                                        tier === 'one' ? 'justify-center py-0' : 'justify-start py-1'
                                                    } ${b.customColor ? '' : b.color}`}
                                                    style={
                                                        b.customColor
                                                            ? {
                                                                  backgroundColor: b.customColor,
                                                                  borderColor: 'rgba(0, 0, 0, 0.15)',
                                                                  color: readableText(b.customColor),
                                                              }
                                                            : undefined
                                                    }
                                                >
                                                    <div className="truncate font-bold">{title}</div>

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
                                                </Link>

                                                {isHovered && (
                                                    <div
                                                        className={`absolute z-30 w-56 rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-lg ${
                                                            tooltipOnTop ? 'bottom-0' : 'top-0'
                                                        } ${tooltipOnLeft ? 'right-full mr-2' : 'left-full ml-2'}`}
                                                    >
                                                        <p className="mb-1 text-sm font-bold text-slate-900">
                                                            {title} — {b.subject}
                                                        </p>
                                                        <div className="space-y-0.5 text-slate-600">
                                                            <p>
                                                                <span className="font-semibold text-slate-500">Section:</span> {b.section}
                                                            </p>
                                                            <p>
                                                                <span className="font-semibold text-slate-500">Students:</span> {b.studentCount}
                                                            </p>
                                                            <p>
                                                                <span className="font-semibold text-slate-500">Type:</span> {b.sessionType}
                                                            </p>
                                                            <p>
                                                                <span className="font-semibold text-slate-500">Time:</span> {b.timeRange}
                                                            </p>
                                                            <p>
                                                                <span className="font-semibold text-slate-500">Day:</span> {DAY_LABELS[b.day] ?? b.day}
                                                            </p>
                                                            {b.room && (
                                                                <p>
                                                                    <span className="font-semibold text-slate-500">Room:</span> {b.room}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                            </div>
                        );
                    })}

                    {nowLineTop !== null && (
                        <div
                            className="pointer-events-none absolute z-20 flex items-center"
                            style={{ top: nowLineTop, left: TIME_COL_WIDTH, right: 0 }}
                        >
                            <div className="h-2.5 w-2.5 -translate-x-1 rounded-full bg-red-500 shadow" />
                            <div className="h-[2px] flex-1 bg-red-500" />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}