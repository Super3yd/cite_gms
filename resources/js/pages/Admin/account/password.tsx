import AdminLayout from '@/layouts/admin-layout';
import { Head, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';
import { Flash, PageHeader, inputCls } from '@/components/admin/ui';

declare const route: (name: string, params?: unknown, absolute?: boolean) => string;

export default function AccountPassword({ status }: { status?: string }) {
    const { data, setData, put, processing, errors, reset } = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        put(route('admin.password.update'), { onFinish: () => reset() });
    };

    return (
        <AdminLayout>
            <Head title="Change password" />
            <PageHeader title="Change password" />
            <Flash />

            <div className="max-w-md rounded-xl border border-slate-200 bg-white p-6">
                {status && <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">{status}</p>}

                <form onSubmit={submit} className="space-y-4">
                    <div>
                        <label className="mb-1 block text-sm font-medium text-slate-700">Current password</label>
                        <input
                            type="password"
                            className={`${inputCls} w-full`}
                            value={data.current_password}
                            onChange={(e) => setData('current_password', e.target.value)}
                            autoComplete="current-password"
                            required
                        />
                        {errors.current_password && <p className="mt-1 text-xs text-red-600">{errors.current_password}</p>}
                    </div>

                    <div>
                        <label className="mb-1 block text-sm font-medium text-slate-700">New password</label>
                        <input
                            type="password"
                            className={`${inputCls} w-full`}
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            autoComplete="new-password"
                            required
                        />
                        {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password}</p>}
                    </div>

                    <div>
                        <label className="mb-1 block text-sm font-medium text-slate-700">Confirm new password</label>
                        <input
                            type="password"
                            className={`${inputCls} w-full`}
                            value={data.password_confirmation}
                            onChange={(e) => setData('password_confirmation', e.target.value)}
                            autoComplete="new-password"
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                    >
                        {processing ? 'Saving...' : 'Update password'}
                    </button>
                </form>
            </div>
        </AdminLayout>
    );
}