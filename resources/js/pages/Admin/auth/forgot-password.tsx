import { Head, Link, useForm } from "@inertiajs/react";
import { FormEventHandler } from "react";
import { Mail } from "lucide-react";
import AuthCard from "@/components/auth-card";

declare const route: (name: string, params?: unknown, absolute?: boolean) => string;

export default function ForgotPassword({ status }: { status?: string }) {
    const { data, setData, post, processing, errors } = useForm({ email: "" });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route("admin.password.email"));
    };

    return (
        <AuthCard
            title="Forgot your password?"
            subtitle="Enter your admin email and we'll send you a link to choose a new one."
        >
            <Head title="Forgot Password" />

            {status && (
                <div role="status" className="mb-4 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm text-teal-800">
                    {status}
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
                            inputMode="email"
                            value={data.email}
                            onChange={(e) => setData("email", e.target.value)}
                            placeholder="admin@ucu.edu.ph"
                            autoComplete="username"
                            autoFocus
                            required
                            className="w-full pl-10 pr-3 py-3 sm:py-2.5 border border-blue-200 rounded-lg text-base sm:text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                    {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email}</p>}
                </div>

                <button
                    type="submit"
                    disabled={processing}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 sm:py-2.5 rounded-lg transition disabled:opacity-50"
                >
                    {processing ? "Sending..." : "Send reset link"}
                </button>
            </form>

            <div className="mt-6 pt-5 border-t border-gray-100 text-center text-sm text-gray-500">
                <Link href={route("admin.login")} className="font-medium text-blue-600 hover:text-blue-700 hover:underline">
                    Back to sign in
                </Link>
            </div>
        </AuthCard>
    );
}