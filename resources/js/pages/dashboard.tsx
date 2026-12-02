import { Head, Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Building2,
    ChevronDown,
    ChevronRight,
    FilePlus,
    FileText,
    GraduationCap,
    Info,
    Layers,
    Library,
    PlusSquare,
    Search,
    Users,
    type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import ClassScheduleGrid from '../components/ClassScheduleGrid';
import DashboardLayout from '../layouts/dashboard-layout';

export type TermKey = 'prelim' | 'midterm' | 'finals' | 'final';

export interface TopStudentEntry {
    name: string;
    grade: number;
    studentNumber?: string | null;
}

interface ClassRecordRow {
    id: number;
    subject: string;
    subjectCode: string;
    subjectUnits: number;
    section: string;
    studentCount: number;
    completion: number;
    status: 'draft' | 'in_progress' | 'complete';
    lectureCode: string | null;
    lectureDays: string | null;
    lectureTime: string | null;
    lectureRoom: string | null;
    labCode: string | null;
    labDays: string | null;
    labTime: string | null;
    labRoom: string | null;
}

interface Stats {
    totalClasses: number;
    totalCourses: number;
    totalStudents: number;
    totalSubjects: number;
    totalUnits: number;
    pendingCount: number;
    classesToday: number;
    programsTaught: number;
}

interface WeightComponent {
    type: string;
    label: string;
    weight: number;
}

interface WeightTerm {
    period: 'prelim' | 'midterm' | 'finals';
    total: number;
    components: WeightComponent[];
}

interface TopPerformerCourse {
    classId: number;
    subjectCode: string;
    courseCode: string | null;
    subject: string;
    section: string;
    currentTerm?: TermKey;
    weights?: WeightTerm[];
    grades: Partial<Record<TermKey, TopStudentEntry[]>>;
}

interface SubjectGroup {
    key: string;
    subjectCode: string;
    subject: string;
    classes: TopPerformerCourse[];
}

type AttentionGroup = 'attendance' | 'scores';
type AttentionFilter = 'all' | AttentionGroup;
type AttentionPeriod = 'prelim' | 'midterm' | 'finals';

interface AttentionReason {
    group: AttentionGroup;
    label: string;
    detail: string | null;
    severity: number;
    period?: AttentionPeriod | null;
    type?: string | null;
}

interface AttentionStudent {
    key: string;
    enrollmentId: number;
    classId: number;
    name: string;
    studentNumber: string | null;
    courseCode: string | null;
    subjectCode: string;
    section: string;
    severity: number;
    reasons: AttentionReason[];
}

interface AttentionData {
    total: number;
    students: AttentionStudent[];
    rules: { absentPercent: number };
}

interface DashboardProps {
    classRecords: ClassRecordRow[];
    stats: Stats;
    topPerformers?: TopPerformerCourse[];
    passingGrade?: number;
    attention?: AttentionData;
}

type ViewMode = 'blocks' | 'courses';
type Scope = number | 'all';
type ActionKey = 'encode' | 'new' | 'records';
type RouteParam = string | number;

interface Selection {
    key: string;
    scope: Scope;
}

interface CardItem {
    id: string;
    title: string;
    subtitle: string;
    meta: string;
    footer: string | null;
    selection: Selection;
    classes: TopPerformerCourse[];
}

interface QuickAction {
    key: ActionKey;
    label: string;
    prompt: string;
    icon: LucideIcon;
    indexRoute: string;
    blockRoute: string;
    blockParams: (classId: number) => RouteParam[];
    direct?: boolean;
}

interface RankingInfo {
    termLabel: string;
    scopeLabel: string;
    total: number;
    shown: number;
    cutoff: number | null;
    topN: number;
}

const QUICK_ACTIONS: QuickAction[] = [
    {
        key: 'encode',
        label: 'Encode grades',
        prompt: 'Encode grades for',
        icon: PlusSquare,
        indexRoute: 'instructor.grade-encoding.index',
        blockRoute: 'instructor.grade-encoding.show',
        blockParams: (id) => [id, 'prelim'],
    },
    {
        key: 'new',
        label: 'Add new course',
        prompt: 'Add a new course',
        icon: FilePlus,
        indexRoute: 'instructor.classes.create',
        blockRoute: 'instructor.classes.create',
        blockParams: () => [],
        direct: true,
    },
    {
        key: 'records',
        label: 'View class records',
        prompt: 'View class record for',
        icon: FileText,
        indexRoute: 'instructor.class-records.index',
        blockRoute: 'instructor.class-records.show',
        blockParams: (id) => [id],
    },
];

const TERMS: { key: TermKey; label: string }[] = [
    { key: 'prelim', label: 'Prelim' },
    { key: 'midterm', label: 'Midterm' },
    { key: 'finals', label: 'Finals' },
    { key: 'final', label: 'Final grade' },
];

const TERM_ORDER: TermKey[] = ['prelim', 'midterm', 'finals'];

const TERM_LABELS: Record<WeightTerm['period'], string> = { prelim: 'Prelim', midterm: 'Midterm', finals: 'Finals' };

const VIEW_OPTIONS: { mode: ViewMode; label: string; title: string; icon: LucideIcon }[] = [
    { mode: 'blocks', label: 'Blocks', title: 'Top students per block', icon: Layers },
    { mode: 'courses', label: 'Courses', title: 'Top students per course', icon: Library },
];

const ATTENTION_FILTERS: { key: AttentionFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'attendance', label: 'Attendance' },
    { key: 'scores', label: 'Missing scores' },
];

const EMPTY_ATTENTION: AttentionData = { total: 0, students: [], rules: { absentPercent: 20 } };

const REASONS_SHOWN = 3;

const DEFAULT_TOP_N = 10;
const MIN_TOP_N = 1;
const MAX_TOP_N = 100;
const TOP_N_STORAGE_KEY = 'dashboard-top-n';

function clampTopN(value: number): number {
    if (!Number.isFinite(value)) return DEFAULT_TOP_N;
    return Math.min(MAX_TOP_N, Math.max(MIN_TOP_N, Math.round(value)));
}

function readStoredTopN(): number {
    try {
        const raw = typeof window !== 'undefined' ? window.localStorage.getItem(TOP_N_STORAGE_KEY) : null;
        return raw === null ? DEFAULT_TOP_N : clampTopN(Number(raw));
    } catch {
        return DEFAULT_TOP_N;
    }
}

function safeRoute(name: string, params?: RouteParam[]): string | null {
    try {
        return route(name, params as any);
    } catch {
        return null;
    }
}

function blockLabel(cr: ClassRecordRow): string {
    return [cr.lectureCode, cr.labCode].filter(Boolean).join('-') || cr.subjectCode;
}

function reasonHref(s: AttentionStudent, r: AttentionReason): string {
    const base = r.period && r.type ? safeRoute('instructor.classes.grading.encode', [s.classId, r.period, r.type]) : null;

    return base ? `${base}?student=${s.enrollmentId}` : '#';
}

function withRanks<T extends TopStudentEntry>(entries: T[]): (T & { rank: number })[] {
    let lastGrade: number | null = null;
    let lastRank = 0;

    return entries.map((e, i) => {
        const rank = e.grade === lastGrade ? lastRank : i + 1;
        lastGrade = e.grade;
        lastRank = rank;
        return { ...e, rank };
    });
}

function buildGroups(list: TopPerformerCourse[]): SubjectGroup[] {
    const map = new Map<string, SubjectGroup>();
    list.forEach((c) => {
        const existing = map.get(c.subjectCode);
        if (existing) existing.classes.push(c);
        else map.set(c.subjectCode, { key: c.subjectCode, subjectCode: c.subjectCode, subject: c.subject, classes: [c] });
    });
    return Array.from(map.values());
}

function formatWeight(value: number): string {
    return `${Number.isInteger(value) ? value : value.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}%`;
}

function ActionTile({ action, open }: { action: QuickAction; open: boolean }) {
    return (
        <>
            <div
                className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                    open ? 'border-blue-200 bg-white' : 'border-slate-200 group-hover:border-blue-200 group-hover:bg-blue-50'
                }`}
            >
                <action.icon className={`h-4 w-4 ${open ? 'text-blue-600' : 'text-slate-500 group-hover:text-blue-600'}`} />
            </div>
            <p className={`text-xs leading-tight font-medium ${open ? 'text-blue-700' : 'text-slate-700'}`}>{action.label}</p>
        </>
    );
}

interface TopNInputProps {
    text: string;
    suffix?: string;
    onText: (value: string) => void;
    onCommit: () => void;
}

function TopNInput({ text, suffix, onText, onCommit }: TopNInputProps) {
    return (
        <label className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <span>Top</span>
            <input
                type="number"
                inputMode="numeric"
                min={MIN_TOP_N}
                max={MAX_TOP_N}
                value={text}
                aria-label="Number of top students to show"
                onChange={(e) => onText(e.target.value)}
                onBlur={onCommit}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                        e.currentTarget.blur();
                    }
                }}
                className="h-6 w-12 rounded-md border border-slate-200 bg-white px-1 text-center text-xs font-medium text-slate-800 tabular-nums focus:border-blue-400 focus:ring-2 focus:ring-blue-100 focus:outline-none"
            />
            {suffix && <span>{suffix}</span>}
        </label>
    );
}

function TopInfo({ info }: { info?: RankingInfo | null }) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;

        const onDown = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);

        document.addEventListener('mousedown', onDown);
        window.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDown);
            window.removeEventListener('keydown', onKey);
        };
    }, [open]);

    return (
        <div ref={ref} className="relative shrink-0">
            <button
                type="button"
                aria-label="How top students are calculated"
                aria-expanded={open}
                title="How top students are calculated"
                onClick={() => setOpen((v) => !v)}
                className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:outline-none md:h-7 md:w-7 ${
                    open ? 'border-blue-200 bg-blue-50 text-blue-600' : 'border-slate-200 bg-white text-slate-400 hover:text-slate-700'
                }`}
            >
                <Info className="h-3.5 w-3.5" />
            </button>

            {open && (
                <div className="absolute top-full right-0 z-30 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-4 shadow-md">
                    <h3 className="text-sm font-semibold text-slate-900">How top students are ranked</h3>

                    <ul className="mt-2 space-y-2 text-xs leading-relaxed text-slate-600">
                        <li>
                            <span className="font-medium text-slate-800">Term grades.</span> Prelim, Midterm and Finals are calculated from the scores
                            you have encoded so far, using the component weights set for each class.
                        </li>
                        <li>
                            <span className="font-medium text-slate-800">Final grade.</span> It combines the three terms and only appears once all
                            three are complete.
                        </li>
                        <li>
                            <span className="font-medium text-slate-800">Ranking.</span> Students are sorted from the highest grade to the lowest.
                            Students with the same grade share a rank, and everyone tied at the last place is shown, so the list can be longer than
                            the number you set.
                        </li>
                        <li>
                            <span className="font-medium text-slate-800">Blocks and courses.</span> Blocks ranks students inside one block. Courses
                            combines every block of the same subject.
                        </li>
                        <li>
                            <span className="font-medium text-slate-800">Not listed.</span> Students with no grade yet for the selected term.
                        </li>
                    </ul>

                    {info && (
                        <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
                            <p className="font-medium text-slate-800">
                                This view: {info.termLabel}, {info.scopeLabel}
                            </p>
                            <p className="mt-1">
                                {info.total} {info.total === 1 ? 'student has' : 'students have'} a grade. Top {info.topN}
                                {info.cutoff !== null ? (
                                    <>
                                        {' '}
                                        starts at <span className="font-semibold text-slate-900 tabular-nums">{info.cutoff.toFixed(2)}</span>
                                    </>
                                ) : (
                                    ' includes everyone graded'
                                )}
                                . Showing {info.shown}.
                            </p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

function GradeInfo({ classes, passingGrade }: { classes: TopPerformerCourse[]; passingGrade?: number }) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;

        const onDown = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);

        document.addEventListener('mousedown', onDown);
        window.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDown);
            window.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const multiple = classes.length > 1;

    return (
        <div ref={ref} className="absolute top-2.5 right-2.5">
            <button
                type="button"
                aria-label="How grades are computed"
                aria-expanded={open}
                title="How grades are computed"
                onClick={() => setOpen((v) => !v)}
                className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:outline-none md:h-7 md:w-7 ${
                    open ? 'border-blue-200 bg-blue-50 text-blue-600' : 'border-slate-200 bg-white text-slate-400 hover:text-slate-700'
                }`}
            >
                <Info className="h-3.5 w-3.5" />
            </button>

            {open && (
                <div className="absolute top-full right-0 z-30 mt-2 max-h-[70vh] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 text-left shadow-md">
                    <h3 className="text-sm font-semibold text-slate-900">How grades are computed</h3>

                    <div className="mt-3 space-y-3">
                        {classes.map((c) => (
                            <div key={c.classId} className="rounded-lg bg-slate-50 px-3 py-2.5">
                                <p className="text-xs font-medium text-slate-800">
                                    {multiple ? `${c.section} | ` : 'Weights | '}
                                    {c.courseCode ?? c.subjectCode}
                                </p>
                                <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
                                    {(c.weights ?? []).map((w) => (
                                        <li key={w.period}>
                                            <span className="font-medium text-slate-800">{TERM_LABELS[w.period]}:</span>{' '}
                                            {w.components.length === 0
                                                ? 'no enabled components (INC)'
                                                : w.components.map((x) => `${x.label} ${formatWeight(x.weight)}`).join(', ')}
                                            {w.components.length > 0 && w.total !== 100 && (
                                                <span className="text-slate-400"> (total {formatWeight(w.total)}, scaled to 100%)</span>
                                            )}
                                        </li>
                                    ))}
                                    {(c.weights ?? []).length === 0 && <li className="text-slate-400">Weights not available.</li>}
                                </ul>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

function AttentionRow({ student, reasons, onNavigate }: { student: AttentionStudent; reasons: AttentionReason[]; onNavigate: () => void }) {
    const [expanded, setExpanded] = useState(false);

    const shown = expanded ? reasons : reasons.slice(0, REASONS_SHOWN);
    const hidden = reasons.length - shown.length;
    const urgent = student.reasons.some((r) => r.severity >= 3);

    return (
        <li className={`border-l-2 px-4 py-3 ${urgent ? 'border-l-red-500' : 'border-l-transparent'}`}>
            <Link href={reasonHref(student, reasons[0])} onClick={onNavigate} className="block min-w-0 hover:text-blue-700">
                <p className="truncate text-sm font-medium text-slate-900">{student.name}</p>
                <p className="truncate text-xs text-slate-500">
                    {[student.studentNumber, student.courseCode ?? student.subjectCode, student.section].filter(Boolean).join(' | ')}
                </p>
            </Link>

            <ul className="mt-1.5 space-y-0.5">
                {shown.map((r, i) => (
                    <li key={r.label + i}>
                        <Link
                            href={reasonHref(student, r)}
                            onClick={onNavigate}
                            className="group -mx-1 flex items-start justify-between gap-2 rounded px-1 py-0.5 transition-colors hover:bg-slate-50"
                        >
                            <span className="min-w-0 text-xs leading-relaxed">
                                <span className={`font-medium ${r.severity >= 3 ? 'text-red-600' : 'text-slate-700'}`}>{r.label}</span>
                                {r.detail && <span className="text-slate-500"> | {r.detail}</span>}
                            </span>
                            <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-300 transition-colors group-hover:text-slate-500" />
                        </Link>
                    </li>
                ))}
            </ul>

            {reasons.length > REASONS_SHOWN && (
                <button type="button" onClick={() => setExpanded((v) => !v)} className="mt-1 text-xs font-medium text-blue-600 hover:text-blue-700">
                    {expanded ? 'Show less' : `Show ${hidden} more`}
                </button>
            )}
        </li>
    );
}

function AttentionCard({ data, classes }: { data: AttentionData; classes: ClassRecordRow[] }) {
    const [open, setOpen] = useState(false);
    const [filter, setFilter] = useState<AttentionFilter>('all');
    const [blockId, setBlockId] = useState<number | 'all'>('all');
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;

        const onDown = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);

        document.addEventListener('mousedown', onDown);
        window.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDown);
            window.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const urgent = useMemo(() => data.students.filter((s) => s.reasons.some((r) => r.severity >= 3)).length, [data.students]);

    const blocks = useMemo(() => {
        const flagged = new Map<number, number>();
        data.students.forEach((s) => flagged.set(s.classId, (flagged.get(s.classId) ?? 0) + 1));

        return classes
            .map((cr) => ({ id: cr.id, label: blockLabel(cr), section: cr.section, count: flagged.get(cr.id) ?? 0 }))
            .sort((a, b) => a.section.localeCompare(b.section) || a.label.localeCompare(b.label));
    }, [classes, data.students]);

    const scoped = useMemo(() => (blockId === 'all' ? data.students : data.students.filter((s) => s.classId === blockId)), [data.students, blockId]);

    const shownTotal = blockId === 'all' ? data.total : scoped.length;

    const counts = useMemo(() => {
        const base: Record<AttentionFilter, number> = { all: scoped.length, attendance: 0, scores: 0 };

        scoped.forEach((s) => {
            (['attendance', 'scores'] as AttentionGroup[]).forEach((g) => {
                if (s.reasons.some((r) => r.group === g)) base[g] += 1;
            });
        });

        return base;
    }, [scoped]);

    const visible = useMemo(
        () =>
            scoped
                .map((s) => ({ student: s, reasons: filter === 'all' ? s.reasons : s.reasons.filter((r) => r.group === filter) }))
                .filter((row) => row.reasons.length > 0),
        [scoped, filter],
    );

    const hasStudents = data.students.length > 0;

    return (
        <div ref={ref} className="relative">
            {hasStudents ? (
                <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpen((v) => !v)}
                    className={`flex h-full w-full flex-col rounded-xl border bg-white p-3 text-left transition-colors md:p-4 ${
                        open ? 'border-blue-300' : 'border-slate-200 hover:border-slate-300'
                    }`}
                >
                    <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs text-slate-500">Need attention</p>
                        <AlertTriangle className={`h-4 w-4 shrink-0 ${urgent > 0 ? 'text-red-500' : 'text-slate-400'}`} />
                    </div>

                    <div className="mt-1.5 flex items-end justify-between gap-2">
                        <p className="text-xl font-semibold text-slate-900 tabular-nums md:text-2xl">{data.total}</p>

                        <span className="inline-flex shrink-0 items-center gap-0.5 pb-0.5 text-xs font-medium text-blue-600">
                            Review
                            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
                        </span>
                    </div>
                </button>
            ) : (
                <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-3 md:p-4">
                    <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs text-slate-500">Need attention</p>
                        <AlertTriangle className="h-4 w-4 shrink-0 text-slate-400" />
                    </div>
                    <div className="mt-1.5 flex items-baseline gap-2">
                        <p className="text-xl font-semibold text-slate-900 tabular-nums md:text-2xl">0</p>
                        <span className="text-xs text-slate-400">All clear</span>
                    </div>
                </div>
            )}

            {open && hasStudents && (
                <div className="absolute top-full right-0 z-30 mt-2 w-[30rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-md">
                    <div className="px-4 pt-4">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <h3 className="text-sm font-semibold text-slate-900">Students who need attention</h3>
                                <p className="mt-0.5 text-xs text-slate-500">Attendance and scores recorded so far this term, listed A to Z.</p>
                            </div>
                            <span className="shrink-0 text-xs text-slate-500 tabular-nums">
                                {shownTotal} {shownTotal === 1 ? 'student' : 'students'}
                            </span>
                        </div>

                        {blocks.length > 0 && (
                            <label className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                                <span className="shrink-0">Block</span>
                                <select
                                    value={blockId}
                                    onChange={(e) => {
                                        setBlockId(e.target.value === 'all' ? 'all' : Number(e.target.value));
                                        setFilter('all');
                                    }}
                                    className="h-8 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-800 focus:border-blue-400 focus:ring-2 focus:ring-blue-100 focus:outline-none"
                                >
                                    <option value="all">All blocks ({data.total})</option>
                                    {blocks.map((b) => (
                                        <option key={b.id} value={b.id}>
                                            {b.section} | {b.label} ({b.count})
                                        </option>
                                    ))}
                                </select>
                            </label>
                        )}

                        <div
                            className="-mx-4 mt-3 flex gap-1 overflow-x-auto border-b border-slate-200 px-4"
                            role="group"
                            aria-label="Filter by reason"
                        >
                            {ATTENTION_FILTERS.map(({ key, label }) => {
                                const active = filter === key;

                                return (
                                    <button
                                        key={key}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() => setFilter(key)}
                                        className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-2 text-xs font-medium whitespace-nowrap transition ${
                                            active ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                                        }`}
                                    >
                                        {label}
                                        <span className="text-slate-400 tabular-nums">{counts[key]}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {visible.length === 0 ? (
                        <p className="px-4 py-10 text-center text-xs text-slate-400">No students in this group.</p>
                    ) : (
                        <ul className="max-h-[24rem] divide-y divide-slate-100 overflow-y-auto">
                            {visible.map((row) => (
                                <AttentionRow key={row.student.key} student={row.student} reasons={row.reasons} onNavigate={() => setOpen(false)} />
                            ))}
                        </ul>
                    )}

                    <div className="border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-[11px] leading-relaxed text-slate-500">
                        Flagged when absences reach {data.rules.absentPercent}% of recorded sessions, or a score is missing for an item you have
                        already graded for someone else. Grade problems and dropped students are not listed. A reason disappears once the score is
                        encoded.
                    </div>
                </div>
            )}
        </div>
    );
}

export default function Dashboard({ classRecords, stats, topPerformers = [], passingGrade, attention = EMPTY_ATTENTION }: DashboardProps) {
    const [selection, setSelection] = useState<Selection | null>(null);
    const [termOverride, setTermOverride] = useState<TermKey | null>(null);
    const [viewMode, setViewMode] = useState<ViewMode>('blocks');
    const [openAction, setOpenAction] = useState<ActionKey | null>(null);
    const [query, setQuery] = useState('');
    const [topN, setTopN] = useState<number>(() => readStoredTopN());
    const [topNText, setTopNText] = useState<string>(() => String(readStoredTopN()));
    const quickRef = useRef<HTMLDivElement>(null);

    const commitTopN = () => {
        const next = topNText.trim() === '' ? DEFAULT_TOP_N : clampTopN(Number(topNText));

        setTopN(next);
        setTopNText(String(next));

        try {
            window.localStorage.setItem(TOP_N_STORAGE_KEY, String(next));
        } catch {
            return;
        }
    };

    useEffect(() => {
        if (!openAction) return;

        const onDown = (e: MouseEvent) => {
            if (quickRef.current && !quickRef.current.contains(e.target as Node)) setOpenAction(null);
        };
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenAction(null);

        document.addEventListener('mousedown', onDown);
        window.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDown);
            window.removeEventListener('keydown', onKey);
        };
    }, [openAction]);

    const groups = useMemo(() => buildGroups(topPerformers), [topPerformers]);

    const sortedBlocks = useMemo(() => [...classRecords].sort((a, b) => blockLabel(a).localeCompare(blockLabel(b))), [classRecords]);

    const activeAction = QUICK_ACTIONS.find((a) => a.key === openAction) ?? null;

    const visibleBlocks = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return sortedBlocks;
        return sortedBlocks.filter((cr) => `${blockLabel(cr)} ${cr.subject} ${cr.section}`.toLowerCase().includes(q));
    }, [sortedBlocks, query]);

    const cards = useMemo<CardItem[]>(() => {
        if (viewMode === 'courses') {
            return groups.map((g) => ({
                id: g.key,
                title: g.subjectCode,
                subtitle: g.subject,
                meta: g.classes.length > 1 ? `${g.classes.length} blocks` : g.classes[0].section,
                footer: g.classes.length === 1 ? g.classes[0].courseCode : null,
                selection: { key: g.key, scope: 'all' },
                classes: g.classes,
            }));
        }

        return groups.flatMap((g) =>
            g.classes.map((c) => ({
                id: `class-${c.classId}`,
                title: c.courseCode ?? c.subjectCode,
                subtitle: c.subject,
                meta: c.section,
                footer: c.courseCode ? c.subjectCode : null,
                selection: { key: g.key, scope: c.classId },
                classes: [c],
            })),
        );
    }, [groups, viewMode]);

    const detailGroup = selection ? (groups.find((g) => g.key === selection.key) ?? null) : null;
    const isCourse = selection?.scope === 'all';

    const detailClasses = useMemo(() => {
        if (!detailGroup || !selection) return [];
        return selection.scope === 'all' ? detailGroup.classes : detailGroup.classes.filter((c) => c.classId === selection.scope);
    }, [detailGroup, selection]);

    const defaultTerm = useMemo<TermKey>(() => {
        const latest = detailClasses.reduce((max, c) => Math.max(max, TERM_ORDER.indexOf(c.currentTerm ?? 'prelim')), 0);
        return TERM_ORDER[latest];
    }, [detailClasses]);

    const term = termOverride ?? defaultTerm;

    const detailCode = isCourse ? detailGroup?.subjectCode : (detailClasses[0]?.courseCode ?? detailGroup?.subjectCode);

    const ranking = useMemo(() => {
        const merged = detailClasses
            .flatMap((c) =>
                (c.grades[term] ?? []).map((e) => ({
                    ...e,
                    section: c.section,
                    code: c.courseCode ?? c.subjectCode,
                })),
            )
            .sort((a, b) => b.grade - a.grade);

        const cutoff = merged.length > topN ? merged[topN - 1].grade : null;
        const limited = cutoff === null ? merged : merged.filter((e) => e.grade >= cutoff);

        return { rows: withRanks(limited), total: merged.length, cutoff };
    }, [detailClasses, term, topN]);

    const entries = ranking.rows;

    const termLabel = TERMS.find((t) => t.key === term)?.label.toLowerCase();

    const detailInfo: RankingInfo | null = detailGroup
        ? {
              termLabel: TERMS.find((t) => t.key === term)?.label ?? '',
              scopeLabel: isCourse ? `all blocks of ${detailGroup.subjectCode}` : (detailClasses[0]?.section ?? ''),
              total: ranking.total,
              shown: entries.length,
              cutoff: ranking.cutoff,
              topN,
          }
        : null;

    const statCards = [
        { label: 'Courses', value: stats.totalCourses, icon: GraduationCap },
        { label: 'Students', value: stats.totalStudents, icon: Users },
        { label: 'Programs', value: stats.programsTaught, icon: Building2 },
    ];

    return (
        <DashboardLayout>
            <Head title="Dashboard" />

            <h1 className="mb-4 text-xl font-semibold text-slate-900 md:mb-6 md:text-2xl">Dashboard</h1>

            <div className="mb-4 grid grid-cols-1 gap-2 md:mb-6 md:gap-4 lg:grid-cols-3">
                <div className="grid grid-cols-3 gap-2 md:gap-4 lg:col-span-2">
                    {statCards.map((s) => (
                        <div key={s.label} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 md:p-4">
                            <div className="flex items-center justify-between gap-2">
                                <p className="truncate text-xs text-slate-500">{s.label}</p>
                                <s.icon className="h-4 w-4 shrink-0 text-slate-400" />
                            </div>
                            <p className="mt-1.5 text-xl font-semibold text-slate-900 tabular-nums md:text-2xl">{s.value}</p>
                        </div>
                    ))}
                </div>

                <AttentionCard data={attention} classes={classRecords} />
            </div>

            <div className="grid grid-cols-1 items-stretch gap-4 md:gap-6 lg:grid-cols-3">
                <div className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white lg:col-span-2">
                    <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 md:px-5 md:py-4">
                        <div className="min-w-0">
                            <h2 className="truncate font-semibold text-slate-900">My teaching load this term</h2>
                            <p className="mt-0.5 text-sm text-slate-500">
                                <span className="font-medium text-slate-700 tabular-nums">{stats.classesToday}</span>{' '}
                                {stats.classesToday === 1 ? 'class' : 'classes'} today
                            </p>
                        </div>
                        <Link href={route('instructor.classes.index')} className="shrink-0 text-sm font-medium text-blue-600 hover:text-blue-700">
                            View all
                        </Link>
                    </div>

                    {classRecords.length === 0 ? (
                        <div className="px-6 py-12 text-center md:py-16">
                            <p className="mb-3 text-sm text-slate-500">No classes for this term yet.</p>
                            <Link
                                href={route('instructor.classes.create')}
                                className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700"
                            >
                                Add your first class
                            </Link>
                        </div>
                    ) : (
                        <div className="flex min-w-0 flex-1 flex-col p-3 md:p-4">
                            <div className="flex-1 overflow-x-auto">
                                <div className="flex h-full min-w-[34rem] flex-col lg:min-w-0">
                                    <ClassScheduleGrid classRecords={classRecords} />
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="flex min-w-0 flex-col gap-4 md:gap-6">
                    <div ref={quickRef} className="relative">
                        <div className="rounded-xl border border-slate-200 bg-white">
                            <div className="border-b border-slate-200 px-4 py-3">
                                <h2 className="text-sm font-semibold text-slate-900">Quick actions</h2>
                            </div>
                            <div className="grid grid-cols-3 divide-x divide-slate-100">
                                {QUICK_ACTIONS.map((action) => {
                                    const isOpen = openAction === action.key;
                                    const base = 'group flex flex-col items-center gap-2 px-2 py-4 text-center transition-colors';

                                    if (action.direct) {
                                        return (
                                            <Link
                                                key={action.key}
                                                href={safeRoute(action.indexRoute) ?? '#'}
                                                onClick={() => setOpenAction(null)}
                                                className={`${base} hover:bg-slate-50`}
                                            >
                                                <ActionTile action={action} open={false} />
                                            </Link>
                                        );
                                    }

                                    return (
                                        <button
                                            key={action.key}
                                            type="button"
                                            aria-expanded={isOpen}
                                            onClick={() => {
                                                setQuery('');
                                                setOpenAction(isOpen ? null : action.key);
                                            }}
                                            className={`${base} ${isOpen ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
                                        >
                                            <ActionTile action={action} open={isOpen} />
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {activeAction && (
                            <div className="absolute top-full right-0 left-0 z-30 mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-md">
                                <div className="border-b border-slate-100 px-4 py-3">
                                    <h3 className="text-sm font-semibold text-slate-900">{activeAction.prompt}</h3>
                                    <p className="mt-0.5 text-xs text-slate-500">Pick a block</p>
                                </div>

                                {sortedBlocks.length > 5 && (
                                    <div className="border-b border-slate-100 px-3 py-2">
                                        <div className="relative">
                                            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                            <input
                                                type="text"
                                                value={query}
                                                onChange={(e) => setQuery(e.target.value)}
                                                placeholder="Search code, subject or section"
                                                className="w-full rounded-md border border-slate-200 py-2 pr-3 pl-8 text-xs text-slate-700 placeholder:text-slate-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-100 focus:outline-none md:py-1.5"
                                            />
                                        </div>
                                    </div>
                                )}

                                <ul className="max-h-[50vh] divide-y divide-slate-100 overflow-y-auto md:max-h-64">
                                    {sortedBlocks.length === 0 ? (
                                        <li className="px-4 py-5 text-center">
                                            <p className="mb-1.5 text-xs text-slate-500">No classes for this term yet.</p>
                                            <Link
                                                href={safeRoute('instructor.classes.create') ?? '#'}
                                                onClick={() => setOpenAction(null)}
                                                className="text-xs font-medium text-blue-600 hover:text-blue-700"
                                            >
                                                Add a course
                                            </Link>
                                        </li>
                                    ) : visibleBlocks.length === 0 ? (
                                        <li className="px-4 py-5 text-center text-xs text-slate-400">No blocks match your search.</li>
                                    ) : (
                                        visibleBlocks.map((cr) => {
                                            const href =
                                                safeRoute(activeAction.blockRoute, activeAction.blockParams(cr.id)) ??
                                                safeRoute(activeAction.indexRoute) ??
                                                '#';

                                            return (
                                                <li key={cr.id}>
                                                    <Link
                                                        href={href}
                                                        onClick={() => setOpenAction(null)}
                                                        className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50 md:py-2.5"
                                                    >
                                                        <div className="min-w-0">
                                                            <p className="truncate text-sm font-semibold text-slate-800">{blockLabel(cr)}</p>
                                                            <p className="truncate text-xs text-slate-500">{cr.subject}</p>
                                                        </div>
                                                        <div className="shrink-0 text-right">
                                                            <p className="text-xs font-medium text-slate-600">{cr.section}</p>
                                                            <p className="text-xs text-slate-500">
                                                                {cr.studentCount} {cr.studentCount === 1 ? 'student' : 'students'}
                                                            </p>
                                                        </div>
                                                    </Link>
                                                </li>
                                            );
                                        })
                                    )}
                                </ul>

                                <Link
                                    href={safeRoute(activeAction.indexRoute) ?? '#'}
                                    onClick={() => setOpenAction(null)}
                                    className="block border-t border-slate-100 px-4 py-3 text-xs font-medium text-blue-600 transition-colors hover:bg-slate-50 hover:text-blue-700 md:py-2.5"
                                >
                                    View all classes
                                </Link>
                            </div>
                        )}
                    </div>

                    <div className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white">
                        {detailGroup && selection ? (
                            <>
                                <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-3 md:gap-3 md:px-5 md:py-4">
                                    <button
                                        type="button"
                                        onClick={() => setSelection(null)}
                                        aria-label="Back"
                                        title="Back"
                                        className="shrink-0 rounded-md p-2 text-slate-400 transition hover:bg-slate-50 hover:text-slate-600 md:p-1.5"
                                    >
                                        <ArrowLeft className="h-4 w-4" />
                                    </button>
                                    <div className="min-w-0 flex-1">
                                        <h2 className="truncate font-semibold text-slate-900">
                                            {detailCode} — {detailGroup.subject}
                                        </h2>
                                        <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-slate-500">
                                            <span className="truncate">
                                                {isCourse
                                                    ? `Course | ${detailGroup.classes.length} ${detailGroup.classes.length === 1 ? 'block' : 'blocks'}`
                                                    : (detailClasses[0]?.section ?? '')}
                                            </span>
                                            <span aria-hidden="true">|</span>
                                            <TopNInput text={topNText} onText={setTopNText} onCommit={commitTopN} />
                                        </div>
                                    </div>
                                    <TopInfo info={detailInfo} />
                                </div>

                                <div className="flex gap-1 overflow-x-auto border-b border-slate-200 px-3 md:px-5">
                                    {TERMS.map((t) => (
                                        <button
                                            key={t.key}
                                            type="button"
                                            onClick={() => setTermOverride(t.key)}
                                            className={`-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition ${
                                                term === t.key
                                                    ? 'border-blue-600 text-blue-600'
                                                    : 'border-transparent text-slate-500 hover:text-slate-800'
                                            }`}
                                        >
                                            {t.label}
                                        </button>
                                    ))}
                                </div>

                                <div className="divide-y divide-slate-100 p-1.5 md:p-2">
                                    {entries.length === 0 ? (
                                        <p className="px-3 py-6 text-center text-xs text-slate-400">
                                            {term === 'final'
                                                ? 'Final grade appears once Prelim, Midterm and Finals are all complete.'
                                                : `No ${termLabel} scores entered yet.`}
                                        </p>
                                    ) : (
                                        entries.map((e, i) => (
                                            <div key={e.name + i} className="flex items-center gap-3 px-2 py-2.5 md:px-3">
                                                <span className="w-5 shrink-0 text-center text-xs font-medium text-slate-400 tabular-nums">
                                                    {e.rank}
                                                </span>
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate text-sm font-medium text-slate-800">{e.name}</p>
                                                    <p className="truncate text-xs text-slate-500">
                                                        {[e.studentNumber, e.code, e.section].filter(Boolean).join(' | ')}
                                                    </p>
                                                </div>
                                                <span className="shrink-0 text-sm font-semibold text-slate-900 tabular-nums">
                                                    {e.grade.toFixed(2)}
                                                </span>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 md:px-5 md:py-4">
                                    <div className="min-w-0">
                                        <h2 className="truncate font-semibold text-slate-900">Top performing students</h2>
                                        <div className="mt-0.5">
                                            <TopNInput
                                                text={topNText}
                                                suffix={viewMode === 'blocks' ? 'per block' : 'per course'}
                                                onText={setTopNText}
                                                onCommit={commitTopN}
                                            />
                                        </div>
                                    </div>

                                    <div className="flex shrink-0 items-center gap-2">
                                        {groups.length > 0 && (
                                            <div
                                                className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5"
                                                role="group"
                                                aria-label="View"
                                            >
                                                {VIEW_OPTIONS.map(({ mode, label, title, icon: Icon }) => {
                                                    const active = viewMode === mode;

                                                    return (
                                                        <button
                                                            key={mode}
                                                            type="button"
                                                            aria-pressed={active}
                                                            aria-label={label}
                                                            title={title}
                                                            onClick={() => setViewMode(mode)}
                                                            className={`flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors md:h-7 ${
                                                                active ? 'bg-slate-100 text-slate-900' : 'text-slate-400 hover:text-slate-700'
                                                            }`}
                                                        >
                                                            <Icon className="h-3.5 w-3.5" />
                                                            {active && <span>{label}</span>}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        )}

                                        <TopInfo />
                                    </div>
                                </div>

                                {groups.length === 0 ? (
                                    <p className="px-5 py-6 text-center text-xs text-slate-400">No grade data yet for this term.</p>
                                ) : (
                                    <div className="grid grid-cols-1 gap-3 p-3 md:grid-cols-3 md:p-4 lg:grid-cols-2">
                                        {cards.map((c) => (
                                            <div key={c.id} className="relative min-w-0">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setTermOverride(null);
                                                        setSelection(c.selection);
                                                    }}
                                                    className={`flex w-full min-w-0 flex-col gap-1 rounded-lg border border-slate-200 py-3 pl-3.5 text-left transition-colors hover:border-blue-300 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none ${
                                                        viewMode === 'blocks' ? 'pr-12' : 'pr-3.5'
                                                    }`}
                                                >
                                                    <p className="truncate text-sm font-semibold text-slate-800">{c.title}</p>
                                                    <p className="truncate text-xs text-slate-600">{c.subtitle}</p>
                                                    <p className="truncate text-xs text-slate-500">{c.meta}</p>
                                                    {c.footer && (
                                                        <p className="mt-1 truncate border-t border-slate-100 pt-1.5 text-xs font-medium text-slate-500">
                                                            {c.footer}
                                                        </p>
                                                    )}
                                                </button>

                                                {viewMode === 'blocks' && <GradeInfo classes={c.classes} passingGrade={passingGrade} />}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
}