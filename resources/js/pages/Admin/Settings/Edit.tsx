import { Flash, PageHeader, digitsOnly, inputCls, primaryBtn } from '@/components/admin/ui';
import AdminLayout from '@/layouts/admin-layout';
import { Head, router, useForm } from '@inertiajs/react';
import { Plus, X } from 'lucide-react';
import { FormEvent, ReactNode } from 'react';

declare const route: (name: string, params?: unknown, absolute?: boolean) => string;

interface NameItem {
    id: number;
    name: string;
}

interface SignatoryGroup {
    role: string;
    label: string;
    names: NameItem[];
}

interface Props {
    settings: {
        passing_grade: number | string;
    };
    signatoryGroups: SignatoryGroup[];
}

const CITE_ROLES = ['college_dean', 'program_head_bsit', 'program_head_blis'];
const UNIVERSITY_ROLES = ['university_registrar', 'vp_academic_affairs'];

const HINTS: Record<string, string> = {
    college_dean: 'Offered on BSIT and BLIS classes.',
    program_head_bsit: 'Offered on BSIT classes.',
    program_head_blis: 'Offered on BLIS classes.',
    university_registrar: 'Offered on every class.',
    vp_academic_affairs: 'Offered on every class.',
};

function SignatoryRow({ group }: { group: SignatoryGroup }) {
    const form = useForm({ role: group.role, name: '' });

    const add = (e: FormEvent) => {
        e.preventDefault();
        if (!form.data.name.trim()) return;
        form.post(route('admin.signatories.store'), {
            preserveScroll: true,
            onSuccess: () => form.reset('name'),
        });
    };

    const remove = (item: NameItem) => {
        if (!window.confirm(`Remove "${item.name}" from the ${group.label} list?`)) return;
        router.delete(route('admin.signatories.destroy', item.id), { preserveScroll: true });
    };

    return (
        <div className="px-5 py-5">
            <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-sm font-semibold text-slate-900">{group.label}</h3>
                <span className="shrink-0 text-xs text-slate-400 tabular-nums">
                    {group.names.length} {group.names.length === 1 ? 'name' : 'names'}
                </span>
            </div>
            {HINTS[group.role] && <p className="mt-0.5 text-xs text-slate-500">{HINTS[group.role]}</p>}

            <div className="mt-3 flex min-h-8 flex-wrap gap-2">
                {group.names.length === 0 && <span className="py-1 text-sm text-slate-400">No names yet</span>}
                {group.names.map((item) => (
                    <span
                        key={item.id}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 py-0.5 pr-0.5 pl-2.5 text-sm text-slate-700"
                    >
                        {item.name}
                        <button
                            type="button"
                            onClick={() => remove(item)}
                            className="rounded p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                            aria-label={`Remove ${item.name}`}
                        >
                            <X className="h-3 w-3" />
                        </button>
                    </span>
                ))}
            </div>

            <form onSubmit={add} className="mt-3 flex gap-2">
                <input
                    className={`${inputCls} min-w-0 flex-1`}
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                    maxLength={255}
                    placeholder="Add a name and press Enter"
                    aria-label={`Add a name to ${group.label}`}
                />
                <button
                    type="submit"
                    disabled={form.processing || !form.data.name.trim()}
                    className={`${primaryBtn} inline-flex shrink-0 items-center gap-1.5`}
                >
                    <Plus className="h-4 w-4" />
                    Add
                </button>
            </form>
            {form.errors.name && <p className="mt-1.5 text-xs text-red-600">{form.errors.name}</p>}
        </div>
    );
}

function Card({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
    return (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
                <h2 className="text-base font-semibold text-slate-900">{title}</h2>
                {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
            </div>
            {children}
        </section>
    );
}

export default function SettingsEdit({ settings, signatoryGroups }: Props) {
    const form = useForm({
        passing_grade: String(settings.passing_grade ?? 75),
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.put(route('admin.settings.update'), { preserveScroll: true });
    };

    const pick = (roles: string[]) => roles.map((r) => signatoryGroups.find((g) => g.role === r)).filter((g): g is SignatoryGroup => !!g);

    return (
        <AdminLayout>
            <Head title="School Settings" />
            <PageHeader title="School settings" subtitle="Manage the signatory names instructors can choose from, and the passing grade used for remarks." />
            <Flash />

            <div className="space-y-6">
                <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white px-5 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                        <div>
                            <h2 className="text-base font-semibold text-slate-900">Passing grade</h2>
                            <p className="mt-0.5 text-sm text-slate-500">Used when computing remarks. Between 50 and 100.</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                            <input
                                inputMode="numeric"
                                className={`${inputCls} w-20 text-center tabular-nums`}
                                value={form.data.passing_grade}
                                onChange={(e) => form.setData('passing_grade', digitsOnly(e.target.value))}
                                aria-label="Passing grade"
                            />
                            <button type="submit" disabled={form.processing || !form.isDirty} className={primaryBtn}>
                                Save
                            </button>
                        </div>
                    </div>
                    {form.errors.passing_grade && <p className="mt-2 text-xs text-red-600">{form.errors.passing_grade}</p>}
                </form>

                <div className="grid items-start gap-6 lg:grid-cols-2">
                    <Card title="CITE signatories" description="Instructors pick from these names when setting up BSIT and BLIS classes.">
                        <div className="divide-y divide-slate-100">
                            {pick(CITE_ROLES).map((group) => (
                                <SignatoryRow key={group.role} group={group} />
                            ))}
                        </div>
                    </Card>

                    <Card
                        title="University signatories"
                        description="Shared across all programs. Removing a name only stops it from being offered; classes already using it keep it."
                    >
                        <div className="divide-y divide-slate-100">
                            {pick(UNIVERSITY_ROLES).map((group) => (
                                <SignatoryRow key={group.role} group={group} />
                            ))}
                        </div>
                    </Card>
                </div>
            </div>
        </AdminLayout>
    );
}