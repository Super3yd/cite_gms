import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Camera, Check, CheckCircle2, Circle, Loader2, Lock, Trash2 } from 'lucide-react';
import { ChangeEvent, FormEvent, ReactNode, useRef, useState } from 'react';

import PasswordInput from '@/components/password-input';
import DashboardLayout from '../layouts/dashboard-layout';

interface ProfileProps {
    profile: {
        name: string;
        faculty_id: string | null;
        email: string;
        recovery_email: string | null;
        avatar_path: string | null;
    };
}

const primaryBtn =
    'rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50';

const ghostBtn =
    'inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50';

const inputCls = (invalid: boolean) =>
    `w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-blue-300 focus:ring-2 focus:ring-blue-100 focus:outline-none ${
        invalid ? 'border-red-400' : 'border-slate-200 hover:border-slate-300'
    }`;

function Section({ title, description, badge, children }: { title: string; description: string; badge?: ReactNode; children: ReactNode }) {
    return (
        <section className="rounded-lg border border-slate-200 bg-white">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
                    <p className="mt-0.5 text-xs text-slate-500">{description}</p>
                </div>
                {badge}
            </div>
            {children}
        </section>
    );
}

function StatusBadge({ tone, children }: { tone: 'success' | 'neutral'; children: ReactNode }) {
    const styles = tone === 'success' ? 'bg-green-50 text-green-700 ring-green-200' : 'bg-slate-100 text-slate-500 ring-slate-200';

    return <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${styles}`}>{children}</span>;
}

function DetailItem({ label, value }: { label: string; value: string | null }) {
    return (
        <div className="min-w-0">
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className={`mt-0.5 truncate text-sm font-medium ${value ? 'text-slate-900' : 'text-slate-400'}`}>{value || 'Not set'}</dd>
        </div>
    );
}

function FieldLabel({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
    return (
        <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-medium text-slate-700">
            {children}
        </label>
    );
}

function Rule({ ok, children }: { ok: boolean; children: ReactNode }) {
    return (
        <li className={`flex items-center gap-2 text-xs transition-colors ${ok ? 'text-green-600' : 'text-slate-500'}`}>
            {ok ? <Check className="h-3.5 w-3.5" /> : <Circle className="h-3 w-3" />}
            {children}
        </li>
    );
}

export default function Profile({ profile }: ProfileProps) {
    const { flash, errors } = usePage<any>().props as { flash?: { success?: string }; errors?: Record<string, string> };
    const fileRef = useRef<HTMLInputElement>(null);
    const [uploading, setUploading] = useState(false);

    const emailForm = useForm({
        recovery_email: profile.recovery_email ?? '',
    });

    const passwordForm = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const { current_password, password, password_confirmation } = passwordForm.data;
    const ruleLength = password.length >= 8;
    const ruleMatch = password.length > 0 && password === password_confirmation;
    const ruleDifferent = password.length > 0 && password !== current_password;
    const passwordReady = !!current_password && ruleLength && ruleMatch && ruleDifferent;

    const submitEmail = (e: FormEvent) => {
        e.preventDefault();
        emailForm.put('/profile/recovery-email', { preserveScroll: true });
    };

    const submitPassword = (e: FormEvent) => {
        e.preventDefault();
        passwordForm.put('/profile/password', {
            preserveScroll: true,
            onSuccess: () => passwordForm.reset(),
            onError: () => passwordForm.reset('password', 'password_confirmation'),
        });
    };

    const handleAvatarChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        router.post(
            '/profile/avatar',
            { avatar: file },
            {
                forceFormData: true,
                preserveScroll: true,
                onStart: () => setUploading(true),
                onFinish: () => {
                    setUploading(false);
                    if (fileRef.current) fileRef.current.value = '';
                },
            },
        );
    };

    const removeAvatar = () => {
        router.delete('/profile/avatar', { preserveScroll: true });
    };

    const hasRecovery = !!profile.recovery_email;
    const emailUnchanged = emailForm.data.recovery_email === (profile.recovery_email ?? '');

    return (
        <DashboardLayout>
            <Head title="My Profile" />

            <div className="max-w-4xl">
                <div className="mb-6">
                    <h1 className="text-xl font-semibold text-slate-900">My Profile</h1>
                    
                </div>

                {flash?.success && (
                    <div role="status" className="mb-6 flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-700">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        {flash.success}
                    </div>
                )}

                {/* Identity: photo + who you are. Name, faculty ID and login email are shown once, here. */}
                <section className="mb-6 overflow-hidden rounded-lg border border-slate-200 bg-white">
                    <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
                        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-blue-100 bg-blue-50 text-2xl font-semibold text-blue-700">
                            {profile.avatar_path ? (
                                <img src={`/storage/${profile.avatar_path}`} alt={profile.name} className="h-full w-full object-cover" />
                            ) : (
                                (profile.name?.charAt(0) ?? 'U')
                            )}
                        </div>

                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="truncate text-base font-semibold text-slate-900">{profile.name}</h2>
                                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200 ring-inset">
                                    Faculty
                                </span>
                            </div>

                            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={handleAvatarChange} className="hidden" />

                            <div className="mt-3 flex flex-wrap items-center gap-2">
                                <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className={ghostBtn}>
                                    {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                                    {uploading ? 'Uploading...' : profile.avatar_path ? 'Change photo' : 'Upload photo'}
                                </button>
                                {profile.avatar_path && (
                                    <button
                                        type="button"
                                        onClick={removeAvatar}
                                        disabled={uploading}
                                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                        Remove
                                    </button>
                                )}
                            </div>

                            <p className="mt-2 text-xs text-slate-500">JPG, PNG or WEBP. Max 2 MB.</p>
                            {errors?.avatar && <p className="mt-1 text-xs text-red-600">{errors.avatar}</p>}
                        </div>
                    </div>

                    <dl className="grid gap-x-6 gap-y-4 border-t border-slate-100 px-5 py-4 sm:grid-cols-2">
                        <DetailItem label="Faculty ID" value={profile.faculty_id} />
                        <DetailItem label="Login email" value={profile.email} />
                    </dl>

                    <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3 text-xs text-slate-500">
                        <Lock className="h-3.5 w-3.5 shrink-0" />
                        Your name, faculty ID and login email are managed by the administrator. Contact them to change any of these.
                    </div>
                </section>

                <div className="grid items-start gap-6 lg:grid-cols-2">
                    <Section
                        title="Recovery email"
                        description="Used if you can't log in."
                        badge={<StatusBadge tone={hasRecovery ? 'success' : 'neutral'}>{hasRecovery ? 'Added' : 'Not set'}</StatusBadge>}
                    >
                        <form onSubmit={submitEmail}>
                            <div className="p-5">
                                <FieldLabel htmlFor="recovery_email">Email address</FieldLabel>
                                <input
                                    id="recovery_email"
                                    type="email"
                                    autoComplete="email"
                                    value={emailForm.data.recovery_email}
                                    onChange={(e) => emailForm.setData('recovery_email', e.target.value)}
                                    placeholder="name@example.com"
                                    className={inputCls(!!emailForm.errors.recovery_email)}
                                />
                                {emailForm.errors.recovery_email ? (
                                    <p className="mt-1.5 text-xs text-red-600">{emailForm.errors.recovery_email}</p>
                                ) : (
                                    <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                                        Use a personal email you can always access. It must be different from your login email.
                                    </p>
                                )}
                            </div>
                            <div className="flex justify-end border-t border-slate-100 px-5 py-3">
                                <button
                                    type="submit"
                                    disabled={emailForm.processing || !emailForm.data.recovery_email || emailUnchanged}
                                    className={primaryBtn}
                                >
                                    {emailForm.processing ? 'Saving...' : 'Save changes'}
                                </button>
                            </div>
                        </form>
                    </Section>

                    <Section title="Change password" description="Choose a new password to keep your account secure.">
                        <form onSubmit={submitPassword}>
                            <div className="space-y-4 p-5">
                                <div>
                                    <FieldLabel>Current password</FieldLabel>
                                    <PasswordInput
                                        value={passwordForm.data.current_password}
                                        onChange={(e) => passwordForm.setData('current_password', e.target.value)}
                                        autoComplete="current-password"
                                        error={!!passwordForm.errors.current_password}
                                    />
                                    {passwordForm.errors.current_password && (
                                        <p className="mt-1.5 text-xs text-red-600">{passwordForm.errors.current_password}</p>
                                    )}
                                </div>

                                <div>
                                    <FieldLabel>New password</FieldLabel>
                                    <PasswordInput
                                        value={passwordForm.data.password}
                                        onChange={(e) => passwordForm.setData('password', e.target.value)}
                                        autoComplete="new-password"
                                        error={!!passwordForm.errors.password}
                                    />
                                    {passwordForm.errors.password && <p className="mt-1.5 text-xs text-red-600">{passwordForm.errors.password}</p>}
                                </div>

                                <div>
                                    <FieldLabel>Confirm new password</FieldLabel>
                                    <PasswordInput
                                        value={passwordForm.data.password_confirmation}
                                        onChange={(e) => passwordForm.setData('password_confirmation', e.target.value)}
                                        autoComplete="new-password"
                                        error={!!passwordForm.errors.password_confirmation}
                                    />
                                </div>

                                <ul className="space-y-1.5 rounded-lg bg-slate-50 px-3 py-2.5">
                                    <Rule ok={ruleLength}>At least 8 characters</Rule>
                                    <Rule ok={ruleMatch}>Both new passwords match</Rule>
                                    <Rule ok={ruleDifferent}>Different from current password</Rule>
                                </ul>
                            </div>
                            <div className="flex justify-end border-t border-slate-100 px-5 py-3">
                                <button type="submit" disabled={passwordForm.processing || !passwordReady} className={primaryBtn}>
                                    {passwordForm.processing ? 'Updating...' : 'Update password'}
                                </button>
                            </div>
                        </form>
                    </Section>
                </div>
            </div>
        </DashboardLayout>
    );
}