import { Head, Link, router } from "@inertiajs/react";
import { useState, type ReactNode } from "react";
import DashboardLayout from "../../../layouts/dashboard-layout";
import { ArrowLeft, Users, Trash2, ClipboardList, Pencil, Check, X } from "lucide-react";

interface ClassRecordDetail {
    id: number;
    semesterAy: string | null;
    course: string;
    courseCode: string | null;
    courseDescription: string;
    schedule: string | null;
    instructor: string;
    collegeDean: string | null;
    programHead: string | null;
    universityRegistrar: string | null;
    vpAcademicAffairs: string | null;
    studentCount: number;
    maleCount: number;
    femaleCount: number;
}

type SignatoryField = "college_dean" | "program_head" | "university_registrar" | "vp_academic_affairs";

interface SignatoryOptions {
    college_dean: string[];
    program_head: string[];
    university_registrar: string[];
    vp_academic_affairs: string[];
}

const primaryButton =
    "inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:ring-offset-2";

const secondaryButton =
    "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40";

// Shared card shell so every section on the page has the same surface and heading style.
function Section({
    title,
    description,
    children,
}: {
    title: string;
    description?: string;
    children: ReactNode;
}) {
    return (
        <section className="rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
                {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
            </div>
            <dl className="divide-y divide-slate-100">{children}</dl>
        </section>
    );
}

// One label/value row. Stacks on mobile, two columns from `sm` up.
function FieldRow({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="grid gap-1 px-5 py-3 sm:min-h-[52px] sm:grid-cols-[200px_1fr] sm:items-center sm:gap-4">
            <dt className="text-sm text-slate-500">{label}</dt>
            <dd className="min-w-0 text-sm text-slate-900">{children}</dd>
        </div>
    );
}

function NotSet() {
    return <span className="text-slate-400">Not yet set</span>;
}

function InfoRow({
    label,
    value,
}: {
    label: string;
    value: string | number | null | undefined;
}) {
    const empty = value === null || value === undefined || value === "";

    return <FieldRow label={label}>{empty ? <NotSet /> : value}</FieldRow>;
}

function SignatoryRow({
    label,
    value,
    field,
    classId,
    options,
}: {
    label: string;
    value: string | null;
    field: SignatoryField;
    classId: number;
    options: string[];
}) {
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(value ?? "");
    const [open, setOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const query = draft.trim().toLowerCase();
    const filtered = options.filter((name) => name.toLowerCase().includes(query));

    const startEdit = () => {
        setDraft(value ?? "");
        setError(null);
        setEditing(true);
        setOpen(true);
    };

    const cancel = () => {
        setEditing(false);
        setOpen(false);
        setError(null);
    };

    const save = (name: string) => {
        if (saving) return;
        setError(null);

        let url: string;
        try {
            url = route("instructor.classes.signatories.update", classId);
        } catch {
            setError("Save route not found. Run: php artisan ziggy:generate, then php artisan optimize:clear.");
            return;
        }

        setSaving(true);
        router.patch(
            url,
            { [field]: name.trim() },
            {
                preserveScroll: true,
                onSuccess: () => cancel(),
                onError: (errors) => setError(Object.values(errors).join(" ") || "Could not save."),
                onFinish: () => setSaving(false),
            }
        );
    };

    return (
        <FieldRow label={label}>
            <div className="flex min-h-[34px] items-center justify-between gap-3">
                {editing ? (
                    <>
                        <div className="relative flex-1">
                            <input
                                autoFocus
                                aria-label={label}
                                value={draft}
                                onChange={(e) => {
                                    setDraft(e.target.value);
                                    setOpen(true);
                                }}
                                onFocus={() => setOpen(true)}
                                onBlur={() => setOpen(false)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") save(draft);
                                    if (e.key === "Escape") cancel();
                                }}
                                maxLength={255}
                                placeholder="Type a name or pick from the list"
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                            />
                            {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
                            {open && filtered.length > 0 && (
                                <ul className="absolute left-0 right-0 top-full z-20 mt-1 max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-md">
                                    {filtered.map((name) => (
                                        <li key={name}>
                                            <button
                                                type="button"
                                                onMouseDown={(e) => {
                                                    e.preventDefault();
                                                    setDraft(name);
                                                    save(name);
                                                }}
                                                className="block w-full px-3 py-1.5 text-left text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                                            >
                                                {name}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                onClick={() => save(draft)}
                                disabled={saving}
                                className="rounded-md p-1.5 text-emerald-600 transition-colors hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 disabled:opacity-50"
                                aria-label="Save"
                            >
                                <Check className="h-4 w-4" />
                            </button>
                            <button
                                type="button"
                                onClick={cancel}
                                disabled={saving}
                                className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 disabled:opacity-50"
                                aria-label="Cancel"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                    </>
                ) : (
                    <>
                        {value ? <span className="min-w-0 truncate">{value}</span> : <NotSet />}
                        <button
                            type="button"
                            onClick={startEdit}
                            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-blue-50 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                            aria-label={`Edit ${label}`}
                        >
                            <Pencil className="h-4 w-4" />
                        </button>
                    </>
                )}
            </div>
        </FieldRow>
    );
}

export default function Show({
    classRecord,
    signatoryOptions,
}: {
    classRecord: ClassRecordDetail;
    signatoryOptions: SignatoryOptions;
}) {
    const [removing, setRemoving] = useState(false);

    const removeClass = (confirmed = false) => {
        setRemoving(true);
        router.delete(route("instructor.classes.destroy", classRecord.id), {
            data: confirmed ? { confirm: true } : {},
            onError: (errors) => {
                setRemoving(false);
                if (errors.confirm) {
                    const ok = window.confirm(
                        errors.confirm + "\n\nClick OK to permanently delete this class."
                    );
                    if (ok) {
                        removeClass(true);
                    }
                }
            },
            onFinish: () => setRemoving(false),
        });
    };

    return (
        <DashboardLayout>
            <Head title={classRecord.courseDescription} />

            {/* Navigation row */}
            <div className="mb-4 flex items-center justify-between gap-3">
                <Link
                    href={route("instructor.classes.index")}
                    className="inline-flex items-center gap-1.5 rounded-md text-sm text-slate-500 transition-colors hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Course Management
                </Link>

                <button
                    type="button"
                    onClick={() => removeClass()}
                    disabled={removing}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 disabled:opacity-50"
                >
                    <Trash2 className="h-4 w-4" />
                    {removing ? "Removing..." : "Remove Class"}
                </button>
            </div>

            {/* Page header: what this class is, and what you can do with it */}
            <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                    <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                        {classRecord.courseDescription}
                    </h1>
                    {(classRecord.courseCode || classRecord.semesterAy) && (
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                            {classRecord.courseCode && (
                                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                                    {classRecord.courseCode}
                                </span>
                            )}
                            {classRecord.semesterAy && <span>{classRecord.semesterAy}</span>}
                        </div>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Link
                        href={route("instructor.students.index", { class: classRecord.id })}
                        className={secondaryButton}
                    >
                        <Users className="h-4 w-4" />
                        Manage Students
                    </Link>
                    <Link
                        href={route("instructor.classes.grades.show", [classRecord.id, "prelim"])}
                        className={primaryButton}
                    >
                        <ClipboardList className="h-4 w-4" />
                        View Grades
                    </Link>
                </div>
            </div>

            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
                <div className="space-y-6">
                    <Section title="Course information">
                        <InfoRow label="Semester, A.Y" value={classRecord.semesterAy} />
                        <InfoRow label="Course" value={classRecord.course} />
                        <InfoRow label="Course Code" value={classRecord.courseCode} />
                        <InfoRow label="Course Description" value={classRecord.courseDescription} />
                        <InfoRow label="Schedule (Day - Time)" value={classRecord.schedule} />
                        <InfoRow label="Instructor" value={classRecord.instructor} />
                    </Section>

                    <Section title="Signatories" description="Pick a name from the list or type a new one.">
                        <SignatoryRow
                            label="College Dean"
                            value={classRecord.collegeDean}
                            field="college_dean"
                            classId={classRecord.id}
                            options={signatoryOptions.college_dean}
                        />
                        <SignatoryRow
                            label="Program Head"
                            value={classRecord.programHead}
                            field="program_head"
                            classId={classRecord.id}
                            options={signatoryOptions.program_head}
                        />
                        <SignatoryRow
                            label="University Registrar"
                            value={classRecord.universityRegistrar}
                            field="university_registrar"
                            classId={classRecord.id}
                            options={signatoryOptions.university_registrar}
                        />
                        <SignatoryRow
                            label="VP for Academic Affairs"
                            value={classRecord.vpAcademicAffairs}
                            field="vp_academic_affairs"
                            classId={classRecord.id}
                            options={signatoryOptions.vp_academic_affairs}
                        />
                    </Section>
                </div>

                {/* Enrollment summary: first on mobile, right column on desktop */}
                <aside className="order-first lg:order-none">
                    <section className="rounded-xl border border-slate-200 bg-white">
                        <div className="border-b border-slate-200 px-5 py-3.5">
                            <h2 className="text-sm font-semibold text-slate-900">Enrollment</h2>
                        </div>

                        <div className="px-5 py-4">
                            <p className="text-3xl font-semibold tabular-nums text-slate-900">
                                {classRecord.studentCount}
                            </p>
                            <p className="mt-0.5 text-sm text-slate-500">
                                {classRecord.studentCount === 1 ? "enrolled student" : "enrolled students"}
                            </p>
                        </div>

                        <dl className="divide-y divide-slate-100 border-t border-slate-200">
                            <div className="flex items-center justify-between px-5 py-3">
                                <dt className="text-sm text-slate-500">Male</dt>
                                <dd className="text-sm font-medium tabular-nums text-slate-900">{classRecord.maleCount}</dd>
                            </div>
                            <div className="flex items-center justify-between px-5 py-3">
                                <dt className="text-sm text-slate-500">Female</dt>
                                <dd className="text-sm font-medium tabular-nums text-slate-900">{classRecord.femaleCount}</dd>
                            </div>
                        </dl>
                    </section>
                </aside>
            </div>
        </DashboardLayout>
    );
}