import { Head, router, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';

import citeLogo from '@/assets/cite-logo.png';
import ucuLogo from '@/assets/ucu-logo.png';
import PasswordInput from '@/components/password-input';

interface SetPasswordProps {
    name: string;
    email: string;
}

export default function SetPassword({ name, email }: SetPasswordProps) {
    const { data, setData, put, processing, errors } = useForm({
        password: '',
        password_confirmation: '',
        recovery_email: '',
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        put(route('account.setup.update'), {
            onError: () => setData((prev) => ({ ...prev, password: '', password_confirmation: '' })),
        });
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
            <Head title="Set up your account" />

            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                <div className="mb-5 flex items-center justify-center gap-3">
                    <img src={ucuLogo} alt="UCU" className="h-12 w-12 object-contain" />
                    <div className="h-9 w-px bg-slate-200" />
                    <img src={citeLogo} alt="CITE" className="h-12 w-12 object-contain" />
                </div>

                <h1 className="text-center text-xl font-semibold text-slate-900">Set up your account</h1>
                <p className="mt-1 mb-6 text-center text-sm text-slate-500">
                    Welcome{name ? `, ${name}` : ''}. Before you continue, choose a new password and add a recovery email.
                </p>

                <form onSubmit={submit} className="space-y-4">
                    <div>
                        <label className="mb-1 block text-sm font-medium text-slate-700">Login email</label>
                        <input
                            type="text"
                            value={email}
                            disabled
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
                        />
                    </div>

                    <div>
                        <label className="mb-1 block text-sm font-medium text-slate-700">New password</label>
                        <PasswordInput
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            autoComplete="new-password"
                            error={!!errors.password}
                        />
                        {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password}</p>}
                    </div>

                    <div>
                        <label className="mb-1 block text-sm font-medium text-slate-700">Confirm new password</label>
                        <PasswordInput
                            value={data.password_confirmation}
                            onChange={(e) => setData('password_confirmation', e.target.value)}
                            autoComplete="new-password"
                            error={!!errors.password_confirmation}
                        />
                    </div>

                    <div>
                        <label className="mb-1 block text-sm font-medium text-slate-700">Recovery email</label>
                        <input
                            type="email"
                            value={data.recovery_email}
                            onChange={(e) => setData('recovery_email', e.target.value)}
                            placeholder="A personal email you can always access"
                            className={`w-full rounded-lg border px-3 py-2 text-sm text-slate-800 focus:border-blue-300 focus:ring-2 focus:ring-blue-100 focus:outline-none ${
                                errors.recovery_email ? 'border-red-400' : 'border-slate-200'
                            }`}
                        />
                        {errors.recovery_email ? (
                            <p className="mt-1 text-xs text-red-600">{errors.recovery_email}</p>
                        ) : (
                            <p className="mt-1 text-xs text-slate-500">Used to recover your account if you can't log in.</p>
                        )}
                    </div>

                    <button
                        type="submit"
                        disabled={processing || !data.password || !data.password_confirmation || !data.recovery_email}
                        className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                        {processing ? 'Saving...' : 'Save and continue'}
                    </button>
                </form>

                <button
                    type="button"
                    onClick={() => router.post(route('logout'))}
                    className="mt-4 w-full text-center text-xs font-medium text-slate-500 hover:text-slate-700"
                >
                    Log out
                </button>
            </div>
        </div>
    );
}