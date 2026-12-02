import { COLOR_PALETTE, isHex, normalizeHex } from '@/lib/class-color';
import { downloadCsvTemplate, downloadXlsxTemplate } from '@/lib/studentTemplate';
import { StudentPreviewRow, canPreview, parseStudentFile } from '@/lib/studentImport';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { AlertTriangle, ArrowLeft, Check, ChevronDown, Download, FileSpreadsheet, Plus, RotateCcw, Settings, Trash2, UploadCloud } from 'lucide-react';
import { ChangeEvent, CSSProperties, DragEvent, ReactNode, RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import DashboardLayout from '../../../layouts/dashboard-layout';

interface Program {
    id: number;
    code: string;
    name: string;
    department: string | null;
    code_pattern: string | null;
    lecture_rooms: string[] | null;
    lab_rooms: string[] | null;
    lecture_times: string[] | null;
    lab_times: string[] | null;
}

interface CurriculumSubjectOption {
    program_id: number;
    subject_id: number;
    code: string;
    title: string;
    year_level: number;
    semester?: string;
    units?: number | null;
    lec_hours: number | null;
    lab_hours: number | null;
}

interface TakenBlock {
    program_id: number;
    subject_code: string;
    year: number;
    block: string;
    instructor_id: number;
    instructor_name: string | null;
}

interface Options {
    days: string[];
    blocks: string[];
}

interface ScheduleSlot {
    day: string;
    time: string;
    label: string;
}

interface CreateProps {
    programs: Program[];
    curriculumSubjects: CurriculumSubjectOption[];
    otherCurriculumSubjects?: CurriculumSubjectOption[];
    takenBlocks: TakenBlock[];
    currentUserId: number;
    options: Options;
    mySchedule?: ScheduleSlot[];
}

interface StudentRow {
    full_name: string;
    student_number: string;
    gender: string;
    year_level: string;
    course: string;
}

type AddCourseForm = {
    program_id: string;
    subject_id: string;
    custom_subject: boolean;
    custom_code: string;
    custom_title: string;
    custom_units: string;
    custom_year: string;
    block: string;
    has_lab: boolean;
    color: string | null;
    lecture_code: string;
    lecture_days: string;
    lecture_time: string;
    lecture_room: string;
    lab_code: string;
    lab_days: string;
    lab_time: string;
    lab_room: string;
    students: StudentRow[];
    csv: File | null;
} & Record<string, any>;

const YEAR_LABEL: Record<number, string> = {
    1: '1st',
    2: '2nd',
    3: '3rd',
    4: '4th',
};

const SEMESTER_LABEL: Record<string, string> = {
    '1st': '1st Semester',
    '2nd': '2nd Semester',
    mid_year: 'Mid-Year',
};

const DEPARTMENT_ORDER = ['CITE', 'CBMA', 'CAS', 'CTE', 'CHTM', 'CHS', 'CCJE', 'CEA', 'CHUMS', 'COP'];

const DEFAULT_DEPARTMENT = 'CITE';

const DAY_ORDER = ['M', 'T', 'W', 'Th', 'F', 'S', 'Su'];

const DAY_CANON: Record<string, string> = { m: 'M', t: 'T', w: 'W', th: 'Th', f: 'F', s: 'S', su: 'Su' };

const DEFAULT_PRESETS = ['MT', 'MTW', 'ThF', 'SSu'];

const FIXED_DURATION_PROGRAMS = ['BSIT', 'BLIS'];
const LECTURE_FIXED_MINUTES = 120;
const LAB_FIXED_MINUTES = 180;

const AUTO_COLOR = '#CBD5E1';

const previewHead = 'border-b border-slate-200 px-2 py-2 text-left text-xs font-semibold text-slate-600';
const previewCell = 'border-b border-slate-100 px-2 py-1.5';

const fieldLabel = 'mb-1.5 block text-sm font-medium text-slate-700';
const fieldError = 'mt-1 text-xs text-red-600';
const fieldInput = (invalid = false, compact = false) =>
    `w-full rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400 ${
        compact ? 'px-2 py-2 text-xs' : 'px-3 py-2 text-sm'
    } ${invalid ? 'border-red-400' : 'border-slate-200'}`;
const triggerFocus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200';
const textAction =
    'inline-flex items-center gap-1 rounded-md text-xs font-medium text-blue-600 transition-colors hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40';
const primaryButton =
    'inline-flex items-center justify-center rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-blue-600';
const secondaryButton =
    'inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:outline-none';
const tableInput =
    'w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none';

function Label({ htmlFor, required = false, children }: { htmlFor?: string; required?: boolean; children: ReactNode }) {
    return (
        <label htmlFor={htmlFor} className={fieldLabel}>
            {children}
            {required && (
                <span className="ml-0.5 text-red-500" aria-hidden="true">
                    *
                </span>
            )}
        </label>
    );
}

interface FormSectionProps {
    step?: number;
    title: string;
    description?: string;
    action?: ReactNode;
    fill?: boolean;
    children: ReactNode;
}

function FormSection({ step, title, description, action, fill = false, children }: FormSectionProps) {
    return (
        <section className={`p-6 ${fill ? 'flex flex-1 flex-col' : ''}`}>
            <div className="mb-4 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                    {step !== undefined && (
                        <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-blue-50 text-xs font-semibold text-blue-700 ring-1 ring-blue-100">
                            {step}
                        </span>
                    )}
                    <div>
                        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
                        {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
                    </div>
                </div>
                {action}
            </div>

            <div className={fill ? 'flex flex-1 flex-col gap-4' : 'space-y-4'}>{children}</div>
        </section>
    );
}

function readableOn(hex: string): string {
    const h = hex.replace('#', '');
    if (h.length !== 6) return '#0f172a';

    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    return luminance > 0.62 ? '#0f172a' : '#ffffff';
}

interface ColorPickerProps {
    /** null = automatic colour */
    value: string | null;
    onChange: (value: string | null) => void;
}

function ColorPicker({ value, onChange }: ColorPickerProps) {
    const [hex, setHex] = useState(value ?? '');

    useEffect(() => {
        setHex(value ?? '');
    }, [value]);

    const commit = (raw: string) => {
        setHex(raw);
        const next = normalizeHex(raw);

        if (next) onChange(next);
    };

    const custom = isHex(value) && !COLOR_PALETTE.includes(value.toUpperCase());

    return (
        <div className="space-y-4">
            <div>
                <p className="mb-2 text-xs font-medium text-slate-500">Palette</p>

                <div className="grid grid-cols-6 gap-2.5 sm:grid-cols-8">
                    {COLOR_PALETTE.map((c) => {
                        const selected = value?.toUpperCase() === c;

                        return (
                            <button
                                key={c}
                                type="button"
                                onClick={() => onChange(c)}
                                aria-label={`Use color ${c}`}
                                aria-pressed={selected}
                                title={c}
                                style={{ backgroundColor: c }}
                                className={`relative grid h-9 w-9 place-items-center rounded-full border border-black/5 shadow-sm transition hover:scale-110 focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:outline-none ${
                                    selected ? 'ring-2 ring-blue-500 ring-offset-2' : ''
                                }`}
                            >
                                {selected && <Check className="h-4 w-4" style={{ color: readableOn(c) }} strokeWidth={3} />}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div>
                <p className="mb-2 text-xs font-medium text-slate-500">Custom color</p>

                <div className="flex flex-wrap items-center gap-2">
                    <input
                        type="color"
                        value={isHex(value) ? value : '#4986E7'}
                        onChange={(e) => commit(e.target.value)}
                        aria-label="Pick a custom color"
                        className="h-9 w-12 cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
                    />

                    <input
                        type="text"
                        value={hex}
                        onChange={(e) => commit(e.target.value)}
                        placeholder="#4986E7"
                        maxLength={7}
                        spellCheck={false}
                        aria-label="Hex color"
                        className={`w-28 rounded-lg border bg-white px-3 py-2 text-sm uppercase focus:ring-2 focus:outline-none ${
                            hex && !normalizeHex(hex)
                                ? 'border-red-400 focus:ring-red-500/20'
                                : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/20'
                        }`}
                    />

                    {custom && <span className="text-xs text-slate-500">Custom color</span>}

                    <button
                        type="button"
                        onClick={() => {
                            setHex('');
                            onChange(null);
                        }}
                        disabled={value === null}
                        className={`ml-auto ${secondaryButton} disabled:cursor-default disabled:opacity-50 disabled:hover:bg-white`}
                    >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Use default
                    </button>
                </div>
            </div>

            <p className="text-xs text-slate-500">
                {value === null ? 'Default: a color is picked automatically from the subject.' : 'Choose "Use default" to go back to the automatic color.'}
            </p>
        </div>
    );
}

function parseDays(pattern: string): string[] {
    return (pattern.match(/su|th|m|t|w|f|s/gi) ?? []).map((d) => DAY_CANON[d.toLowerCase()]);
}

function buildPattern(days: string[]): string {
    return DAY_ORDER.filter((d) => days.includes(d)).join('');
}

function lectureMinutes(pattern: string): number | null {
    const days = parseDays(pattern);
    if (days.length === 0) return null;

    const weekend = days.filter((d) => d === 'S' || d === 'Su').length;

    if (weekend === days.length) return 180;
    if (weekend > 0) return null;
    if (days.length >= 3) return 60;
    if (days.length === 2) return 90;

    return null;
}

function parseStartTime(raw: string): number | null {
    const m = raw
        .trim()
        .toLowerCase()
        .replace(/\./g, '')
        .match(/^(\d{1,2})(?::?(\d{2}))?\s*(am|pm|a|p)?$/);

    if (!m) return null;

    let hour = Number(m[1]);
    const minute = m[2] ? Number(m[2]) : 0;
    const meridiem = m[3]?.[0];

    if (minute > 59) return null;

    if (meridiem) {
        if (hour < 1 || hour > 12) return null;
        if (meridiem === 'p' && hour !== 12) hour += 12;
        if (meridiem === 'a' && hour === 12) hour = 0;
    } else {
        if (hour > 23) return null;
        if (hour >= 1 && hour <= 6) hour += 12;
    }

    return hour * 60 + minute;
}

function formatClock(totalMinutes: number): string {
    const h24 = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    const meridiem = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${String(m).padStart(2, '0')} ${meridiem}`;
}

function labelDuration(minutes: number): string {
    const hours = minutes / 60;
    return `${hours} hr${hours > 1 ? 's' : ''}`;
}

function computeRange(startText: string, endText: string) {
    const start = parseStartTime(startText);
    const end = parseStartTime(endText);
    const startInvalid = startText.trim() !== '' && start === null;
    const endInvalid = endText.trim() !== '' && end === null;
    const orderInvalid = start !== null && end !== null && end <= start;
    const value = start !== null && end !== null && end > start ? `${formatClock(start)} - ${formatClock(end)}` : '';

    return { start, end, startInvalid, endInvalid, orderInvalid, value, invalid: startInvalid || endInvalid || orderInvalid };
}

function groupProgramsByDepartment(programs: Program[]): [string, Program[]][] {
    const groups = new Map<string, Program[]>();

    for (const p of programs) {
        const dept = p.department ?? 'Other';
        if (!groups.has(dept)) groups.set(dept, []);
        groups.get(dept)!.push(p);
    }

    const orderedKeys = [...DEPARTMENT_ORDER.filter((d) => groups.has(d)), ...[...groups.keys()].filter((d) => !DEPARTMENT_ORDER.includes(d))];

    return orderedKeys.map((dept) => [dept, groups.get(dept)!]);
}

interface CodeRule {
    pattern: RegExp;
    maxLength: number;
    placeholder: string;
    hint: string;
}

const DEFAULT_RULE: CodeRule = {
    pattern: /^[A-Z0-9-]{1,10}$/,
    maxLength: 10,
    placeholder: '',
    hint: 'Letters and numbers only — format not configured for this program yet',
};

function buildCodeRule(pattern: string | null | undefined): CodeRule {
    if (!pattern) return DEFAULT_RULE;

    const body = pattern.match(/^\/\^\(?(.+?)\)?\$\/$/)?.[1];
    if (!body) return DEFAULT_RULE;

    const matches = body.split('|').map((part) => part.match(/^([A-Z]+)\\d\{(\d+)\}$/));
    if (matches.some((m) => !m)) return DEFAULT_RULE;

    const alts = matches.map((m) => ({ prefix: m![1], digits: Number(m![2]) }));
    const placeholders = alts.map((a) => `${a.prefix}${'0'.repeat(Math.max(a.digits - 1, 0))}1`);

    return {
        pattern: new RegExp(`^(${alts.map((a) => `${a.prefix}\\d{${a.digits}}`).join('|')})$`),
        maxLength: Math.max(...alts.map((a) => a.prefix.length + a.digits)),
        placeholder: placeholders[0],
        hint: `Format: ${alts.map((a) => `${a.prefix} + ${a.digits} digit${a.digits > 1 ? 's' : ''}`).join(' or ')} (e.g. ${placeholders.join(' or ')})`,
    };
}

function sanitizeCode(raw: string): string {
    return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function isZeroCode(code: string): boolean {
    return /^[A-Z]+0+[A-Z]*$/.test(code);
}

function parseTimeRange(range: string): { start: number; end: number } | null {
    const m = range.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)\s*-\s*(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!m) return null;

    const toMinutes = (h: string, min: string, mer: string) => {
        let hour = Number(h);
        const meridiem = mer.toUpperCase();
        if (meridiem === 'PM' && hour !== 12) hour += 12;
        if (meridiem === 'AM' && hour === 12) hour = 0;
        return hour * 60 + Number(min);
    };

    return { start: toMinutes(m[1], m[2], m[3]), end: toMinutes(m[4], m[5], m[6]) };
}

function sharesDay(a: string, b: string): boolean {
    const first = parseDays(a);
    return parseDays(b).some((d) => first.includes(d));
}

function findConflict(day: string, time: string, slots: ScheduleSlot[]): ScheduleSlot | undefined {
    if (!day || !time) return undefined;

    const range = parseTimeRange(time);
    if (!range) return undefined;

    return slots.find((slot) => {
        if (!sharesDay(slot.day, day)) return false;
        const other = parseTimeRange(slot.time);
        return !!other && range.start < other.end && other.start < range.end;
    });
}

function useDismiss(ref: RefObject<HTMLElement | null>, onClose: () => void, menuRef?: RefObject<HTMLElement | null>) {
    const latest = useRef(onClose);
    latest.current = onClose;

    useEffect(() => {
        const onClick = (e: MouseEvent) => {
            const target = e.target as Node;

            if (ref.current?.contains(target) || menuRef?.current?.contains(target)) return;

            latest.current();
        };

        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') latest.current();
        };

        document.addEventListener('mousedown', onClick);
        document.addEventListener('keydown', onKey);

        return () => {
            document.removeEventListener('mousedown', onClick);
            document.removeEventListener('keydown', onKey);
        };
    }, [ref, menuRef]);
}

function useAnchoredStyle(
    open: boolean,
    anchorRef: RefObject<HTMLElement | null>,
    wanted: number,
    width: number | 'anchor' | 'auto' = 'anchor',
): CSSProperties {
    const [style, setStyle] = useState<CSSProperties>({ position: 'fixed' });

    useLayoutEffect(() => {
        if (!open) return;

        const place = () => {
            const el = anchorRef.current;
            if (!el) return;

            const r = el.getBoundingClientRect();
            const room = window.innerHeight - r.bottom - 12;
            const next: CSSProperties = {
                position: 'fixed',
                top: r.bottom + 4,
                maxHeight: Math.max(140, Math.min(wanted, room)),
            };

            if (typeof width === 'number') {
                const w = Math.min(width, window.innerWidth - 16);
                next.width = w;
                next.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
            } else if (width === 'anchor') {
                next.width = r.width;
                next.left = r.left;
            } else {
                next.minWidth = r.width;
                next.left = r.left;
            }

            setStyle(next);
        };

        const el = anchorRef.current;

        if (el) {
            const room = window.innerHeight - el.getBoundingClientRect().bottom - 12;
            if (room < 180) window.scrollBy(0, 180 - room);
        }

        place();

        window.addEventListener('resize', place);
        window.addEventListener('scroll', place, true);

        return () => {
            window.removeEventListener('resize', place);
            window.removeEventListener('scroll', place, true);
        };
    }, [open]);

    return style;
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
    error?: boolean;
    compact?: boolean;
}

function Select({ error, compact = false, className = '', children, ...props }: SelectProps) {
    return (
        <div className="relative">
            <select
                {...props}
                className={`w-full appearance-none truncate rounded-lg border bg-none py-2 [-moz-appearance:none] [-webkit-appearance:none] disabled:bg-slate-50 disabled:text-slate-400 ${
                    compact ? 'pr-6 pl-2 text-xs' : 'pr-8 pl-3 text-sm'
                } ${error ? 'border-red-400' : 'border-slate-200'} ${className}`}
            >
                {children}
            </select>

            <ChevronDown
                size={compact ? 14 : 16}
                className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-slate-400 ${compact ? 'right-1.5' : 'right-2.5'}`}
            />
        </div>
    );
}

interface CourseSelectProps {
    value: string;
    options: CurriculumSubjectOption[];
    otherOptions?: CurriculumSubjectOption[];
    placeholder: string;
    disabled?: boolean;
    error?: boolean;
    onChange: (subjectId: string) => void;
}

function CourseSelect({ value, options, otherOptions = [], placeholder, disabled = false, error = false, onChange }: CourseSelectProps) {
    const [open, setOpen] = useState(false);
    const [showOther, setShowOther] = useState(false);
    const [query, setQuery] = useState('');
    const containerRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    useDismiss(containerRef, () => setOpen(false), menuRef);

    const menuStyle = useAnchoredStyle(open, containerRef, 340, 'anchor');

    useEffect(() => {
        if (disabled) setOpen(false);
    }, [disabled]);

    const selected = [...options, ...otherOptions].find((o) => String(o.subject_id) === value);

    const matches = (o: CurriculumSubjectOption) => {
        const q = query.trim().toLowerCase();
        return !q || o.code.toLowerCase().includes(q) || o.title.toLowerCase().includes(q);
    };

    const filtered = useMemo(() => options.filter(matches), [options, query]);

    const otherMatches = useMemo(() => otherOptions.filter(matches), [otherOptions, query]);

    const otherGroups = useMemo(() => {
        const groups = new Map<string, CurriculumSubjectOption[]>();

        for (const o of otherMatches) {
            const key = o.semester ?? 'other';
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key)!.push(o);
        }

        return [...groups.entries()];
    }, [otherMatches]);

    const toggle = () => {
        if (disabled) return;
        setOpen((v) => !v);
        setQuery('');
    };

    const choose = (subjectId: string) => {
        onChange(subjectId);
        setOpen(false);
        setQuery('');
    };

    const renderRow = (o: CurriculumSubjectOption) => {
        const isSelected = String(o.subject_id) === value;

        return (
            <li key={`${o.program_id}-${o.subject_id}`}>
                <button
                    type="button"
                    onClick={() => choose(String(o.subject_id))}
                    className={`grid w-full grid-cols-[6.5rem_minmax(0,1fr)_2.5rem] items-start gap-3 px-3 py-2 text-left text-sm hover:bg-slate-50 ${
                        isSelected ? 'bg-blue-50 text-blue-700' : 'text-slate-700'
                    }`}
                >
                    <span className="font-medium whitespace-nowrap">{o.code}</span>
                    <span className="truncate text-slate-500" title={o.title}>
                        {o.title}
                    </span>
                    <span className="text-right text-xs text-slate-400">{YEAR_LABEL[o.year_level] ?? ''}</span>
                </button>
            </li>
        );
    };

    const showEmpty = filtered.length === 0 && !(showOther && otherGroups.length > 0);
    const emptyText =
        otherMatches.length > 0 && !showOther
            ? `No match this semester. ${otherMatches.length} found in other semesters.`
            : 'No courses found';

    return (
        <div ref={containerRef} className="relative">
            <div
                role="combobox"
                aria-label="Course"
                aria-expanded={open}
                aria-haspopup="listbox"
                aria-disabled={disabled}
                tabIndex={disabled ? -1 : 0}
                onClick={toggle}
                onKeyDown={(e) => {
                    if (!open && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        toggle();
                    }
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg border py-2 pr-2.5 pl-3 text-left text-sm ${triggerFocus} ${
                    disabled ? 'cursor-not-allowed bg-slate-50 text-slate-400' : 'cursor-pointer bg-white'
                } ${error ? 'border-red-400' : 'border-slate-200'} ${open ? 'ring-2 ring-blue-100' : ''}`}
            >
                {open ? (
                    <input
                        type="text"
                        autoFocus
                        value={query}
                        aria-label="Search courses"
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={selected ? `${selected.code} - ${selected.title}` : 'Search code or title'}
                        className="w-full min-w-0 bg-transparent text-slate-900 outline-none placeholder:text-slate-400"
                    />
                ) : (
                    <span className={`truncate ${selected ? 'text-slate-900' : 'text-slate-500'}`}>
                        {selected ? `${selected.code} - ${selected.title}` : placeholder}
                    </span>
                )}
                <ChevronDown size={16} className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
            </div>

            {open &&
                createPortal(
                    <div
                        ref={menuRef}
                        style={menuStyle}
                        className="z-[60] flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg"
                    >
                        <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-1 [scrollbar-color:#cbd5e1_transparent] [scrollbar-width:thin]">
                            {showEmpty ? <li className="px-3 py-3 text-center text-sm text-slate-500">{emptyText}</li> : filtered.map(renderRow)}

                            {showOther &&
                                otherGroups.map(([semester, items]) => (
                                    <li key={semester} className="mt-1 border-t border-slate-200 pt-1">
                                        <p className="px-3 pt-2 pb-1 text-xs font-medium text-slate-500">{SEMESTER_LABEL[semester] ?? semester}</p>
                                        <ul>{items.map(renderRow)}</ul>
                                    </li>
                                ))}
                        </ul>

                        {otherOptions.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setShowOther((v) => !v)}
                                className="w-full shrink-0 border-t border-slate-100 bg-slate-50 px-3 py-2 text-left text-xs font-medium text-blue-600 hover:bg-slate-100"
                            >
                                {showOther ? 'Hide other semesters' : `Show subjects from other semesters (${otherOptions.length})`}
                            </button>
                        )}
                    </div>,
                    document.body,
                )}
        </div>
    );
}

interface ProgramSelectProps {
    value: string;
    programs: Program[];
    groups: [string, Program[]][];
    hasOtherDepartments: boolean;
    showAll: boolean;
    error?: boolean;
    onToggleAll: () => void;
    onChange: (programId: string) => void;
}

function ProgramSelect({ value, programs, groups, hasOtherDepartments, showAll, error = false, onToggleAll, onChange }: ProgramSelectProps) {
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    useDismiss(containerRef, () => setOpen(false), menuRef);

    const menuStyle = useAnchoredStyle(open, containerRef, 340, 640);

    const selected = programs.find((p) => String(p.id) === value);

    const choose = (programId: string) => {
        onChange(programId);
        setOpen(false);
    };

    return (
        <div ref={containerRef} className="relative">
            <button
                type="button"
                aria-label="Program"
                aria-expanded={open}
                onClick={() => setOpen((v) => !v)}
                className={`flex w-full items-center justify-between gap-1 rounded-lg border bg-white py-2 pr-1.5 pl-2 text-left text-xs ${triggerFocus} ${
                    error ? 'border-red-400' : 'border-slate-200'
                } ${open ? 'ring-2 ring-blue-100' : ''}`}
            >
                <span className={`truncate ${selected ? 'text-slate-900' : 'text-slate-500'}`}>{selected ? selected.code : 'Select'}</span>
                <ChevronDown size={14} className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open &&
                createPortal(
                    <div
                        ref={menuRef}
                        style={menuStyle}
                        className="z-[60] flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg"
                    >
                        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-1">
                            {groups.map(([dept, progs], index) => (
                                <div key={dept} className={index > 0 ? 'mt-1 border-t border-slate-200 pt-1' : ''}>
                                    <p className="px-3 pt-2 pb-1 text-xs font-medium text-slate-500">{dept}</p>

                                    {progs.map((p) => {
                                        const isSelected = String(p.id) === value;

                                        return (
                                            <button
                                                key={p.id}
                                                type="button"
                                                onClick={() => choose(String(p.id))}
                                                className={`grid w-full grid-cols-[7.5rem_minmax(0,1fr)] items-start gap-3 px-3 py-1.5 text-left text-sm hover:bg-slate-50 ${
                                                    isSelected ? 'bg-blue-50 text-blue-700' : 'text-slate-700'
                                                }`}
                                            >
                                                <span className="font-medium whitespace-nowrap">{p.code}</span>
                                                <span className="truncate text-xs leading-5 text-slate-400" title={p.name}>
                                                    {p.name}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            ))}
                        </div>

                        {hasOtherDepartments && (
                            <button
                                type="button"
                                onClick={onToggleAll}
                                className="w-full shrink-0 border-t border-slate-100 bg-slate-50 px-3 py-2 text-left text-xs font-medium text-blue-600 hover:bg-slate-100"
                            >
                                {showAll ? 'Show CITE only' : 'Show other departments'}
                            </button>
                        )}
                    </div>,
                    document.body,
                )}
        </div>
    );
}

interface OptionSelectProps {
    value: string;
    options: string[];
    placeholder: string;
    ariaLabel?: string;
    error?: boolean;
    compact?: boolean;
    disabledOptions?: string[];
    disabledReasons?: Record<string, string>;
    footerAction?: { label: string; onClick: () => void };
    onChange: (value: string) => void;
}

function OptionSelect({
    value,
    options,
    placeholder,
    ariaLabel,
    error = false,
    compact = false,
    disabledOptions = [],
    disabledReasons = {},
    footerAction,
    onChange,
}: OptionSelectProps) {
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    useDismiss(containerRef, () => setOpen(false), menuRef);

    const menuStyle = useAnchoredStyle(open, containerRef, 260, 'auto');

    const choose = (v: string) => {
        onChange(v);
        setOpen(false);
    };

    return (
        <div ref={containerRef} className="relative">
            <button
                type="button"
                aria-label={ariaLabel}
                aria-expanded={open}
                onClick={() => setOpen((v) => !v)}
                className={`flex w-full items-center justify-between gap-1 rounded-lg border bg-white py-2 text-left ${triggerFocus} ${
                    compact ? 'pr-1.5 pl-2 text-xs' : 'pr-2.5 pl-3 text-sm'
                } ${error ? 'border-red-400' : 'border-slate-200'} ${open ? 'ring-2 ring-blue-100' : ''}`}
            >
                <span className={`truncate ${value ? 'text-slate-900' : 'text-slate-500'}`}>{value || placeholder}</span>
                <ChevronDown size={compact ? 14 : 16} className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open &&
                createPortal(
                    <div
                        ref={menuRef}
                        style={menuStyle}
                        className="z-[60] flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg"
                    >
                        <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1 [scrollbar-color:#cbd5e1_transparent] [scrollbar-width:thin]">
                            {value && (
                                <li>
                                    <button
                                        type="button"
                                        onClick={() => choose('')}
                                        className="w-full rounded-md px-2.5 py-1.5 text-left text-xs text-slate-400 hover:bg-slate-50"
                                    >
                                        Clear selection
                                    </button>
                                </li>
                            )}
                            {options.map((opt) => {
                                const isDisabled = disabledOptions.includes(opt);

                                return (
                                    <li key={opt}>
                                        <button
                                            type="button"
                                            disabled={isDisabled}
                                            title={isDisabled ? disabledReasons[opt] : undefined}
                                            onClick={() => choose(opt)}
                                            className={`w-full rounded-md px-2.5 py-1.5 text-left text-sm whitespace-nowrap ${
                                                isDisabled
                                                    ? 'cursor-not-allowed text-slate-300 line-through'
                                                    : opt === value
                                                      ? 'bg-blue-50 font-medium text-blue-700 hover:bg-slate-50'
                                                      : 'text-slate-700 hover:bg-slate-50'
                                            }`}
                                        >
                                            {opt}
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>

                        {footerAction && (
                            <div className="shrink-0 border-t border-slate-100 bg-white p-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        footerAction.onClick();
                                        setOpen(false);
                                    }}
                                    className="w-full rounded-md px-2.5 py-1.5 text-left text-sm font-medium whitespace-nowrap text-blue-600 hover:bg-slate-50"
                                >
                                    {footerAction.label}
                                </button>
                            </div>
                        )}
                    </div>,
                    document.body,
                )}
        </div>
    );
}

interface DayPatternSelectProps {
    value: string;
    presets?: string[];
    single?: boolean;
    error?: boolean;
    compact?: boolean;
    ariaLabel?: string;
    onChange: (pattern: string) => void;
}

function DayPatternSelect({ value, presets = [], single = false, error = false, compact = false, ariaLabel = 'Day', onChange }: DayPatternSelectProps) {
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    useDismiss(containerRef, () => setOpen(false), menuRef);

    const menuStyle = useAnchoredStyle(open, containerRef, 260, 240);

    const selected = parseDays(value);

    const toggleDay = (day: string) => {
        if (single) {
            onChange(selected.includes(day) ? '' : day);
            setOpen(false);
            return;
        }

        const next = selected.includes(day) ? selected.filter((d) => d !== day) : [...selected, day];
        onChange(buildPattern(next));
    };

    const chip = (active: boolean) =>
        `rounded-md border px-2.5 py-1 text-xs font-medium ${
            active ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
        }`;

    return (
        <div ref={containerRef} className="relative">
            <button
                type="button"
                aria-label={ariaLabel}
                aria-expanded={open}
                onClick={() => setOpen((v) => !v)}
                className={`flex w-full items-center justify-between gap-1 rounded-lg border bg-white py-2 text-left ${triggerFocus} ${
                    compact ? 'pr-1.5 pl-2 text-xs' : 'pr-2.5 pl-3 text-sm'
                } ${error ? 'border-red-400' : 'border-slate-200'} ${open ? 'ring-2 ring-blue-100' : ''}`}
            >
                <span className={`truncate ${value ? 'text-slate-900' : 'text-slate-500'}`}>{value || 'Day'}</span>
                <ChevronDown size={compact ? 14 : 16} className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open &&
                createPortal(
                    <div
                        ref={menuRef}
                        style={menuStyle}
                        className="z-[60] overflow-y-auto overscroll-contain rounded-lg border border-slate-200 bg-white p-3 shadow-lg"
                    >
                        {!single && presets.length > 0 && (
                            <>
                                <p className="mb-1.5 text-xs font-medium text-slate-500">Quick pick</p>
                                <div className="mb-3 flex flex-wrap gap-1.5">
                                    {presets.map((p) => (
                                        <button key={p} type="button" onClick={() => onChange(p)} className={chip(value === p)}>
                                            {p}
                                        </button>
                                    ))}
                                </div>
                            </>
                        )}

                        <p className="mb-1.5 text-xs font-medium text-slate-500">
                            {single ? 'Pick one day' : presets.length > 0 ? 'Or tick the days' : 'Tick the days'}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                            {DAY_ORDER.map((d) => (
                                <button
                                    key={d}
                                    type="button"
                                    aria-pressed={selected.includes(d)}
                                    onClick={() => toggleDay(d)}
                                    className={chip(selected.includes(d))}
                                >
                                    {d}
                                </button>
                            ))}
                        </div>

                        {value && (
                            <button type="button" onClick={() => onChange('')} className="mt-3 text-xs text-slate-400 hover:text-slate-600">
                                Clear selection
                            </button>
                        )}
                    </div>,
                    document.body,
                )}
        </div>
    );
}

interface RoomOrTimeFieldProps {
    label: string;
    value: string;
    options: string[] | null | undefined;
    error?: string;
    placeholder?: string;
    onChange: (value: string) => void;
    compact?: boolean;
    disabledOptions?: string[];
    disabledReasons?: Record<string, string>;
    note?: string;
}

function RoomOrTimeField({
    label,
    value,
    options,
    error,
    placeholder,
    onChange,
    compact = false,
    disabledOptions,
    disabledReasons,
    note,
}: RoomOrTimeFieldProps) {
    const list = Array.isArray(options) ? options : [];
    const hasList = list.length > 0;
    const [customMode, setCustomMode] = useState(false);
    const isCustom = hasList && (customMode || (value !== '' && !list.includes(value)));

    const typeInput = (
        <input
            type="text"
            autoFocus={customMode}
            maxLength={30}
            value={value}
            aria-label={label}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder ?? `Type ${label.toLowerCase()}`}
            className={fieldInput(!!error)}
        />
    );

    return (
        <div>
            <label className={fieldLabel}>{label}</label>

            {hasList && !isCustom ? (
                <OptionSelect
                    compact={compact}
                    value={value}
                    options={list}
                    ariaLabel={label}
                    placeholder={`Select ${label.toLowerCase()}`}
                    error={!!error}
                    disabledOptions={disabledOptions}
                    disabledReasons={disabledReasons}
                    footerAction={{
                        label: `Other — type a ${label.toLowerCase()}`,
                        onClick: () => {
                            setCustomMode(true);
                            onChange('');
                        },
                    }}
                    onChange={onChange}
                />
            ) : hasList ? (
                <div>
                    {typeInput}
                    <button
                        type="button"
                        onClick={() => {
                            setCustomMode(false);
                            onChange('');
                        }}
                        className={`mt-1 ${textAction}`}
                    >
                        Choose from the list instead
                    </button>
                </div>
            ) : (
                typeInput
            )}

            {error && <p className={fieldError}>{error}</p>}
            {!error && note && <p className="mt-1 text-[11px] leading-tight text-amber-600">{note}</p>}
        </div>
    );
}

interface TimeRangeFieldProps {
    startText: string;
    endText: string;
    onStart: (v: string) => void;
    onEnd: (v: string) => void;
    range: ReturnType<typeof computeRange>;
    serverError?: string;
    conflictMsg?: string;
    hint?: string;
}

function TimeRangeField({ startText, endText, onStart, onEnd, range, serverError, conflictMsg, hint }: TimeRangeFieldProps) {
    const message =
        serverError ??
        (range.startInvalid || range.endInvalid
            ? 'Type a time like 9:00 AM, 930 or 5pm.'
            : range.orderInvalid
              ? 'End time must be after start time.'
              : conflictMsg);

    const input = fieldInput(!!message, true);

    return (
        <div>
            <label className={fieldLabel}>Time</label>

            <div className="grid grid-cols-2 gap-1.5">
                <input
                    type="text"
                    autoComplete="off"
                    value={startText}
                    onChange={(e) => onStart(e.target.value)}
                    placeholder="Start 9:00 AM"
                    aria-label="Start time"
                    className={input}
                />
                <input
                    type="text"
                    autoComplete="off"
                    value={endText}
                    onChange={(e) => onEnd(e.target.value)}
                    placeholder="End 11:00 AM"
                    aria-label="End time"
                    className={input}
                />
            </div>

            {message ? (
                <p className={fieldError}>{message}</p>
            ) : hint ? (
                <p className="mt-1 text-[11px] leading-tight text-slate-500">{hint}</p>
            ) : null}
        </div>
    );
}

export default function Create({
    programs,
    curriculumSubjects,
    otherCurriculumSubjects = [],
    takenBlocks,
    options,
    mySchedule = [],
}: CreateProps) {
    const { activeTerm } = usePage<any>().props as { activeTerm: { semester?: string } | null };
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [dragActive, setDragActive] = useState(false);
    const [showAllDepartments, setShowAllDepartments] = useState(false);
    const [downloadingTemplate, setDownloadingTemplate] = useState(false);
    const [lectureStartText, setLectureStartText] = useState('');
    const [lectureEndText, setLectureEndText] = useState('');
    const [lectureEndTouched, setLectureEndTouched] = useState(false);
    const [labStartText, setLabStartText] = useState('');
    const [labEndText, setLabEndText] = useState('');
    const [labEndTouched, setLabEndTouched] = useState(false);
    const [previewRows, setPreviewRows] = useState<StudentPreviewRow[]>([]);
    const [previewError, setPreviewError] = useState<string | null>(null);
    const [parsingFile, setParsingFile] = useState(false);

    const handleXlsxTemplate = async () => {
        setDownloadingTemplate(true);
        try {
            await downloadXlsxTemplate();
        } finally {
            setDownloadingTemplate(false);
        }
    };

    const { data, setData, post, processing, errors, clearErrors } = useForm<AddCourseForm>({
        program_id: '',
        subject_id: '',
        custom_subject: false,
        custom_code: '',
        custom_title: '',
        custom_units: '',
        custom_year: '',
        block: '',
        has_lab: false,
        color: null,
        lecture_code: '',
        lecture_days: '',
        lecture_time: '',
        lecture_room: '',
        lab_code: '',
        lab_days: '',
        lab_time: '',
        lab_room: '',
        students: [],
        csv: null,
    });

    const program = useMemo(() => programs.find((p) => String(p.id) === data.program_id), [programs, data.program_id]);

    const singleDay = program?.code?.toUpperCase() === 'BSIT';

    const groupedPrograms = useMemo(() => groupProgramsByDepartment(programs), [programs]);

    const visibleGroupedPrograms = useMemo(
        () => (showAllDepartments ? groupedPrograms : groupedPrograms.filter(([dept]) => dept === DEFAULT_DEPARTMENT)),
        [groupedPrograms, showAllDepartments],
    );

    const hasOtherDepartments = useMemo(() => groupedPrograms.some(([dept]) => dept !== DEFAULT_DEPARTMENT), [groupedPrograms]);

    const programSubjects = useMemo(
        () => curriculumSubjects.filter((cs) => String(cs.program_id) === data.program_id),
        [curriculumSubjects, data.program_id],
    );

    const programOtherSubjects = useMemo(
        () => otherCurriculumSubjects.filter((cs) => String(cs.program_id) === data.program_id),
        [otherCurriculumSubjects, data.program_id],
    );

    const allProgramSubjects = useMemo(() => [...programSubjects, ...programOtherSubjects], [programSubjects, programOtherSubjects]);

    const hasCurriculum = allProgramSubjects.length > 0;

    const catalogSubject = useMemo(
        () => allProgramSubjects.find((cs) => String(cs.subject_id) === data.subject_id),
        [allProgramSubjects, data.subject_id],
    );

    const customReady =
        !!data.program_id && data.custom_code.trim() !== '' && data.custom_title.trim() !== '' && data.custom_units !== '' && data.custom_year !== '';

    const customSubject = useMemo<CurriculumSubjectOption | undefined>(
        () =>
            customReady
                ? {
                      program_id: Number(data.program_id),
                      subject_id: 0,
                      code: data.custom_code.trim(),
                      title: data.custom_title.trim(),
                      year_level: Number(data.custom_year),
                      units: Number(data.custom_units),
                      lec_hours: Number(data.custom_units),
                      lab_hours: data.has_lab ? 3 : 0,
                  }
                : undefined,
        [customReady, data.program_id, data.custom_code, data.custom_title, data.custom_year, data.custom_units, data.has_lab],
    );

    const selectedSubject = data.custom_subject ? customSubject : catalogSubject;

    const isPetition = !!selectedSubject?.semester && !!activeTerm?.semester && selectedSubject.semester !== activeTerm.semester;

    const yearLabel = selectedSubject ? (YEAR_LABEL[selectedSubject.year_level] ?? '') : '';

    const courseChosen = data.custom_subject ? customReady : !!data.subject_id;

    const hasLab = courseChosen && data.has_lab;

    const lectureQuickPicks = !singleDay && courseChosen && !hasLab ? DEFAULT_PRESETS : [];

    const rules = useMemo(() => buildCodeRule(program?.code_pattern), [program]);

    const subjectCodeKey = (selectedSubject?.code ?? '').toUpperCase();
    const yearValue = selectedSubject?.year_level ?? 0;

    const takenForCourse = useMemo(() => {
        const map = new Map<string, TakenBlock>();

        if (!data.program_id || !subjectCodeKey || !yearValue) return map;

        for (const t of takenBlocks) {
            if (String(t.program_id) === data.program_id && t.subject_code.toUpperCase() === subjectCodeKey && t.year === yearValue) {
                map.set(String(t.block), t);
            }
        }

        return map;
    }, [takenBlocks, data.program_id, subjectCodeKey, yearValue]);

    useEffect(() => {
        if (data.block && takenForCourse.has(data.block)) {
            setData('block', '');
        }
    }, [takenForCourse]);

    const fixedDurations = FIXED_DURATION_PROGRAMS.includes(program?.code?.toUpperCase() ?? '') && hasLab;

    const lectureDuration = fixedDurations ? LECTURE_FIXED_MINUTES : singleDay ? null : lectureMinutes(data.lecture_days);
    const lectureAuto = lectureDuration !== null;
    const labDuration = fixedDurations ? LAB_FIXED_MINUTES : null;

    const lectureRange = computeRange(lectureStartText, lectureEndText);
    const labRange = computeRange(labStartText, labEndText);

    useEffect(() => {
        if (lectureEndTouched || lectureDuration === null) return;

        const s = parseStartTime(lectureStartText);
        setLectureEndText(s !== null && s + lectureDuration < 24 * 60 ? formatClock(s + lectureDuration) : '');
    }, [lectureStartText, lectureDuration, lectureEndTouched]);

    useEffect(() => {
        if (labEndTouched || labDuration === null) return;

        const s = parseStartTime(labStartText);
        setLabEndText(s !== null && s + labDuration < 24 * 60 ? formatClock(s + labDuration) : '');
    }, [labStartText, labDuration, labEndTouched]);

    useEffect(() => {
        setData('lecture_time', lectureRange.value);
    }, [lectureRange.value]);

    useEffect(() => {
        setData('lab_time', labRange.value);
    }, [labRange.value]);

    function getRelatedCode(code: string, offset: number): string {
        const sanitized = sanitizeCode(code);

        if (!rules.pattern.test(sanitized) || isZeroCode(sanitized)) {
            return '';
        }

        const prefix = sanitized.match(/^[A-Z]+/)?.[0] ?? '';
        const numberPart = sanitized.match(/\d+$/)?.[0] ?? '';

        if (!numberPart) {
            return '';
        }

        const number = Number(numberPart) + offset;
        const maxNumber = 10 ** numberPart.length - 1;

        if (number < 1 || number > maxNumber) {
            return '';
        }

        return `${prefix}${String(number).padStart(numberPart.length, '0')}`;
    }

    const lectureCodeValid = data.lecture_code === '' || (rules.pattern.test(data.lecture_code) && !isZeroCode(data.lecture_code));

    const labCodeValid = data.lab_code === '' || (rules.pattern.test(data.lab_code) && !isZeroCode(data.lab_code));

    const lectureBusy = useMemo<ScheduleSlot[]>(
        () => [
            ...mySchedule,
            ...(hasLab && data.lab_days && data.lab_time
                ? [{ day: data.lab_days, time: data.lab_time, label: 'the laboratory schedule you picked for this course' }]
                : []),
        ],
        [mySchedule, hasLab, data.lab_days, data.lab_time],
    );

    const labBusy = useMemo<ScheduleSlot[]>(
        () => [
            ...mySchedule,
            ...(data.lecture_days && data.lecture_time
                ? [{ day: data.lecture_days, time: data.lecture_time, label: 'the lecture schedule you picked for this course' }]
                : []),
        ],
        [mySchedule, data.lecture_days, data.lecture_time],
    );

    const lectureConflict = findConflict(data.lecture_days, data.lecture_time, lectureBusy);
    const labConflict = hasLab ? findConflict(data.lab_days, data.lab_time, labBusy) : undefined;

    const lectureConflictMsg = lectureConflict ? `Conflicts with ${lectureConflict.label} on ${data.lecture_days}.` : undefined;
    const labConflictMsg = labConflict ? `Conflicts with ${labConflict.label} on ${data.lab_days}.` : undefined;

    function changeLectureDay(day: string) {
        setLectureEndTouched(false);
        setData('lecture_days', day);
    }

    function changeLabDay(day: string) {
        setData('lab_days', day);
    }

    function handleProgramChange(value: string) {
        setLectureStartText('');
        setLectureEndText('');
        setLectureEndTouched(false);
        setLabStartText('');
        setLabEndText('');
        setLabEndTouched(false);
        clearErrors('program_id', 'subject_id', 'block');
        const nextHasCurriculum = [...curriculumSubjects, ...otherCurriculumSubjects].some((cs) => String(cs.program_id) === value);

        clearErrors('custom_code', 'custom_title', 'custom_units', 'custom_year');
        setData((prev) => ({
            ...prev,
            program_id: value,
            subject_id: '',
            custom_subject: value !== '' && !nextHasCurriculum,
            custom_code: '',
            custom_title: '',
            custom_units: '',
            custom_year: '',
            has_lab: false,
            lecture_code: '',
            lecture_days: '',
            lecture_time: '',
            lecture_room: '',
            lab_code: '',
            lab_days: '',
            lab_time: '',
            lab_room: '',
        }));
    }

    function handleSubjectChange(subjectId: string) {
        const subject = allProgramSubjects.find((cs) => String(cs.subject_id) === subjectId);
        const defaultHasLab = (subject?.lab_hours ?? 0) > 0;

        setLectureEndTouched(false);
        setLabEndTouched(false);
        clearErrors('subject_id', 'block');

        setData((prev) => ({
            ...prev,
            subject_id: subjectId,
            has_lab: defaultHasLab,
        }));
    }

    function toggleCustomSubject(on: boolean) {
        setLectureEndTouched(false);
        setLabEndTouched(false);
        clearErrors('subject_id', 'custom_code', 'custom_title', 'custom_units', 'custom_year', 'block');
        setData((prev) => ({
            ...prev,
            custom_subject: on,
            subject_id: '',
            custom_code: '',
            custom_title: '',
            custom_units: '',
            custom_year: '',
            has_lab: false,
        }));
    }

    function handleBlockChange(value: string) {
        clearErrors('block');
        setData('block', value);
    }

    function handleColorChange(value: string | null) {
        clearErrors('color');
        setData('color', value);
    }

    const addRow = () => {
        setData('students', [
            ...data.students,
            {
                full_name: '',
                student_number: '',
                gender: '',
                year_level: selectedSubject ? String(selectedSubject.year_level) : '',
                course: '',
            },
        ]);
    };

    const updateRow = (index: number, field: keyof StudentRow, value: string) => {
        const updated = [...data.students];
        updated[index] = { ...updated[index], [field]: value };
        setData('students', updated);
    };

    const removeRow = (index: number) => {
        setData(
            'students',
            data.students.filter((_, i) => i !== index),
        );
    };

    const clearFile = () => {
        setData('csv', null);
        setPreviewRows([]);
        setPreviewError(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const loadFile = async (file: File | undefined) => {
        if (!file) return;

        setPreviewRows([]);
        setPreviewError(null);
        setData('csv', file);

        if (!canPreview(file)) {
            setPreviewError('Preview is not available for this file type. It will still be imported when you add the class.');
            return;
        }

        setParsingFile(true);

        try {
            const parsed = await parseStudentFile(file);

            if (parsed.length === 0) {
                setPreviewError('No students were found below the headings.');
            } else {
                setPreviewRows(parsed);
            }
        } catch (err) {
            setPreviewError(err instanceof Error ? err.message : 'This file could not be read.');
        } finally {
            setParsingFile(false);
        }
    };

    const handleDrop = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setDragActive(false);
        loadFile(e.dataTransfer.files?.[0]);
    };

    const readyCount = previewRows.filter((r) => r.errors.length === 0).length;
    const issueCount = previewRows.length - readyCount;

    const studentErrors = Object.entries(errors)
        .filter(([key]) => key.startsWith('students'))
        .map(([, message]) => String(message));

    const blocker = !activeTerm
        ? 'There is no active term.'
        : !data.program_id
          ? 'Select a program to continue.'
          : !courseChosen
            ? 'Select a course to continue.'
            : !data.block
              ? 'Select a block to continue.'
              : !lectureCodeValid
                ? 'Fix the lecture code to continue.'
                : hasLab && !labCodeValid
                  ? 'Fix the laboratory code to continue.'
                  : lectureConflict || labConflict
                    ? 'Resolve the schedule conflict to continue.'
                    : lectureRange.invalid || (hasLab && labRange.invalid)
                      ? 'Fix the time range to continue.'
                      : null;

    const readySummary = [
        program?.code,
        yearLabel ? `${yearLabel} year` : '',
        data.block ? `Block ${data.block}` : '',
        selectedSubject?.code,
    ]
        .filter(Boolean)
        .join(' · ');

    const accent = isHex(data.color) ? data.color : AUTO_COLOR;
    const accentText = readableOn(accent);

    const cardCodes = hasLab && data.lab_code ? `${data.lecture_code || 'CODE'}-${data.lab_code}` : data.lecture_code || 'CODE';
    const cardMeta = [
        cardCodes,
        [program?.code ?? 'PROGRAM', yearValue ? String(yearValue) : ''].filter(Boolean).join(' ') + ` - Block ${data.block || '?'}`,
    ].join(' | ');
    const cardStudentCount = previewRows.length + data.students.length;

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(route('instructor.classes.store'), { forceFormData: true });
    };

    return (
        <DashboardLayout>
            <Head title="Add Course" />

            <div className="mx-auto max-w-7xl pb-6">
                <Link
                    href={route('instructor.classes.index')}
                    className="mb-4 inline-flex items-center gap-1.5 rounded-md text-sm text-slate-500 transition-colors hover:text-slate-800 focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:outline-none"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Course Management
                </Link>

                <div className="mb-6">
                    <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Add Course</h1>
                    <p className="mt-1 text-sm text-slate-500">Assign a course, block, program and schedule to yourself for the active term.</p>
                </div>

                {!activeTerm && (
                    <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
                        There is no active term right now, so classes can't be added. Please contact the admin.
                    </div>
                )}

                {errors.term && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{errors.term}</div>}

                {errors.block && (
                    <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{errors.block}</span>
                    </div>
                )}

                <form onSubmit={submit}>
                    <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                            <FormSection step={1} title="Class details" description="Choose the program, block and course you are teaching.">
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                    <div>
                                        <Label required>Program</Label>

                                        <ProgramSelect
                                            value={data.program_id}
                                            programs={programs}
                                            groups={visibleGroupedPrograms}
                                            hasOtherDepartments={hasOtherDepartments}
                                            showAll={showAllDepartments}
                                            error={!!errors.program_id}
                                            onToggleAll={() => setShowAllDepartments((v) => !v)}
                                            onChange={handleProgramChange}
                                        />

                                        {errors.program_id && <p className={fieldError}>{errors.program_id}</p>}
                                    </div>

                                    <div>
                                        <Label htmlFor="year-level">Year</Label>

                                        <Select id="year-level" compact value={yearLabel} disabled>
                                            <option value="">Auto</option>
                                            {Object.values(YEAR_LABEL).map((label) => (
                                                <option key={label} value={label}>
                                                    {label}
                                                </option>
                                            ))}
                                        </Select>
                                    </div>

                                    <div>
                                        <Label required>Block</Label>

                                        <OptionSelect
                                            compact
                                            ariaLabel="Block"
                                            value={data.block}
                                            options={options.blocks}
                                            placeholder="Select"
                                            error={!!errors.block}
                                            disabledOptions={[...takenForCourse.keys()]}
                                            onChange={handleBlockChange}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <Label required>Course</Label>

                                    {data.custom_subject ? (
                                        <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                                            {!hasCurriculum && (
                                                <p className="text-xs text-slate-500">
                                                    No curriculum is set up for {program?.code}. Type the subject you are teaching.
                                                </p>
                                            )}

                                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                                                <div>
                                                    <Label htmlFor="custom-code" required>
                                                        Subject code
                                                    </Label>

                                                    <input
                                                        id="custom-code"
                                                        type="text"
                                                        value={data.custom_code}
                                                        onChange={(e) => {
                                                            clearErrors('custom_code');
                                                            setData('custom_code', e.target.value.toUpperCase().slice(0, 20));
                                                        }}
                                                        placeholder="e.g. GE 101"
                                                        disabled={!data.program_id}
                                                        className={fieldInput(!!errors.custom_code)}
                                                    />

                                                    {errors.custom_code && <p className={fieldError}>{errors.custom_code}</p>}
                                                </div>

                                                <div>
                                                    <Label htmlFor="custom-title" required>
                                                        Subject title
                                                    </Label>

                                                    <input
                                                        id="custom-title"
                                                        type="text"
                                                        value={data.custom_title}
                                                        onChange={(e) => {
                                                            clearErrors('custom_title');
                                                            setData('custom_title', e.target.value.slice(0, 255));
                                                        }}
                                                        placeholder="e.g. Understanding the Self"
                                                        disabled={!data.program_id}
                                                        className={fieldInput(!!errors.custom_title)}
                                                    />

                                                    {errors.custom_title && <p className={fieldError}>{errors.custom_title}</p>}
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-3">
                                                <div>
                                                    <Label htmlFor="custom-units" required>
                                                        Units
                                                    </Label>

                                                    <input
                                                        id="custom-units"
                                                        type="number"
                                                        min={1}
                                                        max={9}
                                                        value={data.custom_units}
                                                        onChange={(e) => {
                                                            clearErrors('custom_units');
                                                            setData('custom_units', e.target.value);
                                                        }}
                                                        disabled={!data.program_id}
                                                        className={fieldInput(!!errors.custom_units)}
                                                    />

                                                    {errors.custom_units && <p className={fieldError}>{errors.custom_units}</p>}
                                                </div>

                                                <div>
                                                    <Label htmlFor="custom-year" required>
                                                        Year level
                                                    </Label>

                                                    <select
                                                        id="custom-year"
                                                        value={data.custom_year}
                                                        onChange={(e) => {
                                                            clearErrors('custom_year', 'block');
                                                            setData('custom_year', e.target.value);
                                                        }}
                                                        disabled={!data.program_id}
                                                        className={fieldInput(!!errors.custom_year)}
                                                    >
                                                        <option value="">Select</option>
                                                        {Object.entries(YEAR_LABEL).map(([level, label]) => (
                                                            <option key={level} value={level}>
                                                                {label}
                                                            </option>
                                                        ))}
                                                    </select>

                                                    {errors.custom_year && <p className={fieldError}>{errors.custom_year}</p>}
                                                </div>

                                                <label className="col-span-2 flex items-center gap-2 text-sm text-slate-700 sm:col-span-1 sm:mt-8">
                                                    <input
                                                        type="checkbox"
                                                        checked={data.has_lab}
                                                        onChange={(e) => setData('has_lab', e.target.checked)}
                                                        disabled={!data.program_id}
                                                        className="rounded border-slate-300"
                                                    />
                                                    Has laboratory
                                                </label>
                                            </div>

                                            {hasCurriculum && (
                                                <button type="button" onClick={() => toggleCustomSubject(false)} className={textAction}>
                                                    Choose from the curriculum instead
                                                </button>
                                            )}
                                        </div>
                                    ) : (
                                        <CourseSelect
                                            value={data.subject_id}
                                            options={programSubjects}
                                            otherOptions={programOtherSubjects}
                                            placeholder={data.program_id ? 'Select Course' : 'Select a Program first'}
                                            disabled={!data.program_id}
                                            error={!!errors.subject_id}
                                            onChange={handleSubjectChange}
                                        />
                                    )}

                                    {!data.custom_subject && data.program_id && hasCurriculum && (
                                        <button type="button" onClick={() => toggleCustomSubject(true)} className={`mt-2 ${textAction}`}>
                                            Subject not in the list? Type it instead
                                        </button>
                                    )}

                                    {errors.subject_id && <p className={fieldError}>{errors.subject_id}</p>}

                                    {isPetition && selectedSubject?.semester && (
                                        <p className="mt-1.5 text-xs text-amber-600">
                                            Normally offered in {SEMESTER_LABEL[selectedSubject.semester] ?? selectedSubject.semester}. It will be added
                                            to this term as a petitioned class.
                                        </p>
                                    )}

                                    {hasCurriculum && !data.custom_subject && courseChosen && (
                                        <p className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                                            <span className={`inline-block h-2 w-2 rounded-full ${hasLab ? 'bg-blue-500' : 'bg-slate-300'}`} />
                                            {hasLab
                                                ? 'This subject has a laboratory component (per curriculum).'
                                                : 'Lecture only. No laboratory component (per curriculum).'}
                                        </p>
                                    )}
                                </div>
                            </FormSection>

                            <FormSection step={2} title="Schedule" description="Set the code, day, time and room for each part of the class.">
                                {!program?.code_pattern && program && (
                                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
                                        No code format is configured for {program.code} yet. You can type any code, just make sure it's unique for
                                        this term.
                                    </p>
                                )}

                                {!courseChosen && (
                                    <p className="text-xs text-slate-500">Select a course first to see whether it needs a laboratory schedule.</p>
                                )}

                                <div className={`grid grid-cols-1 gap-4 ${hasLab ? '2xl:grid-cols-2' : ''}`}>
                                    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                                        <h3 className="text-sm font-semibold text-slate-800">Lecture</h3>

                                        <div>
                                            <Label htmlFor="lecture-code">Code</Label>

                                            <input
                                                id="lecture-code"
                                                type="text"
                                                value={data.lecture_code}
                                                onChange={(e) => {
                                                    const lectureCode = sanitizeCode(e.target.value).slice(0, rules.maxLength);

                                                    const labCode = getRelatedCode(lectureCode, 1);

                                                    setData((prev) => ({
                                                        ...prev,
                                                        lecture_code: lectureCode,
                                                        ...(hasLab && labCode ? { lab_code: labCode } : {}),
                                                    }));
                                                }}
                                                placeholder={rules.placeholder}
                                                maxLength={rules.maxLength}
                                                className={fieldInput(!(lectureCodeValid && !errors.lecture_code))}
                                            />

                                            {!lectureCodeValid && (
                                                <p className={fieldError}>
                                                    {isZeroCode(data.lecture_code)
                                                        ? 'Code cannot be all zeros (e.g. C000). Use a real code like C001.'
                                                        : rules.hint}
                                                </p>
                                            )}

                                            {errors.lecture_code && <p className={fieldError}>{errors.lecture_code}</p>}
                                        </div>

                                        <div className="grid grid-cols-[96px_1fr] gap-2">
                                            <div>
                                                <label className={fieldLabel}>Day</label>

                                                <DayPatternSelect
                                                    compact
                                                    ariaLabel="Lecture day"
                                                    value={data.lecture_days}
                                                    presets={lectureQuickPicks}
                                                    single={singleDay}
                                                    error={!!errors.lecture_days}
                                                    onChange={changeLectureDay}
                                                />

                                                {errors.lecture_days && <p className={fieldError}>{errors.lecture_days}</p>}
                                            </div>

                                            <TimeRangeField
                                                startText={lectureStartText}
                                                endText={lectureEndText}
                                                onStart={setLectureStartText}
                                                onEnd={(v) => {
                                                    setLectureEndText(v);
                                                    setLectureEndTouched(v.trim() !== '');
                                                }}
                                                range={lectureRange}
                                                serverError={errors.lecture_time}
                                                conflictMsg={lectureConflictMsg}
                                                hint={lectureAuto ? `${labelDuration(lectureDuration!)} per meeting. Edit the end time to change it.` : undefined}
                                            />
                                        </div>

                                        <RoomOrTimeField
                                            key={`lecture-room-${data.program_id}`}
                                            label="Room"
                                            value={data.lecture_room}
                                            options={program?.lecture_rooms}
                                            error={errors.lecture_room}
                                            placeholder="e.g. TEC-201"
                                            onChange={(v) => setData('lecture_room', v)}
                                        />
                                    </div>

                                    {hasLab && (
                                        <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                                            <h3 className="text-sm font-semibold text-slate-800">Laboratory</h3>

                                            <div>
                                                <Label htmlFor="lab-code">Code</Label>

                                                <input
                                                    id="lab-code"
                                                    type="text"
                                                    value={data.lab_code}
                                                    onChange={(e) => {
                                                        const labCode = sanitizeCode(e.target.value).slice(0, rules.maxLength);

                                                        const lectureCode = getRelatedCode(labCode, -1);

                                                        setData((prev) => ({
                                                            ...prev,
                                                            lab_code: labCode,
                                                            ...(lectureCode ? { lecture_code: lectureCode } : {}),
                                                        }));
                                                    }}
                                                    placeholder={rules.placeholder}
                                                    maxLength={rules.maxLength}
                                                    className={fieldInput(!(labCodeValid && !errors.lab_code))}
                                                />

                                                {!labCodeValid && (
                                                    <p className={fieldError}>
                                                        {isZeroCode(data.lab_code)
                                                            ? 'Code cannot be all zeros (e.g. BL00). Use a real code like BL01.'
                                                            : rules.hint}
                                                    </p>
                                                )}

                                                {errors.lab_code && <p className={fieldError}>{errors.lab_code}</p>}
                                            </div>

                                            <div className="grid grid-cols-[96px_1fr] gap-2">
                                                <div>
                                                    <label className={fieldLabel}>Day</label>

                                                    <DayPatternSelect
                                                        compact
                                                        ariaLabel="Laboratory day"
                                                        value={data.lab_days}
                                                        single={singleDay}
                                                        error={!!errors.lab_days}
                                                        onChange={changeLabDay}
                                                    />

                                                    {errors.lab_days && <p className={fieldError}>{errors.lab_days}</p>}
                                                </div>

                                                <TimeRangeField
                                                    startText={labStartText}
                                                    endText={labEndText}
                                                    onStart={setLabStartText}
                                                    onEnd={(v) => {
                                                        setLabEndText(v);
                                                        setLabEndTouched(v.trim() !== '');
                                                    }}
                                                    range={labRange}
                                                    serverError={errors.lab_time}
                                                    conflictMsg={labConflictMsg}
                                                    hint={labDuration !== null ? `${labelDuration(labDuration)} per meeting. Edit the end time to change it.` : undefined}
                                                />
                                            </div>

                                            <RoomOrTimeField
                                                key={`lab-room-${data.program_id}`}
                                                label="Room"
                                                value={data.lab_room}
                                                options={program?.lab_rooms}
                                                error={errors.lab_room}
                                                placeholder="e.g. RW-305"
                                                onChange={(v) => setData('lab_room', v)}
                                            />
                                        </div>
                                    )}
                                </div>
                            </FormSection>
                        </div>

                        <div className="flex flex-col rounded-xl border border-slate-200 bg-white">
                            <FormSection
                                step={3}
                                title="Students"
                                description="Import a file or add students one by one."
                                fill
                                action={
                                    <button type="button" onClick={addRow} className={`shrink-0 ${secondaryButton}`}>
                                        <Plus className="h-4 w-4" />
                                        Add row
                                    </button>
                                }
                            >
                                <div className="flex items-center gap-3 text-xs">
                                    <span className="text-slate-500">Template:</span>
                                    <button type="button" onClick={handleXlsxTemplate} disabled={downloadingTemplate} className={`${textAction} disabled:opacity-50`}>
                                        <Download className="h-3.5 w-3.5" />
                                        {downloadingTemplate ? 'Preparing...' : 'Excel'}
                                    </button>
                                    <button type="button" onClick={downloadCsvTemplate} className={textAction}>
                                        <Download className="h-3.5 w-3.5" />
                                        CSV
                                    </button>
                                </div>

                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".csv,.txt,.xlsx,.xls"
                                    className="hidden"
                                    onChange={(e: ChangeEvent<HTMLInputElement>) => loadFile(e.target.files?.[0])}
                                />

                                {!data.csv ? (
                                    <div
                                        role="button"
                                        tabIndex={0}
                                        aria-label="Upload a student file"
                                        onClick={() => fileInputRef.current?.click()}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                fileInputRef.current?.click();
                                            }
                                        }}
                                        onDragOver={(e) => {
                                            e.preventDefault();
                                            setDragActive(true);
                                        }}
                                        onDragLeave={() => setDragActive(false)}
                                        onDrop={handleDrop}
                                        className={`flex min-h-[14rem] flex-1 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center transition-colors focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:outline-none ${
                                            dragActive ? 'border-blue-500 bg-blue-50' : 'border-slate-300 hover:border-slate-400 hover:bg-slate-50'
                                        }`}
                                    >
                                        <UploadCloud className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                                        <p className="text-sm font-medium text-slate-700">Drag and drop a CSV or Excel file here</p>
                                        <p className="mt-0.5 text-sm text-slate-500">
                                            or <span className="font-medium text-blue-600">browse your files</span>
                                        </p>
                                        <p className="mt-3 text-xs text-slate-400">Columns: student_number, full_name, gender, year_level, course</p>
                                        {errors.csv && <p className={fieldError}>{errors.csv}</p>}
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                                            <div className="flex min-w-0 items-center gap-3">
                                                <FileSpreadsheet className="h-5 w-5 shrink-0 text-slate-500" />
                                                <div className="min-w-0">
                                                    <p className="truncate text-sm font-medium text-slate-900">{data.csv.name}</p>
                                                    <p className="text-xs text-slate-500">
                                                        {parsingFile
                                                            ? 'Reading file…'
                                                            : previewRows.length > 0
                                                              ? `${previewRows.length} row${previewRows.length === 1 ? '' : 's'} · ${readyCount} ready${
                                                                    issueCount > 0 ? ` · ${issueCount} with issues` : ''
                                                                }`
                                                              : 'Selected'}
                                                    </p>
                                                </div>
                                            </div>
                                            <button type="button" onClick={clearFile} className={secondaryButton}>
                                                Change file
                                            </button>
                                        </div>

                                        {previewError && (
                                            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{previewError}</p>
                                        )}

                                        {previewRows.length > 0 && (
                                            <div className="max-h-96 overflow-auto rounded-lg border border-slate-200">
                                                <table className="w-full border-collapse text-xs">
                                                    <thead className="sticky top-0 bg-slate-50">
                                                        <tr>
                                                            <th className={previewHead}>Row</th>
                                                            <th className={previewHead}>Student No.</th>
                                                            <th className={previewHead}>Full Name</th>
                                                            <th className={previewHead}>Gender</th>
                                                            <th className={previewHead}>Year</th>
                                                            <th className={previewHead}>Course</th>
                                                            <th className={previewHead}>Status</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {previewRows.map((r) => (
                                                            <tr key={r.line} className={r.errors.length ? 'bg-red-50/60' : ''}>
                                                                <td className={`${previewCell} text-slate-500`}>{r.line}</td>
                                                                <td className={previewCell}>{r.student_number || '—'}</td>
                                                                <td className={`${previewCell} font-medium text-slate-900`}>{r.full_name || '—'}</td>
                                                                <td className={`${previewCell} capitalize`}>{r.gender || '—'}</td>
                                                                <td className={previewCell}>{r.year_level || '—'}</td>
                                                                <td className={previewCell}>{r.course || '—'}</td>
                                                                <td className={previewCell}>
                                                                    {r.errors.length === 0 ? (
                                                                        <span className="text-slate-500">OK</span>
                                                                    ) : (
                                                                        <span className="text-red-600">{r.errors.join(', ')}</span>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}

                                        {errors.csv && <p className={fieldError}>{errors.csv}</p>}
                                    </div>
                                )}

                                {studentErrors.length > 0 && (
                                    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                                        {studentErrors.map((message, i) => (
                                            <p key={i}>{message}</p>
                                        ))}
                                    </div>
                                )}

                                {data.students.length > 0 && (
                                    <div className="overflow-x-auto">
                                        <table className="w-full min-w-[38rem] border-collapse text-sm">
                                            <thead>
                                                <tr className="text-left text-xs font-semibold text-slate-600">
                                                    <th className="py-2">Full Name</th>
                                                    <th className="py-2">Student No.</th>
                                                    <th className="py-2">Gender</th>
                                                    <th className="py-2">Year</th>
                                                    <th className="py-2">Course</th>
                                                    <th className="py-2" />
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {data.students.map((row, i) => (
                                                    <tr key={i} className="border-t border-slate-100">
                                                        <td className="py-2 pr-2">
                                                            <input
                                                                type="text"
                                                                value={row.full_name}
                                                                aria-label={`Full name, row ${i + 1}`}
                                                                onChange={(e) => updateRow(i, 'full_name', e.target.value)}
                                                                placeholder="Last Name, First Name M.I."
                                                                className={tableInput}
                                                            />
                                                        </td>
                                                        <td className="py-2 pr-2">
                                                            <input
                                                                type="text"
                                                                value={row.student_number}
                                                                aria-label={`Student number, row ${i + 1}`}
                                                                onChange={(e) => updateRow(i, 'student_number', e.target.value)}
                                                                className={tableInput}
                                                            />
                                                        </td>
                                                        <td className="py-2 pr-2">
                                                            <select
                                                                value={row.gender}
                                                                aria-label={`Gender, row ${i + 1}`}
                                                                onChange={(e) => updateRow(i, 'gender', e.target.value)}
                                                                className={tableInput}
                                                            >
                                                                <option value="">—</option>
                                                                <option value="male">Male</option>
                                                                <option value="female">Female</option>
                                                            </select>
                                                        </td>
                                                        <td className="py-2 pr-2">
                                                            <select
                                                                value={row.year_level}
                                                                aria-label={`Year level, row ${i + 1}`}
                                                                onChange={(e) => updateRow(i, 'year_level', e.target.value)}
                                                                className={tableInput}
                                                            >
                                                                <option value="">—</option>
                                                                {Object.entries(YEAR_LABEL).map(([level, label]) => (
                                                                    <option key={level} value={level}>
                                                                        {label}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </td>
                                                        <td className="py-2 pr-2">
                                                            <input
                                                                type="text"
                                                                value={row.course}
                                                                aria-label={`Course, row ${i + 1}`}
                                                                onChange={(e) => updateRow(i, 'course', e.target.value.toUpperCase())}
                                                                placeholder="BSIT"
                                                                maxLength={20}
                                                                className={`${tableInput} w-20`}
                                                            />
                                                        </td>
                                                        <td className="py-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => removeRow(i)}
                                                                aria-label={`Remove row ${i + 1}`}
                                                                className="rounded-md p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:ring-2 focus-visible:ring-red-500/30 focus-visible:outline-none"
                                                            >
                                                                <Trash2 className="h-4 w-4" />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </FormSection>
                        </div>
                    </div>

                    <div className="mt-6 rounded-xl border border-slate-200 bg-white">
                        <FormSection step={4} title="Card color" description="Optional. Pick a color for this class card, or keep the automatic one.">
                            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                                <div>
                                    <ColorPicker value={data.color} onChange={handleColorChange} />

                                    {errors.color && <p className={fieldError}>{errors.color}</p>}
                                </div>

                                <div>
                                    <p className="mb-2 text-xs font-medium text-slate-500">Preview</p>

                                    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                                        <div
                                            className="relative px-4 py-6 transition-colors"
                                            style={{ backgroundColor: accent, color: accentText }}
                                        >
                                            <span
                                                className="absolute top-3 right-3 grid h-8 w-8 place-items-center rounded-full"
                                                style={{ backgroundColor: 'rgba(0,0,0,0.2)' }}
                                                aria-hidden="true"
                                            >
                                                <Settings className="h-4 w-4" />
                                            </span>

                                            <p className="truncate pr-10 text-xl leading-tight font-semibold">{selectedSubject?.code ?? 'CODE'}</p>
                                            <p className="mt-1.5 truncate text-base leading-tight font-medium">
                                                {selectedSubject?.title ?? 'Course title'}
                                            </p>
                                            <p className="mt-1 truncate text-xs opacity-90">{cardMeta}</p>
                                        </div>

                                        <div className="h-20 bg-white" />

                                        <div className="border-t border-slate-200 px-4 py-3 text-sm text-slate-500">
                                            {cardStudentCount} student{cardStudentCount === 1 ? '' : 's'}
                                        </div>
                                    </div>

                                    <p className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                                        <span
                                            className="inline-block h-2.5 w-2.5 rounded-full border border-black/5"
                                            style={{ backgroundColor: accent }}
                                        />
                                        {data.color ? `Using ${data.color.toUpperCase()}` : 'Automatic color'}
                                    </p>
                                </div>
                            </div>
                        </FormSection>
                    </div>

                    <div className="sticky bottom-4 z-30 mt-6 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className={`text-sm ${blocker ? 'text-slate-500' : 'text-slate-700'}`} aria-live="polite">
                            {blocker ?? (readySummary ? `Ready to add ${readySummary}.` : 'Ready to add this class.')}
                        </p>

                        <button type="submit" disabled={processing || blocker !== null} className={primaryButton}>
                            {processing ? 'Adding...' : 'Add Class'}
                        </button>
                    </div>
                </form>
            </div>
        </DashboardLayout>
    );
}