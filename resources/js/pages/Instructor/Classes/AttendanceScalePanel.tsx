import { router } from '@inertiajs/react';
import { useState } from 'react';

const inputClass =
    'w-20 rounded border border-slate-300 bg-white px-2 py-1 text-right text-sm tabular-nums focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none';

interface AttendanceScale {
    present: number | null;
    late: number | null;
    excused: number | null;
    absent: number | null;
}

interface Props {
    classRecordId: number;
    componentId: number;
    initial: AttendanceScale | null;
}

const DEFAULTS: Record<keyof AttendanceScale, number> = {
    present: 100,
    late: 90,
    excused: 85,
    absent: 65,
};

const FIELDS: { key: keyof AttendanceScale; label: string; code: string; payloadKey: string }[] = [
    { key: 'present', label: 'Present', code: 'P', payloadKey: 'attendance_present' },
    { key: 'late', label: 'Late', code: 'L', payloadKey: 'attendance_late' },
    { key: 'excused', label: 'Excused', code: 'E', payloadKey: 'attendance_excused' },
    { key: 'absent', label: 'Absent', code: 'A', payloadKey: 'attendance_absent' },
];

export default function AttendanceScalePanel({ classRecordId, componentId, initial }: Props) {
    const [values, setValues] = useState<Record<keyof AttendanceScale, string>>({
        present: String(initial?.present ?? DEFAULTS.present),
        late: String(initial?.late ?? DEFAULTS.late),
        excused: String(initial?.excused ?? DEFAULTS.excused),
        absent: String(initial?.absent ?? DEFAULTS.absent),
    });
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const setValue = (key: keyof AttendanceScale, value: string) => {
        setValues((prev) => ({ ...prev, [key]: value }));
        setSaved(false);
        setErrors({});
    };

    const resetToDefault = () => {
        setValues({
            present: String(DEFAULTS.present),
            late: String(DEFAULTS.late),
            excused: String(DEFAULTS.excused),
            absent: String(DEFAULTS.absent),
        });
        setSaved(false);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();

        const hasInvalid = FIELDS.some(({ key }) => {
            const v = values[key];
            return v === '' || Number.isNaN(Number(v)) || Number(v) < 0 || Number(v) > 100;
        });

        if (hasInvalid) {
            setErrors({ scale: 'All values must be between 0 and 100.' });
            return;
        }

        const payload = Object.fromEntries(FIELDS.map(({ key, payloadKey }) => [payloadKey, Number(values[key])]));

        router.post(route('instructor.grading-components.attendance-scale.update', [classRecordId, componentId]), payload, {
            preserveScroll: true,
            onStart: () => setSaving(true),
            onSuccess: () => setSaved(true),
            onError: (errs) => setErrors(errs as Record<string, string>),
            onFinish: () => setSaving(false),
        });
    };

    return (
        <form onSubmit={submit} className="mb-4 rounded-lg border border-slate-300 bg-slate-50 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-sm font-medium text-slate-900">Attendance grading scale</h2>
                    <p className="mt-0.5 text-xs text-slate-500">The grade each attendance mark is worth, out of 100.</p>
                </div>
                <div className="flex items-center gap-3">
                    {errors.scale && <p className="text-xs text-red-600">{errors.scale}</p>}
                    {saved && <p className="text-xs text-emerald-700">Saved.</p>}
                    <button
                        type="button"
                        onClick={resetToDefault}
                        disabled={saving}
                        className="text-sm text-slate-500 hover:text-slate-800 hover:underline"
                    >
                        Reset to default
                    </button>
                    <button
                        type="submit"
                        disabled={saving}
                        className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
                    >
                        {saving ? 'Saving...' : 'Save scale'}
                    </button>
                </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-x-10 gap-y-3 sm:grid-cols-4">
                {FIELDS.map(({ key, label, code }) => (
                    <label key={key} className="flex items-center gap-3 text-sm text-slate-800">
                        <span className="w-24 shrink-0">
                            {label} <span className="text-slate-400">({code})</span>
                        </span>
                        <input
                            type="number"
                            min={0}
                            max={100}
                            step="any"
                            value={values[key]}
                            onChange={(e) => setValue(key, e.target.value)}
                            className={inputClass}
                        />
                    </label>
                ))}
            </div>
        </form>
    );
}