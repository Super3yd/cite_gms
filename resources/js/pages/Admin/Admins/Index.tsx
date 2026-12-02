import { EmptyRow, Flash, PageHeader, inputCls, primaryBtn } from '@/components/admin/ui';
import AdminLayout from '@/layouts/admin-layout';
import { Head, router, useForm } from '@inertiajs/react';
import { Pencil, Plus, Power, Search, Trash2 } from 'lucide-react';
import { KeyboardEvent as ReactKeyboardEvent, ReactNode, useCallback, useMemo, useState } from 'react';

declare const route: (name: string, params?: unknown, absolute?: boolean) => string;

type Role = 'super_admin' | 'program_head' | 'secretary';

interface AdminRow {
    id: number;
    name: string;
    email: string;
    role: Role;
    program_id: number | null;
    program: string | null;
    is_active: boolean;
    created_by: string | null;
    created_at: string | null;
}

interface ProgramOption {
    id: number;
    code: string;
}

interface Props {
    admins: AdminRow[];
    programs: ProgramOption[];
    currentId: number;
}

type PanelState = { kind: 'create' } | { kind: 'edit'; admin: AdminRow } | null;

const ROLE_LABELS: Record<Role, string> = {
    super_admin: 'Super Administrator',
    program_head: 'Program Head',
    secretary: 'College Secretary',
};

const ASSIGNABLE: Role[] = ['program_head', 'secretary'];

const th = 'whitespace-nowrap px-3 py-2.5 text-left text-xs font-medium text-slate-500';
const td = 'px-3 py-2.5 text-sm text-slate-700';
const actionBtn = 'rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-800';
const cellInput =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-[#2f7fe8] focus:ring-2 focus:ring-[#2f7fe8]/20';
const subLabel = 'mb-1 block text-xs text-slate-500';
const editRow = 'bg-slate-50 align-top';
const editFirstCell = 'shadow-[inset_3px_0_0_#2f7fe8]';
const smallPrimary =
    'inline-flex items-center rounded-lg bg-[#2f7fe8] px-3.5 py-2 text-sm font-medium text-white transition hover:bg-[#1f6fd8] disabled:cursor-not-allowed disabled:opacity-60';
const smallGhost =
    'inline-flex items-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50';

function AdminCreateRow({ programs, onClose }: { programs: ProgramOption[]; onClose: () => void }) {
    const form = useForm({
        name: '',
        email: '',
        role: 'secretary' as Role,
        program_id: '',
    });

    const submit = () => form.post(route('admin.admins.store'), { preserveScroll: true, onSuccess: onClose });

    const onKeyDown = (e: ReactKeyboardEvent<HTMLTableRowElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            submit();
        }
        if (e.key === 'Escape') onClose();
    };

    const changeRole = (role: Role) =>
        form.setData((d) => ({ ...d, role, program_id: role === 'program_head' ? d.program_id : '' }));

    const errors = Object.values(form.errors).filter(Boolean);

    return (
        <>
            <tr onKeyDown={onKeyDown} className={editRow}>
                <td className={`${td} ${editFirstCell} pt-8 text-slate-400`}>+</td>
                <td className={td}>
                    <label>
                        <span className={subLabel}>Full name</span>
                        <input
                            className={`${cellInput} min-w-48`}
                            value={form.data.name}
                            onChange={(e) => form.setData('name', e.target.value)}
                            autoFocus
                        />
                    </label>
                </td>
                <td className={td}>
                    <label>
                        <span className={subLabel}>Email address</span>
                        <input
                            type="email"
                            className={`${cellInput} min-w-56`}
                            value={form.data.email}
                            onChange={(e) => form.setData('email', e.target.value)}
                        />
                    </label>
                </td>
                <td className={td}>
                    <label>
                        <span className={subLabel}>Role</span>
                        <select className={`${cellInput} min-w-44`} value={form.data.role} onChange={(e) => changeRole(e.target.value as Role)}>
                            {ASSIGNABLE.map((r) => (
                                <option key={r} value={r}>
                                    {ROLE_LABELS[r]}
                                </option>
                            ))}
                        </select>
                    </label>
                </td>
                <td className={td}>
                    {form.data.role === 'program_head' ? (
                        <label>
                            <span className={subLabel}>Program</span>
                            <select className={cellInput} value={form.data.program_id} onChange={(e) => form.setData('program_id', e.target.value)}>
                                <option value="">Select</option>
                                {programs.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.code}
                                    </option>
                                ))}
                            </select>
                        </label>
                    ) : (
                        <span className="block pt-8 text-slate-400">—</span>
                    )}
                </td>
                <td className={`${td} pt-8`}>—</td>
                <td className={`${td} pt-8`}>—</td>
                <td className={`${td} pt-6 text-right`}>
                    <div className="inline-flex gap-1.5">
                        <button type="button" onClick={onClose} className={smallGhost}>
                            Cancel
                        </button>
                        <button type="button" onClick={submit} disabled={form.processing} className={smallPrimary}>
                            Add
                        </button>
                    </div>
                </td>
            </tr>
            <tr className="bg-slate-50">
                <td />
                <td colSpan={7} className="px-3 pb-3 text-xs">
                    {errors.map((msg, i) => (
                        <p key={i} className="text-red-600">
                            {msg}
                        </p>
                    ))}
                    {errors.length === 0 && (
                        <p className="text-slate-500">A temporary password is generated automatically and emailed to the new admin with their login details.</p>
                    )}
                </td>
            </tr>
        </>
    );
}

function AdminEditRow({ admin, no, programs, onClose }: { admin: AdminRow; no: ReactNode; programs: ProgramOption[]; onClose: () => void }) {
    const form = useForm({
        role: admin.role,
        program_id: admin.program_id ? String(admin.program_id) : '',
    });

    const submit = () => {
        form.transform((d) => ({ role: d.role, program_id: d.role === 'program_head' ? d.program_id : null }));
        form.patch(route('admin.admins.role', admin.id), { preserveScroll: true, onSuccess: onClose });
    };

    const onKeyDown = (e: ReactKeyboardEvent<HTMLTableRowElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            submit();
        }
        if (e.key === 'Escape') onClose();
    };

    const changeRole = (role: Role) =>
        form.setData((d) => ({ ...d, role, program_id: role === 'program_head' ? d.program_id : '' }));

    const errors = Object.values(form.errors).filter(Boolean);

    return (
        <>
            <tr onKeyDown={onKeyDown} className="bg-slate-50 align-middle">
                <td className={`${td} ${editFirstCell} text-slate-400`}>{no}</td>
                <td className={`${td} font-medium text-slate-900`}>{admin.name}</td>
                <td className={td}>{admin.email}</td>
                <td className={td}>
                    <select className={`${cellInput} min-w-44`} value={form.data.role} onChange={(e) => changeRole(e.target.value as Role)} autoFocus>
                        {ASSIGNABLE.map((r) => (
                            <option key={r} value={r}>
                                {ROLE_LABELS[r]}
                            </option>
                        ))}
                    </select>
                </td>
                <td className={td}>
                    {form.data.role === 'program_head' ? (
                        <select className={cellInput} value={form.data.program_id} onChange={(e) => form.setData('program_id', e.target.value)}>
                            <option value="">Select</option>
                            {programs.map((p) => (
                                <option key={p.id} value={p.id}>
                                    {p.code}
                                </option>
                            ))}
                        </select>
                    ) : (
                        <span className="text-slate-400">—</span>
                    )}
                </td>
                <td className={td}>{admin.created_by ?? '—'}</td>
                <td className={td}>
                    <span className={admin.is_active ? 'text-slate-700' : 'text-slate-400'}>{admin.is_active ? 'Active' : 'Inactive'}</span>
                </td>
                <td className={`${td} text-right`}>
                    <div className="inline-flex gap-1.5">
                        <button type="button" onClick={onClose} className={smallGhost}>
                            Cancel
                        </button>
                        <button type="button" onClick={submit} disabled={form.processing} className={smallPrimary}>
                            Save
                        </button>
                    </div>
                </td>
            </tr>
            {errors.length > 0 && (
                <tr className="bg-slate-50">
                    <td />
                    <td colSpan={7} className="px-3 pb-3 text-xs">
                        {errors.map((msg, i) => (
                            <p key={i} className="text-red-600">
                                {msg}
                            </p>
                        ))}
                    </td>
                </tr>
            )}
        </>
    );
}

export default function AdminsIndex({ admins, programs, currentId }: Props) {
    const [panel, setPanel] = useState<PanelState>(null);
    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');

    const close = useCallback(() => setPanel(null), []);
    const hasFilters = Boolean(search || roleFilter || statusFilter);

    const clearFilters = () => {
        setSearch('');
        setRoleFilter('');
        setStatusFilter('');
    };

    const visible = useMemo(() => {
        const q = search.trim().toLowerCase();

        return admins.filter((a) => {
            if (q && !a.name.toLowerCase().includes(q) && !a.email.toLowerCase().includes(q)) return false;
            if (roleFilter && a.role !== roleFilter) return false;
            if (statusFilter === 'active' && !a.is_active) return false;
            if (statusFilter === 'inactive' && a.is_active) return false;

            return true;
        });
    }, [admins, search, roleFilter, statusFilter]);

    const toggle = (a: AdminRow) => router.patch(route('admin.admins.toggle', a.id), {}, { preserveScroll: true });

    const remove = (a: AdminRow) => {
        if (confirm(`Delete ${a.name}? This cannot be undone. To keep the account but block sign in, deactivate it instead.`)) {
            router.delete(route('admin.admins.destroy', a.id), { preserveScroll: true });
        }
    };

    return (
        <AdminLayout>
            <Head title="Manage Admins" />

            <div>
                <PageHeader
                    title="Manage Admins"
                    action={
                        <button className={primaryBtn} onClick={() => setPanel({ kind: 'create' })}>
                            <Plus className="h-4 w-4" /> Add admin
                        </button>
                    }
                />
                <Flash />

                <div className="mb-4 flex flex-wrap items-center gap-3">
                    <div className="relative min-w-64 flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            className={`${inputCls} pl-9`}
                            placeholder="Search by name or email"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <div className="w-48 shrink-0">
                        <select className={inputCls} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                            <option value="">All roles</option>
                            {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
                                <option key={r} value={r}>
                                    {ROLE_LABELS[r]}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="w-40 shrink-0">
                        <select className={inputCls} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                            <option value="">Any status</option>
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                        </select>
                    </div>
                    {hasFilters && (
                        <button onClick={clearFilters} className="shrink-0 text-sm font-medium text-blue-600 hover:text-blue-700">
                            Clear filters
                        </button>
                    )}
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse">
                            <thead className="border-b border-slate-200 bg-slate-50">
                                <tr>
                                    <th className={`${th} w-12`}>No.</th>
                                    <th className={th}>Name</th>
                                    <th className={th}>Email</th>
                                    <th className={th}>Role</th>
                                    <th className={th}>Program</th>
                                    <th className={th}>Added by</th>
                                    <th className={th}>Status</th>
                                    <th className={`${th} text-right`}>Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {panel?.kind === 'create' && <AdminCreateRow programs={programs} onClose={close} />}
                                {visible.length === 0 && panel?.kind !== 'create' && (
                                    <EmptyRow cols={8}>{admins.length === 0 ? 'No admin accounts yet.' : 'No admins match your filters.'}</EmptyRow>
                                )}
                                {visible.map((a, i) => {
                                    const no = i + 1;

                                    if (panel?.kind === 'edit' && panel.admin.id === a.id) {
                                        return <AdminEditRow key={a.id} admin={a} no={no} programs={programs} onClose={close} />;
                                    }

                                    const locked = a.role === 'super_admin' || a.id === currentId;

                                    return (
                                        <tr key={a.id} className="hover:bg-slate-50/60">
                                            <td className={`${td} text-slate-400`}>{no}</td>
                                            <td className={`${td} font-medium text-slate-900`}>
                                                {a.name}
                                                {a.id === currentId && <span className="ml-2 text-xs font-normal text-slate-400">(you)</span>}
                                            </td>
                                            <td className={td}>{a.email}</td>
                                            <td className={td}>{ROLE_LABELS[a.role] ?? a.role}</td>
                                            <td className={td}>{a.program ?? '—'}</td>
                                            <td className={td}>{a.created_by ?? '—'}</td>
                                            <td className={td}>
                                                <span className={a.is_active ? 'text-slate-700' : 'text-slate-400'}>{a.is_active ? 'Active' : 'Inactive'}</span>
                                            </td>
                                            <td className={`${td} text-right`}>
                                                {locked ? (
                                                    <span className="text-xs text-slate-300">—</span>
                                                ) : (
                                                    <div className="inline-flex gap-0.5">
                                                        <button
                                                            title="Change role"
                                                            aria-label="Change role"
                                                            onClick={() => setPanel({ kind: 'edit', admin: a })}
                                                            className={actionBtn}
                                                        >
                                                            <Pencil className="h-4 w-4" />
                                                        </button>
                                                        <button
                                                            title={a.is_active ? 'Deactivate' : 'Activate'}
                                                            aria-label={a.is_active ? 'Deactivate' : 'Activate'}
                                                            onClick={() => toggle(a)}
                                                            className={actionBtn}
                                                        >
                                                            <Power className="h-4 w-4" />
                                                        </button>
                                                        <button
                                                            title="Delete"
                                                            aria-label="Delete"
                                                            onClick={() => remove(a)}
                                                            className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    <div className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
                        Showing {visible.length} of {admins.length} {admins.length === 1 ? 'admin' : 'admins'}
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}