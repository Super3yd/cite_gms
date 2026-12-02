import { Head, Link, useForm } from "@inertiajs/react";
import { FormEventHandler, useState } from "react";
import { Mail, Lock, Eye, EyeOff } from "lucide-react";
import ucuLogo from "@/assets/ucu-logo.png";
import citeLogo from "@/assets/cite-logo.png";

declare const route: (name: string, params?: unknown, absolute?: boolean) => string;

type AdminRole = "super_admin" | "program_head" | "secretary";

const ROLE_LABELS: Record<AdminRole, string> = {
    super_admin: "Super Administrator",
    program_head: "Program Head",
    secretary: "College Secretary",
};

const ROLE_ORDER: AdminRole[] = ["super_admin", "program_head", "secretary"];

export default function Login({ status }: { status?: string }) {
    const [showPassword, setShowPassword] = useState(false);
    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        email: "",
        password: "",
        role: "secretary" as AdminRole,
        remember: false as boolean,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route("admin.login"), { onFinish: () => reset("password") });
    };

    const roleLabel = ROLE_LABELS[data.role];

    const switchRole = (role: AdminRole) => {
        clearErrors();
        setData("role", role);
    };

    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-8 sm:p-6">
            <Head title={`${roleLabel} Sign In`} />

            <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border-t-4 border-blue-600 p-6 sm:p-8 [color-scheme:light]">
                <div className="flex flex-col items-center mb-6 sm:mb-8">
                    <div className="flex items-center justify-center gap-3 mb-3">
                        <img src={ucuLogo} alt="UCU Logo" className="h-14 sm:h-16 w-auto max-w-[5.5rem] object-contain" />
                        <div className="h-12 sm:h-14 w-px bg-gray-200" />
                        <img src={citeLogo} alt="CITE Logo" className="h-10 sm:h-12 w-auto max-w-[5.5rem] object-contain" />
                    </div>
                    <p className="text-xs font-semibold tracking-widest text-blue-600 uppercase text-center">
                        {roleLabel} Access
                    </p>
                    <h1 className="text-lg sm:text-xl font-bold text-gray-900 mt-1 text-center">
                        Sign in to the CITE Admin Console
                    </h1>
                </div>

                {status && <div className="mb-4 text-sm font-medium text-teal-700">{status}</div>}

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
                                inputMode="email"
                                value={data.email}
                                onChange={(e) => setData("email", e.target.value)}
                                placeholder="name@ucu.edu.ph"
                                autoComplete="username"
                                autoFocus
                                className="w-full pl-10 pr-3 py-3 sm:py-2.5 border border-blue-200 rounded-lg text-base sm:text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                required
                            />
                        </div>
                        {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email}</p>}
                    </div>

                    <div>
                        <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                            Password
                        </label>
                        <div className="relative">
                            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input
                                id="password"
                                type={showPassword ? "text" : "password"}
                                value={data.password}
                                onChange={(e) => setData("password", e.target.value)}
                                placeholder="**********"
                                autoComplete="current-password"
                                className="w-full pl-10 pr-12 py-3 sm:py-2.5 border border-blue-200 rounded-lg text-base sm:text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                required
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

                    <div className="flex items-center justify-between gap-3 py-1 text-sm">
                        <label className="flex items-center gap-2 text-gray-600">
                            <input
                                type="checkbox"
                                checked={data.remember}
                                onChange={(e) => setData("remember", e.target.checked)}
                                className="h-4 w-4 rounded border-gray-300"
                            />
                            Remember me
                        </label>
                        <Link
                            href={route("admin.password.request")}
                            className="font-medium text-blue-600 hover:text-blue-700 hover:underline"
                        >
                            Forgot password?
                        </Link>
                    </div>

                    {errors.role && <p className="text-xs text-red-500">{errors.role}</p>}

                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 sm:py-2.5 rounded-lg transition disabled:opacity-50"
                    >
                        {processing ? "Signing in..." : "Sign In"}
                    </button>
                </form>

                <div className="mt-6 pt-5 border-t border-gray-100 text-center text-sm text-gray-500">
                    <p className="mb-2">Sign in as</p>
                    <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
                        {ROLE_ORDER.map((role, i) => (
                            <span key={role} className="flex items-center gap-2">
                                {i > 0 && <span className="text-gray-300">|</span>}
                                {data.role === role ? (
                                    <span className="font-semibold text-gray-900">{ROLE_LABELS[role]}</span>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => switchRole(role)}
                                        className="font-medium text-blue-600 hover:text-blue-700 hover:underline"
                                    >
                                        {ROLE_LABELS[role]}
                                    </button>
                                )}
                            </span>
                        ))}
                    </div>
                </div>

                <p className="text-center text-xs text-gray-400 mt-6">
                    © 2026 College of Information Technology Education
                    <br />
                    CITE Admin Console v1.0
                </p>
            </div>
        </div>
    );
}