import { Clock } from 'lucide-react';
import { useEffect, useState } from 'react';

export type RoomType = 'lecture' | 'lab';

export interface Room {
    code: string;
    name: string;
    type: RoomType;
    is_active: boolean;
}

export interface Floor {
    level: number;
    label: string;
    rooms: Room[];
}

export interface Building {
    key: string;
    name: string;
    floors: Floor[];
}

export interface RoomSession {
    room: string;
    day: string;
    start: number;
    end: number;
    timeLabel: string;
    type: 'Lecture' | 'Laboratory';
    classCode: string | null;
    subjectCode: string;
    subject: string;
    section: string;
    instructor: string | null;
    mine: boolean;
}

export const DAYS = ['M', 'T', 'W', 'TH', 'F', 'S', 'SU'];

export const DAY_SHORT: Record<string, string> = {
    M: 'Mon',
    T: 'Tue',
    W: 'Wed',
    TH: 'Thu',
    F: 'Fri',
    S: 'Sat',
    SU: 'Sun',
};

export const DAY_FULL: Record<string, string> = {
    M: 'Monday',
    T: 'Tuesday',
    W: 'Wednesday',
    TH: 'Thursday',
    F: 'Friday',
    S: 'Saturday',
    SU: 'Sunday',
};

export const TYPE_LABEL: Record<RoomType, string> = {
    lecture: 'Lecture room',
    lab: 'Laboratory',
};

export const LECTURE_MINUTES = 120;
export const LAB_MINUTES = 180;

export function durationOf(type: RoomType): number {
    return type === 'lab' ? LAB_MINUTES : LECTURE_MINUTES;
}

export function isBookable(room: Room): boolean {
    return Boolean(room.code);
}

const JS_DAY_TO_CODE: Record<number, string> = {
    0: 'SU',
    1: 'M',
    2: 'T',
    3: 'W',
    4: 'TH',
    5: 'F',
    6: 'S',
};

export function dayCodeOf(date: Date): string {
    return JS_DAY_TO_CODE[date.getDay()];
}

export function minutesOf(date: Date): number {
    return date.getHours() * 60 + date.getMinutes();
}

export function formatMinutes(total: number): string {
    const hour24 = Math.floor(total / 60);
    const minute = total % 60;
    const meridiem = hour24 >= 12 ? 'PM' : 'AM';
    let hour12 = hour24 % 12;
    if (hour12 === 0) hour12 = 12;
    return `${hour12}:${String(minute).padStart(2, '0')} ${meridiem}`;
}

export function sessionRange(session: RoomSession): string {
    return `${formatMinutes(session.start)} – ${formatMinutes(session.end)}`;
}

export function useNow(intervalMs = 30000): Date {
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), intervalMs);
        return () => clearInterval(id);
    }, [intervalMs]);

    return now;
}

export function who(session: RoomSession): string {
    return session.instructor ?? 'Instructor';
}

export function initials(name: string | null): string {
    return (
        (name ?? '?')
            .split(/[\s,]+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((p) => p[0])
            .join('')
            .toUpperCase() || '?'
    );
}

export function overlaps(session: RoomSession, from: number, to: number): boolean {
    return session.start < to && session.end > from;
}

export function timeOptions(open: number, close: number, step = 30): number[] {
    const list: number[] = [];
    for (let m = open; m <= close; m += step) list.push(m);
    return list;
}

export function freeSlots(sessions: RoomSession[], open: number, close: number): { start: number; end: number }[] {
    const sorted = [...sessions].sort((a, b) => a.start - b.start);
    const slots: { start: number; end: number }[] = [];
    let cursor = open;

    for (const s of sorted) {
        if (s.start > cursor) slots.push({ start: cursor, end: Math.min(s.start, close) });
        cursor = Math.max(cursor, s.end);
    }

    if (cursor < close) slots.push({ start: cursor, end: close });

    return slots.filter((s) => s.end > s.start);
}

export type RoomStatus =
    | { kind: 'closed'; opensAt: number | null }
    | { kind: 'occupied'; until: number; session: RoomSession }
    | { kind: 'free'; until: number; minutesLeft: number; untilClose: boolean };

export function getStatus(sessions: RoomSession[], nowMin: number, open: number, close: number): RoomStatus {
    if (nowMin < open) return { kind: 'closed', opensAt: open };
    if (nowMin >= close) return { kind: 'closed', opensAt: null };

    const sorted = [...sessions].sort((a, b) => a.start - b.start);
    const current = sorted.find((s) => s.start <= nowMin && nowMin < s.end);

    if (current) {
        let until = current.end;
        for (const s of sorted) {
            if (s.start <= until && s.end > until) until = s.end;
        }
        return { kind: 'occupied', until, session: current };
    }

    const next = sorted.find((s) => s.start > nowMin);
    const until = next ? next.start : close;

    return { kind: 'free', until, minutesLeft: until - nowMin, untilClose: !next };
}

export function nextBooking(sessions: RoomSession[], todayCode: string, nowMin: number): { session: RoomSession; when: string } | null {
    const startIndex = DAYS.indexOf(todayCode);

    for (let offset = 0; offset <= 7; offset++) {
        const day = DAYS[(startIndex + offset) % 7];
        const candidates = sessions.filter((s) => s.day === day && (offset !== 0 || s.start > nowMin)).sort((a, b) => a.start - b.start);

        if (candidates.length > 0) {
            const when = offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : DAY_SHORT[day];
            return { session: candidates[0], when };
        }
    }

    return null;
}

export type Tone = 'rose' | 'emerald' | 'amber' | 'slate';

export function statusTone(status: RoomStatus): Tone {
    if (status.kind === 'occupied') return 'rose';
    if (status.kind === 'closed') return 'slate';
    return status.minutesLeft <= 30 && !status.untilClose ? 'amber' : 'emerald';
}

export function statusText(status: RoomStatus, sessionCount: number): string {
    if (status.kind === 'occupied') return `In use until ${formatMinutes(status.until)}`;

    if (status.kind === 'free') {
        if (!status.untilClose) return `Free until ${formatMinutes(status.until)}`;
        return sessionCount === 0 ? 'Free all day' : 'Free for the rest of the day';
    }

    return status.opensAt !== null ? `Opens ${formatMinutes(status.opensAt)}` : 'Closed for today';
}

export const TONE_TEXT: Record<Tone, string> = {
    rose: 'text-rose-600',
    emerald: 'text-emerald-600',
    amber: 'text-amber-600',
    slate: 'text-slate-500',
};

export const TONE_DOT: Record<Tone, string> = {
    rose: 'bg-rose-500',
    emerald: 'bg-emerald-500',
    amber: 'bg-amber-500',
    slate: 'bg-slate-400',
};

export const TONE_ACCENT: Record<Tone, string> = {
    rose: 'border-l-rose-400',
    emerald: 'border-l-emerald-400',
    amber: 'border-l-amber-400',
    slate: 'border-l-slate-300',
};

// Same shape as the stat cards on the dashboard and admin pages:
// small label and icon on top, the main value below.
export function ClockCard({ now }: { now: Date }) {
    const time = formatMinutes(minutesOf(now));
    const date = now.toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' });

    return (
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs text-slate-500">{date}</p>
                <Clock className="h-4 w-4 shrink-0 text-slate-400" />
            </div>
            <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">{time}</p>
        </div>
    );
}