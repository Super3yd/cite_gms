import DropToggleButton from '@/components/DropToggleButton';
import { downloadCsvTemplate, downloadXlsxTemplate } from '@/lib/studentTemplate';
import { Head, router, useForm } from '@inertiajs/react';
import { AlertCircle, Check, Download, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { ChangeEvent, DragEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import DashboardLayout from '../../../layouts/dashboard-layout';

interface StudentManagementRow {
    enrollmentId: number;
    studentId: number;
    studentNumber: string | null;
    fullName: string;
    yearLevel: number | null;
    gender: 'male' | 'female' | null;
    isDropped: boolean;
    classId: number;
    subjectCode: string | null;
    subjectTitle: string | null;
    courseCode: string | null;
    block: string | null;
    section: string;
}

interface SubjectOption {
    code: string;
    title: string;
}

interface ClassOption {
    id: number;
    subjectCode: string | null;
    subjectTitle: string | null;
    courseCode: string | null;
    block: string | null;
    yearLevel?: number | string | null;
}

interface Props {
    rows: StudentManagementRow[];
    subjectOptions?: SubjectOption[];
    classOptions?: ClassOption[];
    selectedClassId?: number | null;
}

interface EditFormState {
    full_name: string;
    student_number: string;
    year_level: string;
    gender: 'male' | 'female' | '';
}

const YEAR_LEVEL_LABELS: Record<string, string> = {
    '1': '1st',
    '2': '2nd',
    '3': '3rd',
    '4': '4th',
};

const digitsOnly8 = (value: string): string => value.replace(/\D/g, '').slice(0, 8);

const SEP = '\u00A0\u00A0|\u00A0\u00A0';

const classLabel = (c: ClassOption): string => {
    const parts = [c.courseCode ?? c.subjectCode ?? `Class ${c.id}`];
    if (c.block) parts.push(`Block ${c.block}`);
    if (c.yearLevel != null && c.yearLevel !== '') parts.push(`${YEAR_LEVEL_LABELS[String(c.yearLevel)] ?? c.yearLevel} Year`);
    if (c.subjectTitle) parts.push(c.subjectTitle);
    return parts.join(SEP);
};

const controlClass =
    'h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none';

const ghostBtn =
    'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50';

const primaryBtn =
    'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50';

const th = 'whitespace-nowrap px-3 py-2.5 text-left text-xs font-medium text-slate-500';
const td = 'px-3 py-2.5 text-sm text-slate-700';
const cellInput =
    'w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none';
const iconAction = 'rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100';

const VALID_EXTENSIONS = ['.csv', '.txt', '.xlsx', '.xls'];

function Snackbar({ messages, onClose }: { messages: string[]; onClose: () => void }) {
    if (messages.length === 0) return null;

    return (
        <div className="fixed right-5 bottom-5 z-50 max-w-sm space-y-2">
            {messages.map((msg, i) => (
                <div key={i} className="flex items-start gap-2.5 rounded-lg bg-red-600 px-4 py-3 text-sm text-white shadow-md">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span className="flex-1">{msg}</span>
                    <button onClick={onClose} type="button" aria-label="Dismiss" className="shrink-0 text-white/80 hover:text-white">
                        <X className="h-4 w-4" />
                    </button>
                </div>
            ))}
        </div>
    );
}

function ImportModal({ classId, classText, onClose }: { classId: number; classText: string; onClose: () => void }) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [file, setFile] = useState<File | null>(null);
    const [dragging, setDragging] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [errors, setErrors] = useState<string[]>([]);
    const [downloadingTemplate, setDownloadingTemplate] = useState(false);

    const pickFile = (picked: File | undefined): void => {
        if (!picked) return;

        const ext = picked.name.includes('.') ? picked.name.substring(picked.name.lastIndexOf('.')).toLowerCase() : '';

        if (!VALID_EXTENSIONS.includes(ext)) {
            setFile(null);
            setErrors(['Invalid file type. Please upload a CSV or Excel file (.csv, .xlsx, .xls)']);
            return;
        }

        setErrors([]);
        setFile(picked);
    };

    const resetFile = (): void => {
        setFile(null);
        setErrors([]);
        if (inputRef.current) inputRef.current.value = '';
    };

    const onDrop = (e: DragEvent<HTMLDivElement>): void => {
        e.preventDefault();
        setDragging(false);
        pickFile(e.dataTransfer.files?.[0]);
    };

    const handleXlsxTemplate = async (): Promise<void> => {
        setDownloadingTemplate(true);
        try {
            await downloadXlsxTemplate();
        } finally {
            setDownloadingTemplate(false);
        }
    };

    const submit = (e: FormEvent): void => {
        e.preventDefault();
        if (!file) return;

        const formData = new FormData();
        formData.append('file', file);

        setProcessing(true);
        router.post(route('instructor.classes.students.import', classId), formData, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => onClose(),
            onError: (errs) => {
                const msgs = Object.values(errs).filter(Boolean) as string[];
                setErrors(msgs.length ? msgs : ['Import failed. Check file format.']);
            },
            onFinish: () => setProcessing(false),
        });
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
            <form onSubmit={submit} className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-lg border border-slate-200 bg-white shadow-xl">
                <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
                    <div className="min-w-0">
                        <h2 className="text-base font-semibold text-slate-900">Import students</h2>
                        <p className="mt-0.5 truncate text-sm text-slate-500">Into: {classText}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-600">
                        <span>Start from a template:</span>
                        <button
                            type="button"
                            onClick={handleXlsxTemplate}
                            disabled={downloadingTemplate}
                            className="inline-flex items-center gap-1.5 font-medium text-blue-600 hover:text-blue-700 disabled:opacity-50"
                        >
                            <Download className="h-4 w-4" /> {downloadingTemplate ? 'Preparing...' : 'Excel'}
                        </button>
                        <button
                            type="button"
                            onClick={downloadCsvTemplate}
                            className="inline-flex items-center gap-1.5 font-medium text-blue-600 hover:text-blue-700"
                        >
                            <Download className="h-4 w-4" /> CSV
                        </button>
                    </div>

                    <input
                        ref={inputRef}
                        type="file"
                        accept=".csv,.txt,.xlsx,.xls"
                        className="hidden"
                        onChange={(e: ChangeEvent<HTMLInputElement>) => pickFile(e.target.files?.[0])}
                    />

                    {!file ? (
                        <div
                            onDragOver={(e) => {
                                e.preventDefault();
                                setDragging(true);
                            }}
                            onDragLeave={() => setDragging(false)}
                            onDrop={onDrop}
                            className={`rounded-lg border border-dashed px-6 py-10 text-center transition-colors ${
                                dragging ? 'border-blue-500 bg-blue-50' : 'border-slate-300 bg-slate-50/60'
                            }`}
                        >
                            <p className="text-sm text-slate-700">Drop your filled template here, or</p>
                            <button type="button" onClick={() => inputRef.current?.click()} className={`${ghostBtn} mt-3`}>
                                Choose file
                            </button>
                            <p className="mt-3 text-xs text-slate-500">Excel (.xlsx, .xls) or CSV</p>
                        </div>
                    ) : (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/60 px-4 py-3">
                            <div className="min-w-0 text-sm">
                                <p className="truncate font-medium text-slate-900">{file.name}</p>
                                <p className="text-slate-500">{(file.size / 1024).toFixed(1)} KB</p>
                            </div>
                            <button type="button" onClick={resetFile} disabled={processing} className={ghostBtn}>
                                Change file
                            </button>
                        </div>
                    )}

                    <div className="space-y-1 text-sm text-slate-500">
                        <p>
                            Columns: <span className="font-medium text-slate-700">student_number</span>,{' '}
                            <span className="font-medium text-slate-700">full_name</span>, <span className="font-medium text-slate-700">gender</span>,{' '}
                            <span className="font-medium text-slate-700">year_level</span>, <span className="font-medium text-slate-700">course</span>{' '}
                            (gender: male/female)
                        </p>
                        <p>full_name format: "Last Name, First Name Middle Initial" (e.g., Dela Cruz, Juan P.)</p>
                    </div>

                    {errors.length > 0 && (
                        <div className="space-y-1 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                            {errors.map((msg, i) => (
                                <p key={i}>{msg}</p>
                            ))}
                        </div>
                    )}
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
                    <button type="button" onClick={onClose} className={ghostBtn}>
                        Cancel
                    </button>
                    <button type="submit" disabled={processing || !file} className={primaryBtn}>
                        {processing ? 'Importing...' : 'Import'}
                    </button>
                </div>
            </form>
        </div>
    );
}

function AddStudentPanel({ classId, onDone }: { classId: number; onDone: () => void }) {
    const addForm = useForm<{
        full_name: string;
        student_number: string;
        year_level: string;
        gender: 'male' | 'female' | '';
    }>({
        full_name: '',
        student_number: '',
        year_level: '',
        gender: '',
    });

    const addStudent = (): void => {
        if (!addForm.data.full_name.trim()) return;

        addForm.post(route('instructor.classes.students.store', classId), {
            preserveScroll: true,
            onSuccess: () => {
                addForm.reset();
                onDone();
            },
        });
    };

    const fieldLabel = 'mb-1.5 block text-sm font-medium text-slate-700';
    const errorText = 'mt-1 text-xs text-red-600';

    return (
        <div className="mb-4 rounded-lg border border-slate-200 bg-white p-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                <div className="md:col-span-2">
                    <label className={fieldLabel}>Student ID</label>
                    <input
                        value={addForm.data.student_number}
                        onChange={(e) => addForm.setData('student_number', digitsOnly8(e.target.value))}
                        placeholder="8-digit ID"
                        inputMode="numeric"
                        maxLength={8}
                        className={`${controlClass} w-full ${addForm.errors.student_number ? 'border-red-400' : ''}`}
                    />
                    {addForm.errors.student_number && <p className={errorText}>{addForm.errors.student_number}</p>}
                </div>

                <div className="md:col-span-5">
                    <label className={fieldLabel}>Student name</label>
                    <input
                        value={addForm.data.full_name}
                        onChange={(e) => addForm.setData('full_name', e.target.value)}
                        placeholder="Last Name, First Name M.I."
                        className={`${controlClass} w-full ${addForm.errors.full_name ? 'border-red-400' : ''}`}
                        onKeyDown={(e) => e.key === 'Enter' && addStudent()}
                    />
                    {addForm.errors.full_name && <p className={errorText}>{addForm.errors.full_name}</p>}
                </div>

                <div className="md:col-span-2">
                    <label className={fieldLabel}>Year level</label>
                    <select
                        value={addForm.data.year_level}
                        onChange={(e) => addForm.setData('year_level', e.target.value)}
                        className={`${controlClass} w-full`}
                    >
                        <option value="">Select</option>
                        {Object.entries(YEAR_LEVEL_LABELS).map(([value, text]) => (
                            <option key={value} value={value}>
                                {text}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="md:col-span-3">
                    <label className={fieldLabel}>Gender</label>
                    <select
                        value={addForm.data.gender}
                        onChange={(e) => addForm.setData('gender', e.target.value as 'male' | 'female' | '')}
                        className={`${controlClass} w-full`}
                    >
                        <option value="">Select</option>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                    </select>
                </div>
            </div>

            <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button onClick={onDone} type="button" className={ghostBtn}>
                    Cancel
                </button>
                <button onClick={addStudent} disabled={addForm.processing} type="button" className={primaryBtn}>
                    Add student
                </button>
            </div>
        </div>
    );
}

export default function StudentManagementIndex({ rows, classOptions, selectedClassId = null }: Props) {
    const [search, setSearch] = useState('');
    const [yearFilter, setYearFilter] = useState<string>('all');

    const [editingId, setEditingId] = useState<number | null>(null);
    const [editForm, setEditForm] = useState<EditFormState>({
        full_name: '',
        student_number: '',
        year_level: '',
        gender: '',
    });

    const [showImportModal, setShowImportModal] = useState<boolean>(false);
    const [showAddPanel, setShowAddPanel] = useState<boolean>(false);
    const [snackbarMessages, setSnackbarMessages] = useState<string[]>([]);

    const targets = useMemo<ClassOption[]>(() => {
        if (classOptions && classOptions.length > 0) return classOptions;

        const seen = new Map<number, ClassOption>();
        rows.forEach((r) => {
            if (!seen.has(r.classId)) {
                seen.set(r.classId, {
                    id: r.classId,
                    subjectCode: r.subjectCode,
                    subjectTitle: r.subjectTitle,
                    courseCode: r.courseCode,
                    block: r.block,
                });
            }
        });

        return Array.from(seen.values());
    }, [classOptions, rows]);

    const selectedClass = selectedClassId != null ? (targets.find((c) => c.id === selectedClassId) ?? null) : null;

    const [targetClassId, setTargetClassId] = useState<number | ''>(selectedClass?.id ?? '');

    const targetClass = targetClassId !== '' ? (targets.find((c) => c.id === targetClassId) ?? null) : null;

    useEffect(() => {
        setTargetClassId(selectedClass?.id ?? '');
        setYearFilter('all');
        setSearch('');
        setShowAddPanel(false);
        setShowImportModal(false);
    }, [selectedClassId]);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();

        return rows.filter((row) => {
            if (targetClassId !== '' && row.classId !== targetClassId) return false;
            if (yearFilter !== 'all' && String(row.yearLevel ?? '') !== yearFilter) return false;
            if (!q) return true;
            return row.fullName.toLowerCase().includes(q) || (row.studentNumber ?? '').toLowerCase().includes(q);
        });
    }, [rows, search, targetClassId, yearFilter]);

    const hasActiveFilters = search !== '' || targetClassId !== '' || yearFilter !== 'all';

    const clearFilters = (): void => {
        setSearch('');
        setTargetClassId('');
        setYearFilter('all');
    };

    const startEdit = (row: StudentManagementRow): void => {
        setEditingId(row.enrollmentId);
        setEditForm({
            full_name: row.fullName,
            student_number: row.studentNumber ?? '',
            year_level: row.yearLevel != null ? String(row.yearLevel) : '',
            gender: row.gender ?? '',
        });
    };

    const saveEdit = (enrollmentId: number): void => {
        router.patch(
            route('instructor.enrollments.update', enrollmentId),
            {
                full_name: editForm.full_name.trim(),
                student_number: editForm.student_number.trim() || null,
                year_level: editForm.year_level || null,
                gender: editForm.gender || null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setEditingId(null);
                    setSnackbarMessages([]);
                },
                onError: (errors) => {
                    setSnackbarMessages(Object.values(errors).filter(Boolean) as string[]);
                },
            },
        );
    };

    const removeStudent = (enrollmentId: number): void => {
        if (!confirm('Remove this student from the class?')) return;
        router.delete(route('instructor.enrollments.destroy', enrollmentId), {
            preserveScroll: true,
        });
    };

    return (
        <DashboardLayout>
            <Head title="Student Management" />

            <Snackbar messages={snackbarMessages} onClose={() => setSnackbarMessages([])} />

            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h1 className="text-xl font-semibold text-slate-900">Student Management</h1>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            if (targetClassId === '') {
                                setSnackbarMessages(['Choose which class to import into first.']);
                                return;
                            }
                            setShowAddPanel(false);
                            setShowImportModal(true);
                        }}
                        className={ghostBtn}
                    >
                        <Upload className="h-4 w-4" />
                        Import
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            if (targetClassId === '') {
                                setSnackbarMessages(['Choose which class to add the student to first.']);
                                return;
                            }
                            setShowImportModal(false);
                            setShowAddPanel((v) => !v);
                        }}
                        className={`${primaryBtn} whitespace-nowrap`}
                    >
                        <Plus className="h-4 w-4" />
                        Add student
                    </button>
                </div>
            </div>

            <div className="mb-4 flex flex-wrap items-center gap-3">
                <select
                    id="target-class"
                    aria-label="Class"
                    value={targetClassId}
                    onChange={(e) => setTargetClassId(e.target.value ? Number(e.target.value) : '')}
                    className={`${controlClass} min-w-[14rem] flex-1 basis-64`}
                >
                    <option value="">Select a class…</option>
                    {targets.map((c) => (
                        <option key={c.id} value={c.id}>
                            {classLabel(c)}
                        </option>
                    ))}
                </select>

                <div className="group relative w-full shrink-0 sm:w-64">
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-blue-600" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search name or student ID"
                        aria-label="Search students"
                        className={`${controlClass} w-full pl-10`}
                    />
                </div>

                <select
                    value={yearFilter}
                    onChange={(e) => setYearFilter(e.target.value)}
                    aria-label="Year level"
                    className={`${controlClass} shrink-0`}
                >
                    <option value="all">All year levels</option>
                    {Object.entries(YEAR_LEVEL_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>
                            {label} year
                        </option>
                    ))}
                </select>

                <button
                    type="button"
                    onClick={clearFilters}
                    disabled={!hasActiveFilters}
                    title="Clear filters"
                    aria-label="Clear filters"
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 ${
                        hasActiveFilters ? '' : 'invisible'
                    }`}
                >
                    <X className="h-4 w-4" />
                </button>
            </div>

            {showAddPanel && targetClassId !== '' && <AddStudentPanel classId={targetClassId} onDone={() => setShowAddPanel(false)} />}

            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                {/* The table scrolls inside this box, so the header row sticks to the top of the box.
                    overflow-auto also keeps sideways scrolling on small screens. */}
                <div className="max-h-[70vh] overflow-auto">
                    {/* border-separate (not border-collapse) so the header keeps its borders while it sticks. */}
                    <table className="w-full min-w-[820px] border-separate border-spacing-0">
                        <thead className="[&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:border-b [&_th]:border-b-slate-200 [&_th]:bg-slate-50">
                            <tr>
                                <th className={`${th} w-14`}>No.</th>
                                <th className={`${th} w-36`}>Student ID</th>
                                <th className={th}>Student name</th>
                                <th className={th}>Course code</th>
                                <th className={th}>Block</th>
                                <th className={th}>Year level</th>
                                <th className={th}>Gender</th>
                                <th className={`${th} text-right`}>Actions</th>
                            </tr>
                        </thead>
                        <tbody className="[&_td]:border-b [&_td]:border-b-slate-100 [&_tr:last-child>td]:border-b-0">
                            {filtered.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="px-4 py-12 text-center">
                                        <p className="text-sm font-medium text-slate-700">
                                            {hasActiveFilters ? 'No matching students' : 'No students yet'}
                                        </p>
                                        <p className="mt-1 text-sm text-slate-500">
                                            {hasActiveFilters
                                                ? 'Try a different search or clear the filters.'
                                                : 'Import a file or add a student to get started.'}
                                        </p>
                                    </td>
                                </tr>
                            ) : (
                                filtered.map((row, i) => (
                                    <tr key={row.enrollmentId} className={row.isDropped ? 'bg-slate-50 text-slate-400' : 'hover:bg-slate-50'}>
                                        <td className={`${td} text-slate-400`}>{i + 1}</td>

                                        {editingId === row.enrollmentId ? (
                                            <>
                                                <td className="px-3 py-2">
                                                    <input
                                                        value={editForm.student_number}
                                                        onChange={(e) => setEditForm({ ...editForm, student_number: digitsOnly8(e.target.value) })}
                                                        inputMode="numeric"
                                                        maxLength={8}
                                                        className={cellInput}
                                                    />
                                                </td>
                                                <td className="px-3 py-2">
                                                    <input
                                                        value={editForm.full_name}
                                                        onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                                                        placeholder="Last Name, First Name M.I."
                                                        className={cellInput}
                                                    />
                                                </td>
                                                <td className={`${td} text-slate-500`}>{row.courseCode ?? '—'}</td>
                                                <td className={`${td} text-slate-500`}>{row.block ?? '—'}</td>
                                                <td className="px-3 py-2">
                                                    <select
                                                        value={editForm.year_level}
                                                        onChange={(e) => setEditForm({ ...editForm, year_level: e.target.value })}
                                                        className={cellInput}
                                                    >
                                                        <option value="">—</option>
                                                        {Object.entries(YEAR_LEVEL_LABELS).map(([value, label]) => (
                                                            <option key={value} value={value}>
                                                                {label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </td>
                                                <td className="px-3 py-2">
                                                    <select
                                                        value={editForm.gender}
                                                        onChange={(e) =>
                                                            setEditForm({ ...editForm, gender: e.target.value as 'male' | 'female' | '' })
                                                        }
                                                        className={cellInput}
                                                    >
                                                        <option value="">—</option>
                                                        <option value="male">Male</option>
                                                        <option value="female">Female</option>
                                                    </select>
                                                </td>
                                                <td className="px-3 py-2 text-right">
                                                    <div className="inline-flex items-center gap-0.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => saveEdit(row.enrollmentId)}
                                                            title="Save"
                                                            aria-label="Save"
                                                            className={`${iconAction} text-emerald-600 hover:text-emerald-700`}
                                                        >
                                                            <Check className="h-4 w-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setEditingId(null)}
                                                            title="Cancel"
                                                            aria-label="Cancel"
                                                            className={`${iconAction} hover:text-slate-700`}
                                                        >
                                                            <X className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </>
                                        ) : (
                                            <>
                                                <td className={`${td} tabular-nums`}>{row.studentNumber || '—'}</td>
                                                <td className={`${td} font-medium ${row.isDropped ? '' : 'text-slate-900'}`}>
                                                    {row.fullName}
                                                    {row.isDropped && <span className="ml-2 text-xs font-medium text-red-600">Dropped</span>}
                                                </td>
                                                <td className={td} title={row.subjectTitle ?? undefined}>
                                                    {row.courseCode ?? '—'}
                                                </td>
                                                <td className={td}>{row.block ?? '—'}</td>
                                                <td className={td}>
                                                    {row.yearLevel != null ? (YEAR_LEVEL_LABELS[String(row.yearLevel)] ?? row.yearLevel) : '—'}
                                                </td>
                                                <td className={td}>{row.gender === 'male' ? 'Male' : row.gender === 'female' ? 'Female' : '—'}</td>
                                                <td className="px-3 py-2 text-right">
                                                    <div className="inline-flex items-center gap-0.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => startEdit(row)}
                                                            title="Edit"
                                                            aria-label="Edit"
                                                            className={`${iconAction} hover:text-slate-800`}
                                                        >
                                                            <Pencil className="h-4 w-4" />
                                                        </button>
                                                        <DropToggleButton
                                                            classRecordId={row.classId}
                                                            enrollmentId={row.enrollmentId}
                                                            fullName={row.fullName}
                                                            isDropped={row.isDropped}
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => removeStudent(row.enrollmentId)}
                                                            title="Remove from class"
                                                            aria-label="Remove from class"
                                                            className={`${iconAction} hover:bg-red-50 hover:text-red-600`}
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </>
                                        )}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="border-t border-slate-200 px-4 py-2.5">
                    <p className="text-xs text-slate-500 tabular-nums">
                        {filtered.length} {filtered.length === 1 ? 'student' : 'students'}
                    </p>
                </div>
            </div>

            {showImportModal && targetClassId !== '' && (
                <ImportModal
                    classId={targetClassId}
                    classText={targetClass ? classLabel(targetClass) : `Class ${targetClassId}`}
                    onClose={() => setShowImportModal(false)}
                />
            )}
        </DashboardLayout>
    );
}
