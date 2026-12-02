import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { useState } from 'react';

import NumberInput from '@/components/number-input';
import InstructorLayout from '@/layouts/instructor-layout';
import type { AcademicTerm, ComponentType, Decimal, Period } from '@/types/classes';

interface SettingsItem {
    id: number;
    name: string;
    maxScore: Decimal | null;
    passingPercent: Decimal | null;
    zeroEquivalent: Decimal | null;
}

interface SettingsComponent {
    id: number;
    type: ComponentType;
    weightPercent: number;
    enabled: boolean;
    items: SettingsItem[];
}

interface Props {
    classRecord: { id: number; subject: string };
    period: Period;
    components: SettingsComponent[];
    terms: AcademicTerm[];
    selectedTermId: number;
}

// Mirrors GradingComponentController::TYPES exactly — 8 distinct types, no combined "activity_project".
const TYPE_ORDER: ComponentType[] = [
    'quiz',
    'activity',
    'project',
    'assignment',
    'class_participation',
    'graded_recitation',
    'attendance',
    'exam',
];

const TYPE_LABELS: Record<ComponentType, string> = {
    quiz: 'Quiz',
    activity: 'Activity',
    project: 'Project',
    assignment: 'Assignment',
    class_participation: 'Class Participation',
    graded_recitation: 'Graded Recitation',
    attendance: 'Attendance',
    exam: 'Exam',
};

const TYPE_NOTES: Record<ComponentType, string> = {
    quiz: "Raw scores are converted to grades using each quiz's passing percentage and equivalent of zero.",
    activity: 'Scores are entered directly as a grade out of 100.',
    project: 'Scores are entered directly as a grade out of 100.',
    assignment: 'Scores are entered directly as a grade out of 100.',
    class_participation: 'Scores are entered directly as a grade out of 100.',
    graded_recitation: 'Scores are entered directly as a grade out of 100.',
    attendance: 'Recorded as Present, Late, Excused or Absent. The grade for each code comes from the system settings.',
    exam: 'One exam per period. A blank exam score marks the student INC.',
};

const NAME_PREFIX: Record<ComponentType, string> = {
    quiz: 'Quiz',
    activity: 'Activity',
    project: 'Project',
    assignment: 'Assignment',
    class_participation: 'Class Participation',
    graded_recitation: 'Graded Recitation',
    attendance: 'Day',
    exam: 'Exam',
};

const PERIODS: { key: Period; label: string }[] = [
    { key: 'prelim', label: 'Prelim' },
    { key: 'midterm', label: 'Midterm' },
    { key: 'finals', label: 'Finals' },
];

// Quiz and exam items carry a maximum score, a passing percentage and an equivalent of zero.
const TRANSMUTATION_TYPES: ComponentType[] = ['quiz', 'exam'];

const inputClass = 'w-full rounded border border-slate-300 px-2 py-1.5 text-sm text-black focus:ring-2 focus:ring-blue-500 focus:outline-none';

/* ------------------------------------------------------------------ */
/* Weights                                                             */
/* ------------------------------------------------------------------ */

interface WeightState {
    weight: string;
    enabled: boolean;
}

function WeightsPanel({ classRecordId, period, components }: { classRecordId: number; period: Period; components: SettingsComponent[] }) {
    const [state, setState] = useState<Record<ComponentType, WeightState>>(() => {
        const byType = new Map<ComponentType, SettingsComponent>(components.map((c): [ComponentType, SettingsComponent] => [c.type, c]));
        const init = {} as Record<ComponentType, WeightState>;
        TYPE_ORDER.forEach((type) => {
            const c = byType.get(type);
            init[type] = { weight: String(c?.weightPercent ?? 0), enabled: c?.enabled ?? true };
        });
        return init;
    });
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const total = TYPE_ORDER.reduce((sum, type) => (state[type].enabled ? sum + (parseFloat(state[type].weight) || 0) : sum), 0);
    const totalOk = Math.abs(total - 100) <= 0.01;

    const update = (type: ComponentType, patch: Partial<WeightState>) => {
        setState((prev) => ({ ...prev, [type]: { ...prev[type], ...patch } }));
        setSaved(false);
        setError(null);
    };

    const save = () => {
        const weights = TYPE_ORDER.map((type) => ({
            type,
            weight_percent: parseFloat(state[type].weight) || 0,
            enabled: state[type].enabled,
        }));

        router.post(
            route('instructor.classes.grading.weights', { classRecord: classRecordId, period }),
            { weights },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onSuccess: () => setSaved(true),
                onError: (errors) => setError(String(Object.values(errors)[0] ?? 'Could not save weights.')),
                onFinish: () => setSaving(false),
            },
        );
    };

    return (
        <section className="mb-6 rounded-lg border border-slate-300 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
                <h2 className="text-base font-bold text-black">Component weights</h2>
                <p className="mt-0.5 text-xs text-slate-500">Enabled components must add up to 100%.</p>
            </div>

            <div className="divide-y divide-slate-100">
                {TYPE_ORDER.map((type) => (
                    <div key={type} className="flex items-center gap-4 px-5 py-3">
                        <label className="flex flex-1 items-center gap-3 text-sm text-black">
                            <input
                                type="checkbox"
                                checked={state[type].enabled}
                                onChange={(e) => update(type, { enabled: e.target.checked })}
                                className="h-4 w-4 rounded border-slate-300"
                            />
                            {TYPE_LABELS[type]}
                        </label>
                        <div className="flex items-center gap-1.5">
                            <NumberInput
                                allowDecimal
                                max={100}
                                fallback="0"
                                value={state[type].weight}
                                disabled={!state[type].enabled}
                                onChange={(v) => update(type, { weight: v })}
                                aria-label={`${TYPE_LABELS[type]} weight`}
                                className="w-24 rounded border border-slate-300 px-2 py-1.5 text-right text-sm text-black disabled:bg-slate-100 disabled:text-slate-400"
                            />
                            <span className="text-sm text-slate-500">%</span>
                        </div>
                    </div>
                ))}
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-slate-200 bg-slate-50 px-5 py-3">
                <div className="text-sm">
                    <span className={totalOk ? 'font-semibold text-emerald-600' : 'font-semibold text-red-600'}>
                        Total: {Number(total.toFixed(2))}%
                    </span>
                    {!totalOk && <span className="ml-2 text-xs text-slate-500">Must be exactly 100%.</span>}
                    {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
                    {saved && <p className="mt-1 text-xs text-emerald-600">Weights saved.</p>}
                </div>
                <button
                    onClick={save}
                    disabled={saving || !totalOk}
                    className="flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                    <Save className="h-4 w-4" />
                    {saving ? 'Saving...' : 'Save weights'}
                </button>
            </div>
        </section>
    );
}

/* ------------------------------------------------------------------ */
/* Add / edit column dialog                                            */
/* ------------------------------------------------------------------ */

interface DialogTarget {
    component: SettingsComponent;
    item: SettingsItem | null;
}

function ItemDialog({ target, onClose }: { target: DialogTarget; onClose: () => void }) {
    const { component, item } = target;
    const usesTransmutation = TRANSMUTATION_TYPES.includes(component.type);

    const isAttendance = component.type === 'attendance';
    const todayIso = new Date().toISOString().slice(0, 10);
    const [name, setName] = useState(item?.name ?? (isAttendance ? todayIso : `${NAME_PREFIX[component.type]} ${component.items.length + 1}`));
    const [maxScore, setMaxScore] = useState(item?.maxScore != null ? String(Number(item.maxScore)) : component.type === 'quiz' ? '10' : '50');
    const [passing, setPassing] = useState(item?.passingPercent != null ? String(Number(item.passingPercent)) : '60');
    const [zeroEq, setZeroEq] = useState(item?.zeroEquivalent != null ? String(Number(item.zeroEquivalent)) : '50');
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);

    const submit = () => {
        if (name.trim() === '') {
            setErrors({ name: 'Enter a name.' });
            return;
        }
        if (usesTransmutation && (maxScore === '' || passing === '' || zeroEq === '')) {
            setErrors({ max_score: 'Maximum score, passing % and equivalent of zero are all required.' });
            return;
        }

        // Only send the keys this component type accepts: the server rejects max_score for direct-grade items.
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
            router.put(route('instructor.grading-items.update', { item: item.id }), payload, options);
        } else {
            router.post(route('instructor.grading-components.items.store', { component: component.id }), payload, options);
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget && !saving) onClose();
            }}
        >
            <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-xl border border-slate-300 bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                    <h2 className="text-lg font-bold text-black">
                        {item ? 'Edit column' : 'Add column'} - {TYPE_LABELS[component.type]}
                    </h2>
                    <button onClick={onClose} disabled={saving} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="space-y-4 p-5">
                    <div>
                        <label className="mb-1 block text-sm font-semibold text-slate-700">{isAttendance ? 'Date' : 'Name'}</label>
                        {isAttendance ? (
                            <input type="date" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
                        ) : (
                            <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
                        )}
                        {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
                    </div>

                    {usesTransmutation && (
                        <>
                            <div>
                                <label className="mb-1 block text-sm font-semibold text-slate-700">Maximum score</label>
                                <NumberInput value={maxScore} onChange={setMaxScore} className={inputClass} />
                                <p className="mt-1 text-[11px] text-slate-400">Whole number. 50 means the assessment is out of 50.</p>
                                {errors.max_score && <p className="mt-1 text-xs text-red-600">{errors.max_score}</p>}
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="mb-1 block text-sm font-semibold text-slate-700">Passing %</label>
                                    <NumberInput allowDecimal max={100} value={passing} onChange={setPassing} className={inputClass} />
                                    {errors.passing_percent && <p className="mt-1 text-xs text-red-600">{errors.passing_percent}</p>}
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-semibold text-slate-700">Equivalent of zero</label>
                                    <NumberInput allowDecimal max={100} value={zeroEq} onChange={setZeroEq} className={inputClass} />
                                    {errors.zero_equivalent && <p className="mt-1 text-xs text-red-600">{errors.zero_equivalent}</p>}
                                </div>
                            </div>
                            <p className="text-[11px] text-slate-400">
                                A raw score of zero earns the equivalent of zero, the passing score earns 75, and a perfect score earns 100.
                            </p>
                        </>
                    )}
                </div>

                <div className="flex items-center justify-end gap-2 rounded-b-xl border-t border-slate-200 bg-slate-50 px-5 py-4">
                    <button
                        onClick={onClose}
                        disabled={saving}
                        className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={submit}
                        disabled={saving}
                        className="rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                        {saving ? 'Saving...' : item ? 'Save changes' : 'Add column'}
                    </button>
                </div>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Component card                                                      */
/* ------------------------------------------------------------------ */

function ComponentCard({
    component,
    classRecordId,
    period,
    onAdd,
    onEdit,
    onRemove,
}: {
    component: SettingsComponent;
    classRecordId: number;
    period: Period;
    onAdd: () => void;
    onEdit: (item: SettingsItem) => void;
    onRemove: (item: SettingsItem) => void;
}) {
    const usesTransmutation = TRANSMUTATION_TYPES.includes(component.type);
    // Only "exam" is hard-capped to a single item server-side (see GradingComponentController::addItem).
    const examFull = component.type === 'exam' && component.items.length >= 1;

    return (
        <section className={`rounded-lg border border-slate-300 bg-white ${component.enabled ? '' : 'opacity-60'}`}>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
                <div>
                    <h3 className="text-base font-bold text-black">
                        {TYPE_LABELS[component.type]}
                        {!component.enabled && <span className="ml-2 text-xs font-medium text-slate-500">Not counted</span>}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">{TYPE_NOTES[component.type]}</p>
                </div>

                <div className="flex items-center gap-2">
                    {component.enabled && component.items.length > 0 && (
                        <Link
                            href={route('instructor.classes.grading.encode', { classRecord: classRecordId, period, type: component.type })}
                            className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
                        >
                            Enter scores
                        </Link>
                    )}
                    <button
                        onClick={onAdd}
                        disabled={examFull}
                        className="flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-blue-600 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        <Plus className="h-4 w-4" />
                        Add column
                    </button>
                </div>
            </div>

            {component.items.length === 0 ? (
                <p className="px-5 py-6 text-center text-sm text-slate-500">No columns yet.</p>
            ) : (
                <table className="w-full text-sm">
                    <thead>
                        <tr className="text-left text-xs text-slate-500">
                            <th className="px-5 py-2 font-medium">Name</th>
                            {usesTransmutation && (
                                <>
                                    <th className="px-3 py-2 font-medium">Max</th>
                                    <th className="px-3 py-2 font-medium">Passing</th>
                                    <th className="px-3 py-2 font-medium">Zero equivalent</th>
                                </>
                            )}
                            <th className="w-24 px-5 py-2" />
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {component.items.map((item) => (
                            <tr key={item.id}>
                                <td className="px-5 py-2 font-medium text-black">{item.name}</td>
                                {usesTransmutation && (
                                    <>
                                        <td className="px-3 py-2 text-slate-600">{item.maxScore !== null ? Number(item.maxScore) : '-'}</td>
                                        <td className="px-3 py-2 text-slate-600">
                                            {item.passingPercent !== null ? `${Number(item.passingPercent)}%` : '-'}
                                        </td>
                                        <td className="px-3 py-2 text-slate-600">
                                            {item.zeroEquivalent !== null ? Number(item.zeroEquivalent) : '-'}
                                        </td>
                                    </>
                                )}
                                <td className="px-5 py-2">
                                    <div className="flex justify-end gap-1">
                                        <button
                                            onClick={() => onEdit(item)}
                                            aria-label={`Edit ${item.name}`}
                                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-black"
                                        >
                                            <Pencil className="h-4 w-4" />
                                        </button>
                                        <button
                                            onClick={() => onRemove(item)}
                                            aria-label={`Delete ${item.name}`}
                                            className="rounded p-1.5 text-red-500 hover:bg-red-50 hover:text-red-700"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </section>
    );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function GradingSettings({ classRecord, period, components }: Props) {
    const [dialog, setDialog] = useState<DialogTarget | null>(null);

    const ordered = [...components].sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type));

    const removeItem = (item: SettingsItem) => {
        if (!confirm(`Delete "${item.name}"? Any scores already entered in this column will be removed too.`)) return;
        router.delete(route('instructor.grading-items.destroy', { item: item.id }), { preserveScroll: true });
    };

    return (
        <InstructorLayout>
            <Head title={`Grading setup - ${classRecord.subject}`} />

            <Link
                href={route('instructor.classes.show', { classRecord: classRecord.id })}
                className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700"
            >
                <ArrowLeft className="h-4 w-4" />
                Back to Class
            </Link>

            <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-black">Grading setup</h1>
                    <p className="text-sm text-slate-500">{classRecord.subject}</p>
                </div>

                <div className="flex rounded-lg border border-slate-300 bg-white p-1">
                    {PERIODS.map((p) => (
                        <Link
                            key={p.key}
                            href={route('instructor.classes.grades.show', { classRecord: classRecord.id, period: p.key })}
                            className={`rounded-md px-4 py-1.5 text-sm font-medium ${
                                p.key === period ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                            }`}
                        >
                            {p.label}
                        </Link>
                    ))}
                </div>
            </div>

            <WeightsPanel classRecordId={classRecord.id} period={period} components={ordered} />

            <div className="space-y-4">
                {ordered.map((component) => (
                    <ComponentCard
                        key={component.id}
                        component={component}
                        classRecordId={classRecord.id}
                        period={period}
                        onAdd={() => setDialog({ component, item: null })}
                        onEdit={(item) => setDialog({ component, item })}
                        onRemove={removeItem}
                    />
                ))}
            </div>

            {dialog && <ItemDialog key={dialog.item?.id ?? `new-${dialog.component.id}`} target={dialog} onClose={() => setDialog(null)} />}
        </InstructorLayout>
    );
}