import { Head, Link, useForm } from "@inertiajs/react";
import { FormEventHandler, useState } from "react";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import AuthCard from "@/components/auth-card";

declare const route: (name: string, params?: unknown, absolute?: boolean) => string;

export default function ResetPassword({ token, email }: { token: string; email: string }) {
    const [showPassword, setShowPassword] = useState(false);
    const { data, setData, post, processing, errors, reset } = useForm({
        token,
        email,
        password: "",
        password_confirmation: "",
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route("admin.password.store"), {
            onFinish: () => reset("password", "password_confirmation"),
        });
    };

    const inputClass =
        "w-full pl-10 pr-12 py-3 sm:py-2.5 border border-blue-200 rounded-lg text-base sm:text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500";

    return (
        <AuthCard title="Choose a new password" subtitle="Use at least 8 characters.">
            <Head title="Reset Password" />

            {errors.email && (
                <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {errors.email}{" "}
                    <Link href={route("admin.password.request")} className="font-medium underline">
                        Request a new link
                    </Link>
                </div>
            )}

            <form onSubmit={submit} className="space-y-4">
                <div>
                    <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                        Email Address
                    </label>
                    <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            id="email"
                            type="email"
                            value={data.email}
                            readOnly
                            autoComplete="username"
                            className="w-full pl-10 pr-3 py-3 sm:py-2.5 border border-gray-200 bg-gray-50 rounded-lg text-base sm:text-sm text-gray-600"
                        />
                    </div>
                </div>

                <div>
                    <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                        New Password
                    </label>
                    <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            id="password"
                            type={showPassword ? "text" : "password"}
                            value={data.password}
                            onChange={(e) => setData("password", e.target.value)}
                            autoComplete="new-password"
                            autoFocus
                            required
                            className={inputClass}
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            className="absolute right-1 top-1/2 -translate-y-1/2 grid h-10 w-10 place-items-center rounded-lg text-gray-400 hover:text-gray-600"
                        >
                            {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </button>
                    </div>
                    {errors.password && <p className="text-xs text-red-500 mt-1">{errors.password}</p>}
                </div>

                <div>
                    <label htmlFor="password_confirmation" className="block text-sm font-medium text-gray-700 mb-1">
                        Confirm New Password
                    </label>
                    <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            id="password_confirmation"
                            type={showPassword ? "text" : "password"}
                            value={data.password_confirmation}
                            onChange={(e) => setData("password_confirmation", e.target.value)}
                            autoComplete="new-password"
                            required
                            className={inputClass}
                        />
                    </div>
                    {errors.password_confirmation && <p className="text-xs text-red-500 mt-1">{errors.password_confirmation}</p>}
                </div>

                <button
                    type="submit"
                    disabled={processing}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 sm:py-2.5 rounded-lg transition disabled:opacity-50"
                >
                    {processing ? "Saving..." : "Reset password"}
                </button>
            </form>
        </AuthCard>
    );
}