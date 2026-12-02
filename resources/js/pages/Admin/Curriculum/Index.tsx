import ucuLogo from '@/assets/ucu-logo.png';
import { Field, Flash, Modal, ghostBtn, inputCls, primaryBtn } from '@/components/admin/ui';
import AdminLayout from '@/layouts/admin-layout';
import { Head, router, useForm } from '@inertiajs/react';
import { Archive, ChevronDown, Pencil, Plus, Trash2 } from 'lucide-react';
import { FormEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';

declare const route: (name: string, params?: unknown, absolute?: boolean) => string;

interface Entry {
    id: number;
    year_level: number;
    semester: number;
    code: string;
    title: string;
    units: number;
    lec: number;
    lab: number;
    prerequisite: string | null;
    category: string | null;
    offered_by_cite: boolean;
    retired: boolean;
    classes: number;
}

interface VersionItem {
    id: number;
    label: string;
    draft: boolean;
    created_at: string;
}

interface Props {
    program: string;
    programs: string[];
    canEdit: boolean;
    header: { degree: string; cmo: string; sub: string[] };
    currentCmo: string;
    notes: Record<string, string>;
    entries: Entry[];
    summary: { label: string; units: number }[];
    summaryTotal: number | null;
    signatories: { label: string; name: string; title: string }[];
    versions: VersionItem[];
    version: { id: number; label: string; draft: boolean } | null;
}

type Editor = { entry?: Entry; year: number; semester: number } | null;

const YEARS = ['FIRST YEAR', 'SECOND YEAR', 'THIRD YEAR', 'FOURTH YEAR', 'FIFTH YEAR'];
const YEAR_NAMES = ['First Year', 'Second Year', 'Third Year', 'Fourth Year', 'Fifth Year'];
const CATEGORIES = [
    { value: '', label: 'None' },
    { value: 'general', label: 'General Education Core' },
    { value: 'major', label: 'Major / Specialization' },
    { value: 'elective', label: 'IT Elective' },
    { value: 'mandated', label: 'Mandated' },
    { value: 'other', label: 'Other (ORATA, GEC Electives)' },
];
const DOWNLOADS = [
    { format: 'docx', label: 'Word (.docx)' },
    { format: 'xlsx', label: 'Excel (.xlsx)' },
    { format: 'pdf', label: 'PDF (.pdf)' },
];
const RESULT_LABELS = ['Total Earn Units', 'Incomplete', 'Failed', 'Dropped', 'Highest Grade', 'Lowest Grade', 'Total of GWA'];
const blank = (n: number) => (n ? n : '');

const SHEET_W = 1500;
const PAGE_W = 768;
const PAGE_H = 1200;

const normalize = (value: string) => value.trim().toUpperCase().replace(/\s+/g, ' ');

const sheetCss = `
.curriculum-layout {
  --paper: #fff;
  --ink: #000;
  --heading: #b7b7b7;
  --result: #ffabab;
  box-sizing: border-box;
  width: 100%;
  max-width: 1500px;
  padding: 12px;
  background: var(--paper);
  color: var(--ink);
  font: 13px/1.3 Tahoma, Arial, sans-serif;
}
.curriculum-layout *, .curriculum-layout *::before, .curriculum-layout *::after { box-sizing: border-box; }
.curriculum-layout p, .curriculum-layout h1, .curriculum-layout h2, .curriculum-layout h3 { margin: 0; }
.curriculum-layout table { width: 100%; border-collapse: collapse; }
.curriculum-masthead { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 22%); column-gap: 2%; align-items: start; }
.student-identity { grid-column: 1; grid-row: 1; table-layout: fixed; }
.student-identity th, .student-identity td { height: 32px; padding: 3px 6px; border: 1px solid var(--ink); font-weight: 400; }
.student-identity th { width: 18%; text-align: right; }
.curriculum-header { grid-column: 1 / -1; grid-row: 2; display: flex; align-items: center; justify-content: center; gap: 17px; padding: 8px 24% 22px; text-align: center; min-width: 0; }
.curriculum-header img { width: auto; height: 64px; object-fit: contain; flex-shrink: 0; }
.curriculum-header h1 { font: 700 20px Arial, sans-serif; }
.curriculum-header h2 { margin: 3px 0; font: 700 17px Arial, sans-serif; }
.curriculum-header p { font: 12px/1.6 Arial, sans-serif; }
.curriculum-note { grid-column: 2; grid-row: 1 / 3; justify-self: end; width: 100%; max-width: 260px; margin-top: 8px; padding: 3px; border: 1px solid var(--ink); font: 13px/1.4 Arial, sans-serif; }
.curriculum-note ul { margin: 0; padding-left: 17px; list-style: disc; }
.academic-year { margin: 8px 0 24px; }
.academic-year > h3 { margin: 0 0 8px; text-align: center; font: 700 15px Arial, sans-serif; }
.semester-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; align-items: start; }
.middle-term { grid-column: 2; }
.semester-wrap { display: flex; align-items: flex-start; gap: 1.2%; min-width: 0; }
.semester-content { flex: 1; min-width: 0; }
.semester-table { table-layout: fixed; }
.semester-table caption { padding: 5px; border: 1px solid var(--ink); border-bottom: 0; background: var(--heading); font-weight: 700; font-size: 14px; text-align: center; }
.semester-table th, .semester-table td { padding: 5px 4px; border: 1px solid var(--ink); overflow-wrap: anywhere; }
.semester-table thead th { background: var(--paper); text-align: center; font-size: 12px; }
.semester-table thead th.nowrap { white-space: nowrap; overflow-wrap: normal; word-break: keep-all; }
.semester-table tbody tr { height: 28px; }
.semester-table tbody th { text-align: left; font-size: 12px; font-weight: 700; }
.semester-table tbody td { font-size: 12px; }
.semester-table tbody td:nth-child(n+3), .semester-table tfoot td { text-align: center; }
.semester-table tfoot th { text-align: right; }
.semester-table tfoot tr { font-weight: 700; }
.code-column { width: 13%; }
.unit-column { width: 9%; }
.hour-column { width: 7%; }
.prerequisite-column { width: 15%; }
.action-column { width: 11%; }
.curriculum-layout .result-cell { background: var(--result); }
.evaluator-line { display: grid; grid-template-columns: 1fr 1fr; min-height: 34px; border: 1px solid var(--ink); border-top: 0; font-size: 11px; }
.evaluator-line span { padding: 5px 6px; }
.evaluator-line span:first-child { border-right: 1px solid var(--ink); }
.student-signature { display: grid; grid-template-columns: 1.5fr 1fr; flex: 0 0 11.4%; height: var(--signature-height, 168px); min-height: 92px; margin-top: var(--signature-top, 70px); border: 1px solid var(--ink); overflow: hidden; font: 9px/1.15 Tahoma, Arial, sans-serif; }
.signature-space { border-right: 1px solid var(--ink); }
.signature-label { display: flex; align-items: center; justify-content: center; writing-mode: vertical-rl; transform: rotate(180deg); text-align: center; white-space: normal; padding: 3px 1px; }
.associate-note { margin-top: 12px !important; font-size: 12px; font-weight: 700; font-style: italic; }
.curriculum-summary { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 26px; align-items: start; }
.curriculum-summary th { padding: 5px 0; text-align: left; font-weight: 400; }
.curriculum-layout .academic-summary { width: max-content; justify-self: start; }
.curriculum-layout .academic-summary th { padding: 5px 24px 5px 0; white-space: nowrap; }
.curriculum-layout .academic-summary td { width: 85px; min-width: 85px; border: 1px solid var(--ink); }
.curriculum-summary h3 { margin-bottom: 8px; font: 700 13px Arial, sans-serif; }
.unit-summary td { width: 40px; text-align: right; }
.unit-total { border-top: 1px solid var(--ink); }
.unit-total th { font-weight: 700; }
.signatory { margin-top: 20px; font-size: 12px; }
.signatory strong, .signatory span { display: block; margin: 9px 0 0 22px; }
.signatory strong { font-weight: 700; }
.signatory span { margin-top: 4px; font-style: italic; }

@media screen and (max-width: 1200px) {
  .semester-pair { grid-template-columns: 1fr; }
  .middle-term { grid-column: auto; }
}
@media screen and (max-width: 600px) {
  .curriculum-layout { padding: 6px; font-size: 11px; }
  .curriculum-masthead { grid-template-columns: 1fr; }
  .curriculum-header { gap: 10px; padding-inline: 0; }
  .curriculum-header h1 { font-size: 17px; }
  .curriculum-header h2 { font-size: 14px; }
  .curriculum-note { grid-column: 1; grid-row: 3; max-width: 180px; margin: 0 0 12px; font-size: 11px; }
  .semester-table th, .semester-table td { padding: 4px 2px; }
  .semester-table thead th { font-size: 10px; }
  .evaluator-line { font-size: 9px; min-height: 28px; }
  .student-signature { font-size: 8px; }
  .curriculum-summary { grid-template-columns: 1fr; gap: 20px; }
}

#print-root { display: none; }

@media print {
  @page { size: 8.5in 14in; margin: 0.25in; }
  html, body { height: auto !important; overflow: visible !important; margin: 0 !important; padding: 0 !important; background: #fff !important; }
  body > *:not(#print-root) { display: none !important; }
  #print-root { display: block !important; position: static !important; width: 1500px; zoom: var(--print-zoom, 0.5); }
  #print-root .curriculum-layout {
    width: 1500px; max-width: none; margin: 0 !important; padding: 12px;
    border: 0 !important; border-radius: 0 !important;
    print-color-adjust: exact; -webkit-print-color-adjust: exact;
  }
  #print-root .curriculum-layout * { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  #print-root .curriculum-masthead { grid-template-columns: minmax(0, 1fr) minmax(0, 22%); }
  #print-root .semester-pair { grid-template-columns: 1fr 1fr; }
  #print-root .middle-term { grid-column: 2; }
  #print-root .curriculum-summary { grid-template-columns: 1fr 1fr; }
}
`;

function semesterTitle(year: number, sem: number) {
    if (sem === 1) return 'First Semester';
    if (sem === 2) return 'Second Semester';
    return `${YEAR_NAMES[year - 1]} - Middle Term`;
}

function SubjectForm({
    program,
    editor,
    draftId,
    onClose,
}: {
    program: string;
    editor: NonNullable<Editor>;
    draftId: number | null;
    onClose: () => void;
}) {
    const entry = editor.entry;

    const form = useForm({
        program,
        code: entry?.code ?? '',
        title: entry?.title ?? '',
        year_level: String(entry?.year_level ?? editor.year),
        semester: String(entry?.semester ?? editor.semester),
        units: String(entry?.units ?? 3),
        lec: String(entry?.lec ?? 3),
        lab: String(entry?.lab ?? 0),
        prerequisite: entry?.prerequisite ?? '',
        category: entry?.category ?? '',
        offered_by_cite: entry?.offered_by_cite ?? true,
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        const options = { preserveScroll: true, onSuccess: onClose };

        if (draftId !== null) {
            if (entry) form.put(route('admin.curriculum.draft.update', { id: draftId, index: entry.id - 1 }), options);
            else form.post(route('admin.curriculum.draft.store', { id: draftId }), options);

            return;
        }

        if (entry) form.put(route('admin.curriculum.update', entry.id), options);
        else form.post(route('admin.curriculum.store'), options);
    };

    const codeChanged = entry && form.data.code.trim() !== entry.code;

    return (
        <form onSubmit={submit} className="space-y-4">
            {entry && entry.classes > 0 && (
                <p className="border-l-2 border-amber-400 pl-3 text-xs text-slate-600">
                    {entry.classes} existing class(es) use this subject. Changes to the title, units or hours also apply to them.
                    {codeChanged ? ' A changed code creates a new subject; existing classes keep the old code.' : ''}
                </p>
            )}

            <div className="grid grid-cols-[9rem_1fr] gap-3">
                <Field label="Course code" error={form.errors.code}>
                    <input className={inputCls} value={form.data.code} onChange={(e) => form.setData('code', e.target.value)} autoFocus />
                </Field>
                <Field label="Course description" error={form.errors.title}>
                    <input className={inputCls} value={form.data.title} onChange={(e) => form.setData('title', e.target.value)} />
                </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <Field label="Year level" error={form.errors.year_level}>
                    <select className={inputCls} value={form.data.year_level} onChange={(e) => form.setData('year_level', e.target.value)}>
                        {YEAR_NAMES.map((name, i) => (
                            <option key={name} value={i + 1}>
                                {name}
                            </option>
                        ))}
                    </select>
                </Field>
                <Field label="Semester" error={form.errors.semester}>
                    <select className={inputCls} value={form.data.semester} onChange={(e) => form.setData('semester', e.target.value)}>
                        <option value="1">First Semester</option>
                        <option value="2">Second Semester</option>
                        <option value="3">Middle Term</option>
                    </select>
                </Field>
            </div>

            <div className="grid grid-cols-3 gap-3">
                <Field label="Units" error={form.errors.units}>
                    <input type="number" min={0} className={inputCls} value={form.data.units} onChange={(e) => form.setData('units', e.target.value)} />
                </Field>
                <Field label="Lec hours" error={form.errors.lec}>
                    <input type="number" min={0} className={inputCls} value={form.data.lec} onChange={(e) => form.setData('lec', e.target.value)} />
                </Field>
                <Field label="Lab hours" error={form.errors.lab}>
                    <input type="number" min={0} className={inputCls} value={form.data.lab} onChange={(e) => form.setData('lab', e.target.value)} />
                </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <Field label="Pre-requisites" error={form.errors.prerequisite}>
                    <input
                        className={inputCls}
                        placeholder="None"
                        value={form.data.prerequisite}
                        onChange={(e) => form.setData('prerequisite', e.target.value)}
                    />
                </Field>
                <Field label="Summary category" error={form.errors.category}>
                    <select className={inputCls} value={form.data.category} onChange={(e) => form.setData('category', e.target.value)}>
                        {CATEGORIES.map((c) => (
                            <option key={c.value} value={c.value}>
                                {c.label}
                            </option>
                        ))}
                    </select>
                </Field>
            </div>

            <label className="flex items-start gap-2 text-sm text-slate-700">
                <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={form.data.offered_by_cite}
                    onChange={(e) => form.setData('offered_by_cite', e.target.checked)}
                />
                <span>
                    Taught by CITE instructors
                    <span className="block text-xs text-slate-500">Shows in the instructor create-class list. Turn off for GE, NSTP and PATHFIT subjects.</span>
                </span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={onClose} className={ghostBtn}>
                    Cancel
                </button>
                <button type="submit" disabled={form.processing} className={primaryBtn}>
                    {entry ? 'Save changes' : 'Add subject'}
                </button>
            </div>
        </form>
    );
}

function HeaderForm({
    program,
    header,
    draftId,
    onClose,
}: {
    program: string;
    header: Props['header'];
    draftId: number | null;
    onClose: () => void;
}) {
    const form = useForm({ program, degree: header.degree, cmo: header.cmo, version_id: draftId });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.put(route('admin.curriculum.header'), { preserveScroll: true, onSuccess: onClose });
    };

    const cmoChanged = draftId === null && header.cmo !== '' && form.data.cmo.trim() !== header.cmo;

    return (
        <form onSubmit={submit} className="space-y-4">
            <Field label="Degree name" error={form.errors.degree}>
                <input className={inputCls} value={form.data.degree} onChange={(e) => form.setData('degree', e.target.value)} autoFocus />
            </Field>
            <Field label="CMO / curriculum reference" error={form.errors.cmo}>
                <input
                    className={inputCls}
                    placeholder="(CMO No. 25 Series 2015)"
                    value={form.data.cmo}
                    onChange={(e) => form.setData('cmo', e.target.value)}
                />
            </Field>

            {cmoChanged && (
                <p className="border-l-2 border-slate-300 pl-3 text-xs text-slate-600">
                    The current curriculum {header.cmo} will be saved as a version before this change, and the new CMO becomes the current one.
                </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={onClose} className={ghostBtn}>
                    Cancel
                </button>
                <button type="submit" disabled={form.processing} className={primaryBtn}>
                    Save header
                </button>
            </div>
        </form>
    );
}

function SemesterTable({
    title,
    rows,
    editing,
    onEdit,
    onAdd,
    canRetire,
    onRetire,
    onDelete,
}: {
    title: string;
    rows: Entry[];
    editing: boolean;
    onEdit: (e: Entry) => void;
    onAdd: () => void;
    canRetire: boolean;
    onRetire: (e: Entry) => void;
    onDelete: (e: Entry) => void;
}) {
    const content = useRef<HTMLDivElement>(null);
    const signature = useRef<HTMLDivElement>(null);

    const active = rows.filter((r) => !r.retired);
    const sum = (k: 'units' | 'lec' | 'lab') => active.reduce((n, r) => n + r[k], 0);
    const cols = editing ? 7 : 6;

    useLayoutEffect(() => {
        const host = content.current;
        const box = signature.current;

        if (!host || !box) return;

        const body = host.querySelector('tbody');

        if (!body) return;

        const measure = () => {
            const bounds = body.getBoundingClientRect();
            box.style.setProperty('--signature-top', `${bounds.top - host.getBoundingClientRect().top}px`);
            box.style.setProperty('--signature-height', `${bounds.height}px`);
        };

        measure();

        const observer = new ResizeObserver(measure);
        observer.observe(host);

        return () => observer.disconnect();
    }, [editing]);

    return (
        <div className="semester-wrap">
            <div className="semester-content" ref={content}>
                <table className="semester-table">
                    <caption>{title}</caption>
                    <colgroup>
                        <col className="code-column" />
                        <col />
                        <col className="unit-column" />
                        <col className="hour-column" />
                        <col className="hour-column" />
                        <col className="prerequisite-column" />
                        {editing && <col className="action-column" />}
                    </colgroup>
                    <thead>
                        <tr>
                            <th rowSpan={2}>Course Code</th>
                            <th rowSpan={2}>Course Description</th>
                            <th rowSpan={2} className="nowrap">
                                Units
                            </th>
                            <th colSpan={2}>Hours</th>
                            <th rowSpan={2}>Pre-requisites</th>
                            {editing && <th rowSpan={2}>Actions</th>}
                        </tr>
                        <tr>
                            <th>Lec</th>
                            <th>Lab</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((r) => (
                            <tr key={r.id}>
                                <th scope="row">
                                    {r.code}
                                    {editing && !r.offered_by_cite && <span className="mt-0.5 block text-[10px] font-normal text-slate-400">Not CITE</span>}
                                </th>
                                <td style={{ textAlign: 'left' }}>
                                    {r.title}
                                    {editing && r.classes > 0 && <span className="mt-0.5 block text-[10px] text-blue-600">{r.classes} class(es)</span>}
                                </td>
                                <td>{r.units}</td>
                                <td>{blank(r.lec)}</td>
                                <td>{blank(r.lab)}</td>
                                <td>{r.prerequisite || 'None'}</td>
                                {editing && (
                                    <td>
                                        <div className="inline-flex gap-0.5">
                                            <button type="button" title="Edit" onClick={() => onEdit(r)} className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
                                                <Pencil className="h-3.5 w-3.5" />
                                            </button>
                                            {canRetire && (
                                                <button type="button" title="Retire" onClick={() => onRetire(r)} className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-amber-600">
                                                    <Archive className="h-3.5 w-3.5" />
                                                </button>
                                            )}
                                            {r.classes === 0 && (
                                                <button type="button" title="Delete" onClick={() => onDelete(r)} className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600">
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                )}
                            </tr>
                        ))}
                        {editing && (
                            <tr>
                                <td colSpan={cols} style={{ textAlign: 'center' }}>
                                    <button type="button" onClick={onAdd} className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700">
                                        <Plus className="h-3.5 w-3.5" /> Add subject
                                    </button>
                                </td>
                            </tr>
                        )}
                    </tbody>
                    <tfoot>
                        <tr>
                            <th colSpan={2}>Total</th>
                            <td>{sum('units')}</td>
                            <td>{sum('lec')}</td>
                            <td>{sum('lab')}</td>
                            <td />
                            {editing && <td />}
                        </tr>
                    </tfoot>
                </table>
                <div className="evaluator-line">
                    <span>Evaluator:</span>
                    <span>Date:</span>
                </div>
            </div>
            {!editing && (
                <div className="student-signature" ref={signature}>
                    <div className="signature-space" />
                    <span className="signature-label">Student Signature / Date</span>
                </div>
            )}
        </div>
    );
}

export default function CurriculumIndex({
    program,
    programs,
    canEdit,
    header,
    currentCmo,
    notes,
    entries,
    summary,
    summaryTotal,
    signatories,
    versions,
    version,
}: Props) {
    const [editing, setEditing] = useState(false);
    const [editor, setEditor] = useState<Editor>(null);
    const [headerOpen, setHeaderOpen] = useState(false);
    const [downloadOpen, setDownloadOpen] = useState(false);
    const downloadRef = useRef<HTMLDivElement>(null);

    const viewing = version !== null;
    const isDraft = version?.draft === true;
    const readOnly = !canEdit || (viewing && !isDraft);
    const draftId = isDraft && version ? version.id : null;
    const isEditing = canEdit && editing && !readOnly;

    useEffect(() => {
        const onClick = (e: MouseEvent) => {
            if (downloadRef.current && !downloadRef.current.contains(e.target as Node)) setDownloadOpen(false);
        };

        document.addEventListener('mousedown', onClick);

        return () => document.removeEventListener('mousedown', onClick);
    }, []);

    useEffect(() => {
        const before = () => {
            const source = document.getElementById('curriculum-sheet');

            if (!source) return;

            document.getElementById('print-root')?.remove();

            const root = document.createElement('div');
            root.id = 'print-root';

            const clone = source.cloneNode(true) as HTMLElement;
            clone.removeAttribute('id');
            root.appendChild(clone);
            document.body.appendChild(root);

            root.style.cssText = `display:block;position:absolute;left:-10000px;top:0;width:${SHEET_W}px;`;
            clone.style.cssText = `width:${SHEET_W}px;max-width:none;margin:0;border:0;border-radius:0;`;

            root.querySelectorAll<HTMLElement>('.semester-wrap').forEach((wrap) => {
                const host = wrap.querySelector<HTMLElement>('.semester-content');
                const box = wrap.querySelector<HTMLElement>('.student-signature');
                const body = host?.querySelector('tbody');

                if (!host || !box || !body) return;

                const bounds = body.getBoundingClientRect();
                box.style.setProperty('--signature-top', `${bounds.top - host.getBoundingClientRect().top}px`);
                box.style.setProperty('--signature-height', `${bounds.height}px`);
            });

            const height = clone.scrollHeight;
            const zoom = Math.min(PAGE_W / SHEET_W, PAGE_H / height);

            root.style.cssText = `--print-zoom:${zoom};`;
            clone.style.cssText = '';
        };

        const after = () => document.getElementById('print-root')?.remove();

        window.addEventListener('beforeprint', before);
        window.addEventListener('afterprint', after);

        return () => {
            window.removeEventListener('beforeprint', before);
            window.removeEventListener('afterprint', after);
            after();
        };
    }, []);

    const visible = entries.filter((e) => !e.retired);
    const blankCurriculum = visible.length === 0 && !readOnly;

    const years = new Map<number, Map<number, Entry[]>>();
    visible.forEach((e) => {
        if (!years.has(e.year_level)) years.set(e.year_level, new Map());
        const sems = years.get(e.year_level)!;
        if (!sems.has(e.semester)) sems.set(e.semester, []);
        sems.get(e.semester)!.push(e);
    });

    if (blankCurriculum || isEditing) {
        const slots = isEditing ? [1, 2, 3] : [1, 2];

        [1, 2, 3, 4].forEach((y) => {
            if (!years.has(y)) years.set(y, new Map());
            const sems = years.get(y)!;

            slots.forEach((s) => {
                if (!sems.has(s)) sems.set(s, []);
            });
        });
    }

    const switchProgram = (p: string) => router.get(route('admin.curriculum.index'), { program: p });

    const switchVersion = (value: string) =>
        router.get(route('admin.curriculum.index'), value ? { program, version: value } : { program }, { preserveScroll: true });

    const downloadUrl = (format: string) => route('admin.curriculum.download', { format, program, ...(version ? { version: version.id } : {}) });

    const printSheet = () => {
        setEditing(false);
        setTimeout(() => window.print(), 100);
    };

    const saveVersion = () => {
        if (confirm(`Save the current curriculum as "${currentCmo}"?`)) {
            router.post(route('admin.curriculum.versions.store'), { program }, { preserveScroll: true });
        }
    };

    const newCurriculum = () => {
        if (confirm('Start a new curriculum as a draft? The active curriculum stays as it is until you set the draft as active.')) {
            router.post(route('admin.curriculum.new'), { program }, { onSuccess: () => setEditing(true) });
        }
    };

    const activate = () => {
        if (!version) return;

        if (confirm(`Set "${version.label}" as the active curriculum? The current active curriculum is saved as a version first.`)) {
            router.post(route('admin.curriculum.versions.activate', version.id));
        }
    };

    const deleteVersion = () => {
        if (version && confirm(`Delete the saved version "${version.label}"? This cannot be undone.`)) {
            router.delete(route('admin.curriculum.versions.destroy', version.id));
        }
    };

    const dependentsOf = (target: Entry) => {
        const code = normalize(target.code);

        if (!code) return [];

        const escaped = code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const pattern = new RegExp(`(?<![A-Z0-9])${escaped}(?![A-Z0-9])`);

        return entries.filter((e) => e.id !== target.id && !e.retired && e.prerequisite && pattern.test(normalize(e.prerequisite)));
    };

    const prerequisiteWarning = (target: Entry) => {
        const dependents = dependentsOf(target);

        if (dependents.length === 0) return '';

        const list = dependents.map((d) => d.code).join(', ');

        return `WARNING: ${target.code} is a pre-requisite of ${list}. ${dependents.length === 1 ? 'That subject' : 'Those subjects'} will still list ${target.code} as a pre-requisite.\n\n`;
    };

    const retire = (e: Entry) => {
        const note =
            e.classes > 0
                ? `${e.classes} existing class(es) keep it, but instructors can no longer pick it for new classes.`
                : 'Instructors can no longer pick it for new classes.';

        if (confirm(`${prerequisiteWarning(e)}Retire ${e.code}? ${note}`)) {
            router.patch(route('admin.curriculum.retire', e.id), {}, { preserveScroll: true });
        }
    };

    const remove = (e: Entry) => {
        const warning = prerequisiteWarning(e);

        if (draftId !== null) {
            if (confirm(`${warning}Remove ${e.code} from this draft?`)) {
                router.delete(route('admin.curriculum.draft.destroy', { id: draftId, index: e.id - 1 }), { preserveScroll: true });
            }

            return;
        }

        if (confirm(`${warning}Delete ${e.code} permanently? No classes use it.`)) {
            router.delete(route('admin.curriculum.destroy', e.id), { preserveScroll: true });
        }
    };

    return (
        <AdminLayout>
            <Head title="Curriculum" />
            <style>{sheetCss}</style>

            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-xl font-semibold text-slate-900 md:text-2xl">Curriculum</h1>

                <div className="flex flex-wrap items-center gap-2">
                    {isEditing && (
                        <button className={ghostBtn} onClick={() => setHeaderOpen(true)}>
                            Edit header
                        </button>
                    )}

                    {canEdit && !viewing && (
                        <>
                            <button className={ghostBtn} onClick={newCurriculum}>
                                New curriculum
                            </button>
                            <button className={ghostBtn} onClick={saveVersion}>
                                Save version
                            </button>
                        </>
                    )}

                    <div ref={downloadRef} className="relative">
                        <button className={ghostBtn} onClick={() => setDownloadOpen((v) => !v)} aria-expanded={downloadOpen}>
                            Download <ChevronDown className="h-3.5 w-3.5" />
                        </button>
                        {downloadOpen && (
                            <div className="absolute right-0 z-30 mt-1 w-44 rounded-lg border border-slate-200 bg-white p-1 shadow-md">
                                {DOWNLOADS.map((x) => (
                                    <a
                                        key={x.format}
                                        href={downloadUrl(x.format)}
                                        onClick={() => setDownloadOpen(false)}
                                        className="block rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                                    >
                                        {x.label}
                                    </a>
                                ))}
                            </div>
                        )}
                    </div>

                    <button className={ghostBtn} onClick={printSheet}>
                        Print
                    </button>

                    {!readOnly && (
                        <button className={editing ? primaryBtn : ghostBtn} onClick={() => setEditing((v) => !v)}>
                            {editing ? 'Done editing' : 'Edit curriculum'}
                        </button>
                    )}
                </div>
            </div>

            <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-slate-200">
                <div className="flex gap-6" role="tablist" aria-label="Program">
                    {programs.map((p) => (
                        <button
                            key={p}
                            role="tab"
                            aria-selected={program === p}
                            onClick={() => switchProgram(p)}
                            className={`-mb-px border-b-2 pb-2.5 text-sm font-medium transition ${
                                program === p ? 'border-blue-600 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800'
                            }`}
                        >
                            {p}
                        </button>
                    ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pb-2">
                    <label htmlFor="curriculum-version" className="text-sm text-slate-500">
                        Version
                    </label>
                    <select
                        id="curriculum-version"
                        value={version ? String(version.id) : ''}
                        onChange={(e) => switchVersion(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800"
                    >
                        <option value="">{currentCmo ? `${currentCmo} (active)` : 'Untitled (active)'}</option>
                        {versions
                            .filter((v) => canEdit || !v.draft)
                            .map((v) => (
                                <option key={v.id} value={v.id}>
                                    {v.draft ? `${v.label} (draft)` : v.label}
                                </option>
                            ))}
                    </select>
                    {canEdit && viewing && (
                        <>
                            <button type="button" onClick={activate} className={primaryBtn}>
                                Set as active
                            </button>
                            <button type="button" onClick={deleteVersion} className="px-2 text-sm font-medium text-red-600 hover:underline">
                                Delete version
                            </button>
                        </>
                    )}
                </div>
            </div>

            <Flash />

            {!canEdit && (
                <div className="mb-4 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
                    View only. You can view, download and print this curriculum, but only the Program Head of {program} and the Super Administrator can edit it.
                </div>
            )}

            {viewing && version && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
                    <span>
                        <span className="font-semibold text-slate-900">{isDraft ? 'Draft' : 'Saved version'}</span>{' '}
                        {isDraft ? `"${version.label}" is not active yet.` : `"${version.label}" is read-only.`}
                    </span>
                    <button type="button" onClick={() => switchVersion('')} className="font-medium text-blue-600 hover:underline">
                        Back to current
                    </button>
                </div>
            )}

            {visible.length === 0 && !blankCurriculum ? (
                <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center text-sm text-slate-500">
                    No curriculum loaded for {program}.{' '}
                    {readOnly ? '' : isEditing ? 'Use Add subject to start.' : 'Click Edit curriculum to add subjects.'}
                </div>
            ) : (
                <article id="curriculum-sheet" className="curriculum-layout mx-auto rounded-xl border border-slate-200">
                    <div className="curriculum-masthead">
                        <table className="student-identity" aria-label="Student identification">
                            <tbody>
                                <tr>
                                    <th>IDNO:</th>
                                    <td />
                                </tr>
                                <tr>
                                    <th>NAME:</th>
                                    <td />
                                </tr>
                            </tbody>
                        </table>
                        <header className="curriculum-header">
                            <img src={ucuLogo} alt="UCU Logo" />
                            <div>
                                <h1>URDANETA CITY UNIVERSITY</h1>
                                <p>Urdaneta City, Pangasinan</p>
                                <p>CURRICULUM for</p>
                                <h2>{header.degree}</h2>
                                {header.sub.map((line) => (
                                    <p key={line}>{line}</p>
                                ))}
                            </div>
                        </header>
                        <aside className="curriculum-note">
                            <strong>NOTE:</strong>
                            <p>Bring your evaluation form during</p>
                            <ul>
                                <li>Evaluation schedule</li>
                                <li>Enrollment schedule</li>
                                <li>Academic consultation</li>
                            </ul>
                            <p>Don’t lose this evaluation form.</p>
                            <p>Don’t fold this evaluation form.</p>
                        </aside>
                    </div>

                    {[...years.entries()]
                        .sort(([a], [b]) => a - b)
                        .map(([year, sems]) => (
                            <section className="academic-year" key={year}>
                                <h3>{YEARS[year - 1]}</h3>
                                <div className="semester-pair">
                                    {[...sems.entries()]
                                        .sort(([a], [b]) => a - b)
                                        .map(([sem, rows]) => (
                                            <div key={sem} className={sem === 3 ? 'middle-term' : undefined}>
                                                <SemesterTable
                                                    title={semesterTitle(year, sem)}
                                                    rows={rows}
                                                    editing={isEditing}
                                                    onEdit={(entry) => setEditor({ entry, year, semester: sem })}
                                                    onAdd={() => setEditor({ year, semester: sem })}
                                                    canRetire={draftId === null}
                                                    onRetire={retire}
                                                    onDelete={remove}
                                                />
                                            </div>
                                        ))}
                                </div>
                                {notes[String(year)] && <p className="associate-note">{notes[String(year)]}</p>}
                            </section>
                        ))}

                    <section className="curriculum-summary">
                        <table className="academic-summary">
                            <tbody>
                                {RESULT_LABELS.map((label) => (
                                    <tr key={label}>
                                        <th>{label}</th>
                                        <td className="result-cell" />
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <div>
                            {summary.length > 0 && (
                                <>
                                    <h3>SUMMARY OF UNITS</h3>
                                    <table className="unit-summary">
                                        <tbody>
                                            {summary.map((s) => (
                                                <tr key={s.label}>
                                                    <th>{s.label}</th>
                                                    <td>{s.units}</td>
                                                </tr>
                                            ))}
                                            <tr className="unit-total">
                                                <th>Total</th>
                                                <td>{summaryTotal}</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </>
                            )}
                            {signatories.map((s) => (
                                <div className="signatory" key={s.label}>
                                    {s.label}
                                    <strong>{s.name ? s.name.toUpperCase() : '________________________________'}</strong>
                                    <span>{s.title}</span>
                                </div>
                            ))}
                        </div>
                    </section>
                </article>
            )}

            {editor && (
                <Modal title={editor.entry ? `Edit ${editor.entry.code}` : 'Add subject'} onClose={() => setEditor(null)}>
                    <SubjectForm program={program} editor={editor} draftId={draftId} onClose={() => setEditor(null)} />
                </Modal>
            )}

            {headerOpen && (
                <Modal title="Edit header" onClose={() => setHeaderOpen(false)}>
                    <HeaderForm program={program} header={header} draftId={draftId} onClose={() => setHeaderOpen(false)} />
                </Modal>
            )}
        </AdminLayout>
    );
}