import { Head, Link, router, usePage } from '@inertiajs/react';
import { ArrowLeft, Lock, Pencil, Plus, Settings2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import NumberInput from '@/components/number-input';
import type { AttendanceCode, ComponentType, Decimal, Period } from '@/types/classes';
import DashboardLayout from '../../../layouts/dashboard-layout';
import AttendanceScalePanel from './AttendanceScalePanel';

interface EncodingItem {
    id: number;
    name: string;
    maxScore: Decimal | null;
    passingPercent: Decimal | null;
    zeroEquivalent: Decimal | null;
}

interface EncodingRow {
    enrollmentId: number;
    studentNumber: string | null;
    fullName: string;
    locked: boolean;
    scores: Record<string, Decimal | AttendanceCode | null>;
}

interface AttendanceScale {
    present: number | null;
    late: number | null;
    excused: number | null;
    absent: number | null;
}

interface Props {
    classRecord: { id: number; subject: string };
    period: Period;
    type: ComponentType;
    isAttendance: boolean;
    weightPercent: number;
    componentId: number | null;
    termIsActive: boolean;
    items: EncodingItem[];
    rows: EncodingRow[];
    attendanceScale: AttendanceScale | null;
}

const TYPE_LABELS: Record<ComponentType, string> = {
    quiz: 'Quiz',
    attendance: 'Attendance',
    class_participation: 'Class participation',
    graded_recitation: 'Graded recitation',
    assignment: 'Assignment',
    activity: 'Activity',
    project: 'Project',
    exam: 'Exam',
};

const PERIOD_LABELS: Record<Period, string> = {
    prelim: 'Prelim',
    midterm: 'Midterm',
    finals: 'Finals',
};

const NAME_PREFIX: Record<ComponentType, string> = {
    quiz: 'Quiz',
    attendance: 'Day',
    class_participation: 'Class Participation',
    graded_recitation: 'Graded Recitation',
    assignment: 'Assignment',
    activity: 'Activity',
    project: 'Project',
    exam: 'Exam',
};

const ATTENDANCE_OPTIONS: { code: AttendanceCode; label: string }[] = [
    { code: 'P', label: 'Present' },
    { code: 'L', label: 'Late' },
    { code: 'E', label: 'Excused' },
    { code: 'A', label: 'Absent' },
];

const DEFAULT_ATTENDANCE_EQUIVALENTS: Record<string, number> = { P: 100, L: 90, E: 85, A: 65 };

const DIRECT_GRADE_TYPES: ComponentType[] = ['activity', 'project', 'assignment', 'class_participation', 'graded_recitation'];
const TRANSMUTATION_TYPES: ComponentType[] = ['quiz', 'exam'];

const HIGHLIGHT_MS = 5000;

const cellKey = (enrollmentId: number, itemId: number) => `${enrollmentId}-${itemId}`;

function toCell(raw: Decimal | AttendanceCode | null | undefined, isAttendance: boolean): string {
    if (raw === null || raw === undefined || raw === '') return '';
    return isAttendance ? String(raw) : String(Number(raw));
}

// The lowest score that still counts as passing, e.g. 10 items at 60% -> 6.
// The small offset keeps a percent rounded to 2 decimals (5 of 7 = 71.43%) from pushing the score up by one.
function passingPoints(maxScore: number, passingPercent: number): number | null {
    if (!(maxScore > 0) || Number.isNaN(passingPercent)) return null;
    return Math.max(0, Math.min(maxScore, Math.ceil((maxScore * passingPercent) / 100 - 0.01)));
}

function percentFromPoints(points: number, maxScore: number): number {
    return Math.round((points / maxScore) * 10000) / 100;
}

function transmute(rawScore: number, maxScore: number, passingPercent: number, zeroEquivalent: number): number | null {
    if (maxScore <= 0) return null;

    const passingScore = passingPoints(maxScore, passingPercent) ?? 0;
    const rawPercent = (rawScore / maxScore) * 100;

    if (rawScore >= passingScore) {
        if (passingPercent >= 100) return 100;
        return 75 + ((rawPercent - passingPercent) / (100 - passingPercent)) * 25;
    }

    if (passingPercent <= 0) return zeroEquivalent;

    return zeroEquivalent + (rawPercent / passingPercent) * (75 - zeroEquivalent);
}

function itemPercent(
    item: EncodingItem,
    raw: string,
    type: ComponentType,
    isAttendance: boolean,
    equivalents: Record<string, number>,
): number | null {
    if (raw === '') return null;

    if (isAttendance) {
        return equivalents[raw] ?? null;
    }

    const score = Number(raw);
    const max = item.maxScore !== null ? Number(item.maxScore) : DIRECT_GRADE_TYPES.includes(type) ? 100 : null;

    if (max === null || max === 0 || Number.isNaN(score)) return null;

    if (TRANSMUTATION_TYPES.includes(type)) {
        const passing = item.passingPercent !== null ? Number(item.passingPercent) : 60;
        const zeroEq = item.zeroEquivalent !== null ? Number(item.zeroEquivalent) : 60;
        return transmute(score, max, passing, zeroEq);
    }

    return (score / max) * 100;
}

function rowAverage(
    row: EncodingRow,
    items: EncodingItem[],
    values: Record<string, string>,
    type: ComponentType,
    isAttendance: boolean,
    equivalents: Record<string, number>,
): number | null {
    const percents = items
        .map((item) => itemPercent(item, values[cellKey(row.enrollmentId, item.id)] ?? '', type, isAttendance, equivalents))
        .filter((n): n is number => n !== null);

    if (percents.length === 0) return null;

    return percents.reduce((a, b) => a + b, 0) / percents.length;
}

// Attendance columns are named by date; show them as "Nov 13" instead of "2026-11-13".
function columnLabel(item: EncodingItem, isAttendance: boolean): string {
    if (isAttendance && /^\d{4}-\d{2}-\d{2}$/.test(item.name)) {
        return new Date(`${item.name}T00:00:00`).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
    }
    return item.name;
}

const dialogInput =
    'w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none';

/* One dialog for both adding and editing a column. */
function ItemDialog({
    item,
    componentId,
    type,
    isAttendance,
    nextIndex,
    onClose,
}: {
    item: EncodingItem | null;
    componentId: number;
    type: ComponentType;
    isAttendance: boolean;
    nextIndex: number;
    onClose: () => void;
}) {
    const usesTransmutation = TRANSMUTATION_TYPES.includes(type);
    const todayIso = new Date().toISOString().slice(0, 10);

    const startMax = item?.maxScore != null ? Number(item.maxScore) : type === 'quiz' ? 10 : 50;
    const startPercent = item?.passingPercent != null ? Number(item.passingPercent) : 60;

    const [name, setName] = useState(item ? item.name : isAttendance ? todayIso : `${NAME_PREFIX[type]} ${nextIndex}`);
    // "Total no. of items", the passing score and the passing % depend on each other.
    // The percent is what gets saved; the passing score is a second way to type it.
    const [maxScore, setMaxScore] = useState(String(startMax));
    const [passing, setPassing] = useState(String(startPercent));
    const [passPoints, setPassPoints] = useState(String(passingPoints(startMax, startPercent) ?? ''));
    const [zeroEq, setZeroEq] = useState(item?.zeroEquivalent != null ? String(Number(item.zeroEquivalent)) : '50');
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);

    const maxNum = Number(maxScore);

    const changeMax = (value: string) => {
        setMaxScore(value);
        // Keep the percent and work out the new passing score from it.
        if (Number(value) > 0 && passing !== '') {
            setPassPoints(String(passingPoints(Number(value), Number(passing)) ?? ''));
        } else {
            setPassPoints('');
        }
    };

    const changePoints = (value: string) => {
        setPassPoints(value);
        if (value !== '' && maxNum > 0) {
            setPassing(String(Math.min(100, percentFromPoints(Number(value), maxNum))));
        }
    };

    const changePercent = (value: string) => {
        setPassing(value);
        if (value !== '' && maxNum > 0) {
            setPassPoints(String(passingPoints(maxNum, Number(value)) ?? ''));
        } else {
            setPassPoints('');
        }
    };

    const summary =
        usesTransmutation && maxNum > 0 && passPoints !== '' && passing !== ''
            ? `Students need at least ${Number(passPoints)} out of ${maxNum} (${Number(passing)}%) to pass.`
            : null;

    const submit = () => {
        if (name.trim() === '') {
            setErrors({ name: isAttendance ? 'Pick a date.' : 'Enter a name.' });
            return;
        }
        if (usesTransmutation && (maxScore === '' || passing === '' || zeroEq === '')) {
            setErrors({ max_score: 'Total no. of items, passing score and equivalent of zero are all required.' });
            return;
        }
        if (usesTransmutation && Number(passPoints) > maxNum) {
            setErrors({ passing_percent: 'The passing score cannot be higher than the total no. of items.' });
            return;
        }

        const payload: Record<string, string | number> = { name: name.trim() };
        if (usesTransmutation) {
            payload.max_score = Number(maxScore);
            payload.passing_percent = Number(passing);
            payload.zero_equivalent = Number(zeroEq);
        }

        const options = {
            preserveScroll: true,
            onStart: () => setSaving(true),
            onSuccess: () => onClose(),
            onError: (errs: Record<string, string>) => setErrors(errs),
            onFinish: () => setSaving(false),
        };

        if (item) {
            router.put(route('instructor.grading-items.update', item.id), payload, options);
        } else {
            router.post(route('instructor.grading-components.items.store', { component: componentId }), payload, options);
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget && !saving) onClose();
            }}
        >
            <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-lg border border-slate-300 bg-white shadow-xl">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                    <h2 className="text-base font-semibold text-slate-900">
                        {item ? 'Edit' : 'Add'} {TYPE_LABELS[type].toLowerCase()} column
                    </h2>
                    <button
                        onClick={onClose}
                        disabled={saving}
                        aria-label="Close"
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="space-y-4 px-5 py-4">
                    <div>
                        <label className="mb-1 block text-sm font-medium text-slate-700">{isAttendance ? 'Date' : 'Name'}</label>
                        <input
                            type={isAttendance ? 'date' : 'text'}
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className={dialogInput}
                        />
                        {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
                    </div>

                    {usesTransmutation && (
                        <>
                            <div>
                                <label className="mb-1 block text-sm font-medium text-slate-700">Total no. of items</label>
                                <NumberInput value={maxScore} onChange={changeMax} className={dialogInput} />
                                {errors.max_score && <p className="mt-1 text-xs text-red-600">{errors.max_score}</p>}
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-slate-700">Passing score</label>
                                    <NumberInput max={maxNum > 0 ? maxNum : undefined} value={passPoints} onChange={changePoints} className={dialogInput} />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-slate-700">Passing %</label>
                                    <NumberInput allowDecimal max={100} value={passing} onChange={changePercent} className={dialogInput} />
                                </div>
                            </div>
                            {summary && <p className="-mt-2 text-xs text-slate-500">{summary}</p>}
                            {errors.passing_percent && <p className="-mt-2 text-xs text-red-600">{errors.passing_percent}</p>}
                            <div>
                                <label className="mb-1 block text-sm font-medium text-slate-700">Equivalent of zero</label>
                                <NumberInput allowDecimal max={100} value={zeroEq} onChange={setZeroEq} className={dialogInput} />
                                {errors.zero_equivalent && <p className="mt-1 text-xs text-red-600">{errors.zero_equivalent}</p>}
                            </div>
                        </>
                    )}
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
                    <button
                        onClick={onClose}
                        disabled={saving}
                        className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={submit}
                        disabled={saving}
                        className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
                    >
                        {saving ? 'Saving...' : item ? 'Save changes' : 'Add column'}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function GradeEncoding({
    classRecord,
    period,
    type,
    isAttendance,
    weightPercent,
    componentId,
    termIsActive,
    items,
    rows,
    attendanceScale,
}: Props) {
    const { url } = usePage();
    const [highlightId, setHighlightId] = useState<number | null>(null);

    // The dashboard opens this page with ?student=<enrollment id> for a student who needs attention.
    // Scroll that row into view and mark it for a few seconds, then let it go back to its normal look.
    useEffect(() => {
        const query = url.includes('?') ? url.slice(url.indexOf('?') + 1) : '';
        const raw = new URLSearchParams(query).get('student');
        const id = raw === null ? NaN : Number(raw);

        if (!Number.isFinite(id)) return;

        setHighlightId(id);

        const frame = window.requestAnimationFrame(() => {
            document.getElementById(`student-row-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        });
        const timer = window.setTimeout(() => setHighlightId(null), HIGHLIGHT_MS);

        return () => {
            window.cancelAnimationFrame(frame);
            window.clearTimeout(timer);
        };
    }, [url]);

    const equivalents = useMemo<Record<string, number>>(
        () => ({
            P: attendanceScale?.present ?? DEFAULT_ATTENDANCE_EQUIVALENTS.P,
            L: attendanceScale?.late ?? DEFAULT_ATTENDANCE_EQUIVALENTS.L,
            E: attendanceScale?.excused ?? DEFAULT_ATTENDANCE_EQUIVALENTS.E,
            A: attendanceScale?.absent ?? DEFAULT_ATTENDANCE_EQUIVALENTS.A,
        }),
        [attendanceScale],
    );

    const initial = useMemo(() => {
        const map: Record<string, string> = {};
        rows.forEach((row) =>
            items.forEach((item) => {
                map[cellKey(row.enrollmentId, item.id)] = toCell(row.scores[String(item.id)], isAttendance);
            }),
        );
        return map;
    }, [rows, items, isAttendance]);

    const [values, setValues] = useState<Record<string, string>>(initial);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [dialog, setDialog] = useState<{ item: EncodingItem | null } | null>(null);
    const [editingScale, setEditingScale] = useState(false);

    const editableCount = rows.filter((row) => !row.locked).length;

    const setValue = (key: string, value: string) => {
        setValues((prev) => ({ ...prev, [key]: value }));
        setSaved(false);
        setError(null);
    };

    const maxFor = (item: EncodingItem): number | null =>
        item.maxScore !== null ? Number(item.maxScore) : DIRECT_GRADE_TYPES.includes(type) ? 100 : null;

    // Header hint such as "pass at 6 (60%)": the score needed to pass, with the percent in brackets.
    const passHint = (item: EncodingItem): string | null => {
        if (item.passingPercent === null) return null;

        const percent = Number(item.passingPercent);
        const max = maxFor(item);
        const points = max !== null ? passingPoints(max, percent) : null;

        return points !== null ? `pass at ${points} (${percent}%)` : `pass at ${percent}%`;
    };

    const exceedsMax = (item: EncodingItem, value: string) => {
        const max = maxFor(item);
        return !isAttendance && value !== '' && max !== null && Number(value) > max;
    };

    const invalidCount = rows.reduce(
        (count, row) =>
            count +
            items.filter((item) => {
                const v = values[cellKey(row.enrollmentId, item.id)] ?? '';
                return exceedsMax(item, v) || (!isAttendance && v !== '' && Number(v) < 0);
            }).length,
        0,
    );

    const dirty = Object.keys(initial).some((key) => (values[key] ?? '') !== initial[key]);

    const save = () => {
        const scores = rows
            .filter((row) => !row.locked)
            .flatMap((row) =>
                items.map((item) => {
                    const v = values[cellKey(row.enrollmentId, item.id)] ?? '';
                    return {
                        enrollment_id: row.enrollmentId,
                        grade_item_id: item.id,
                        value: v === '' ? null : isAttendance ? v : Number(v),
                    };
                }),
            );

        if (scores.length === 0) return;

        router.post(
            route('instructor.grade-encoding.save'),
            { is_attendance: isAttendance, scores },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onSuccess: () => setSaved(true),
                onError: (errors) => setError(String(Object.values(errors)[0] ?? 'Could not save scores.')),
                onFinish: () => setSaving(false),
            },
        );
    };

    const examFull = type === 'exam' && items.length >= 1;

    const numberInput = 'mx-auto block w-24 rounded border px-2 py-1 text-right text-sm tabular-nums focus:ring-1 focus:outline-none';

    // Attendance cells only hold one letter, so they get narrow columns.
    const dataColWidth = isAttendance ? 'min-w-[4.5rem]' : 'min-w-[6rem]';

    return (
        <DashboardLayout>
            <Head title={`${PERIOD_LABELS[period]} ${TYPE_LABELS[type].toLowerCase()}`} />

            <Link
                href={route('instructor.classes.grades.show', [classRecord.id, period])}
                className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800"
            >
                <ArrowLeft className="h-4 w-4" />
                Back to grades
            </Link>

            <div className="mt-3 mb-5 flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-xl font-semibold text-slate-900">
                        {PERIOD_LABELS[period]} {TYPE_LABELS[type].toLowerCase()}
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">{classRecord.subject}</p>
                    {type === 'exam' && (
                        <p className="mt-1 text-sm text-slate-500">Leave a score blank to mark the student INC for this period.</p>
                    )}
                </div>

                <div className="flex flex-col items-end gap-1.5">
                    <div className="flex items-center gap-2">
                        {termIsActive && componentId && (
                            <button
                                onClick={() => setDialog({ item: null })}
                                disabled={examFull}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                <Plus className="h-4 w-4" />
                                Add column
                            </button>
                        )}
                        {termIsActive && isAttendance && componentId && (
                            <button
                                onClick={() => setEditingScale((v) => !v)}
                                aria-expanded={editingScale}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                            >
                                <Settings2 className="h-4 w-4" />
                                Grading scale
                            </button>
                        )}
                        <button
                            onClick={save}
                            disabled={saving || invalidCount > 0 || !dirty}
                            className="rounded-md bg-slate-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-40"
                        >
                            {saving ? 'Saving...' : 'Save scores'}
                        </button>
                    </div>
                    {invalidCount > 0 && <p className="text-xs text-red-600">{invalidCount} score(s) are above the maximum or negative.</p>}
                    {error && <p className="text-xs text-red-600">{error}</p>}
                    {saved && !dirty && <p className="text-xs text-emerald-700">Scores saved.</p>}
                    {dirty && !saving && <p className="text-xs text-slate-500">Unsaved changes.</p>}
                </div>
            </div>

            {!termIsActive && (
                <div className="mb-4 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                    <p>
                        This class is from a past term. Only students who failed or have an INC can be edited, and a student locks again once their
                        grade becomes passing.
                        {editableCount === 0 && ' Nobody in this class qualifies right now, so everything here is read-only.'}
                    </p>
                </div>
            )}

            {termIsActive && isAttendance && editingScale && componentId && (
                <AttendanceScalePanel classRecordId={classRecord.id} componentId={componentId} initial={attendanceScale} />
            )}

            {items.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-300 px-4 py-12 text-center text-sm text-slate-500">
                    {termIsActive ? 'This component has no columns yet. Use "Add column" to create one.' : 'This component has no columns.'}
                </p>
            ) : rows.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-300 px-4 py-12 text-center text-sm text-slate-500">
                    No students are enrolled in this class yet.
                </p>
            ) : (
                // The table scrolls inside this box, so the header row sticks to the top of the box.
                // overflow-auto also keeps sideways scrolling and the pinned Average / Weighted columns working.
                <div className="max-h-[70vh] overflow-auto rounded-lg border border-slate-300 bg-white">
                    {/* border-separate (not border-collapse) so the header keeps its borders while it sticks. */}
                    <table className="w-full border-separate border-spacing-0 text-sm tabular-nums [&_th]:border-r [&_td]:border-r [&_th]:border-slate-200 [&_td]:border-slate-200 [&_th:last-child]:border-r-0 [&_td:last-child]:border-r-0">
                        <thead className="[&_th]:sticky [&_th]:top-0 [&_th]:z-20 [&_th]:border-b [&_th]:border-b-slate-300 [&_th]:bg-slate-50">
                            <tr className="text-slate-600">
                                <th className="w-12 px-3 py-2.5 text-right font-medium">#</th>
                                <th className="px-4 py-2.5 text-left font-medium">Student</th>
                                {items.map((item) => (
                                    <th key={item.id} className={`${dataColWidth} px-1.5 py-2.5 text-center align-top font-medium`}>
                                        <div className="flex items-center justify-center gap-1">
                                            <span className={item.name ? 'text-slate-900' : 'text-slate-400 italic'}>
                                                {columnLabel(item, isAttendance) || 'Date'}
                                            </span>
                                            {termIsActive && (
                                                <button
                                                    onClick={() => setDialog({ item })}
                                                    aria-label={`Edit ${columnLabel(item, isAttendance) || 'column'}`}
                                                    className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-900"
                                                >
                                                    <Pencil className="h-3 w-3" />
                                                </button>
                                            )}
                                        </div>
                                        {!isAttendance && maxFor(item) !== null && (
                                            <div className="text-xs font-normal text-slate-500">out of {maxFor(item)}</div>
                                        )}
                                        {passHint(item) && <div className="text-xs font-normal whitespace-nowrap text-slate-400">{passHint(item)}</div>}
                                    </th>
                                ))}
                                <th className="sticky right-24 w-24 min-w-[6rem] border-l border-slate-300 px-3 py-2.5 text-right font-medium">
                                    Average
                                </th>
                                <th className="sticky right-0 w-24 min-w-[6rem] px-3 py-2.5 text-right font-medium">
                                    Weighted
                                    <span className="block text-xs font-normal text-slate-500">{weightPercent}%</span>
                                </th>
                            </tr>
                        </thead>

                        <tbody className="[&_td]:border-b [&_td]:border-b-slate-200 [&_tr:last-child>td]:border-b-0">
                            {rows.map((row, index) => {
                                const avg = rowAverage(row, items, values, type, isAttendance, equivalents);
                                const highlighted = highlightId === row.enrollmentId;
                                const stickyBg = highlighted ? 'bg-blue-50' : row.locked ? 'bg-slate-50' : 'bg-white';

                                return (
                                    <tr
                                        key={row.enrollmentId}
                                        id={`student-row-${row.enrollmentId}`}
                                        className={`transition-colors duration-500 ${
                                            highlighted ? 'bg-blue-50 text-slate-900' : row.locked ? 'bg-slate-50 text-slate-500' : 'text-slate-900'
                                        }`}
                                        title={row.locked ? 'Locked: only students who failed or have an INC can be edited in a past term.' : undefined}
                                    >
                                        <td className={`px-3 py-1.5 text-right text-slate-400 ${highlighted ? 'shadow-[inset_3px_0_0_0_#2563eb]' : ''}`}>
                                            {index + 1}
                                        </td>
                                        <td className="px-4 py-1.5 font-medium whitespace-nowrap">{row.fullName}</td>

                                        {items.map((item) => {
                                            const key = cellKey(row.enrollmentId, item.id);
                                            const value = values[key] ?? '';
                                            const invalid = exceedsMax(item, value) || Number(value) < 0;

                                            return (
                                                <td key={item.id} className="px-1.5 py-1.5">
                                                    {row.locked ? (
                                                        <div
                                                            className={`mx-auto px-2 py-1 text-sm text-slate-500 ${
                                                                isAttendance ? 'w-14 text-center' : 'w-24 text-right'
                                                            }`}
                                                        >
                                                            {value === '' ? '-' : value}
                                                        </div>
                                                    ) : isAttendance ? (
                                                        <select
                                                            value={value}
                                                            onChange={(e) => setValue(key, e.target.value)}
                                                            className="mx-auto block w-14 rounded border border-slate-300 bg-white px-1 py-1 text-center text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                                                            aria-label={`${row.fullName}, ${columnLabel(item, true)}`}
                                                            title={ATTENDANCE_OPTIONS.find((o) => o.code === value)?.label}
                                                        >
                                                            <option value="">-</option>
                                                            {ATTENDANCE_OPTIONS.map((option) => (
                                                                <option key={option.code} value={option.code} title={option.label}>
                                                                    {option.code}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    ) : (
                                                        <NumberInput
                                                            allowDecimal
                                                            value={value}
                                                            onChange={(v) => setValue(key, v)}
                                                            className={`${numberInput} ${
                                                                invalid
                                                                    ? 'border-red-500 bg-red-50 focus:ring-red-500'
                                                                    : 'border-slate-300 bg-white focus:border-blue-500 focus:ring-blue-500'
                                                            }`}
                                                            aria-label={`${row.fullName}, ${item.name}`}
                                                        />
                                                    )}
                                                </td>
                                            );
                                        })}

                                        <td
                                            className={`sticky right-24 z-10 w-24 min-w-[6rem] border-l border-slate-300 px-3 py-1.5 text-right font-semibold transition-colors duration-500 ${stickyBg}`}
                                        >
                                            {avg !== null ? avg.toFixed(2) : '—'}
                                        </td>
                                        <td
                                            className={`sticky right-0 z-10 w-24 min-w-[6rem] px-3 py-1.5 text-right font-semibold transition-colors duration-500 ${stickyBg}`}
                                        >
                                            {avg !== null ? ((avg * weightPercent) / 100).toFixed(2) : '—'}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            {dialog && (
                <ItemDialog
                    key={dialog.item?.id ?? 'new'}
                    item={dialog.item}
                    componentId={componentId ?? 0}
                    type={type}
                    isAttendance={isAttendance}
                    nextIndex={items.length + 1}
                    onClose={() => setDialog(null)}
                />
            )}
        </DashboardLayout>
    );
}