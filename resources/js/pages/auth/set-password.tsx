import { Head, useForm } from "@inertiajs/react";
import { FormEventHandler, useState } from "react";
import { Lock, Eye, EyeOff } from "lucide-react";
import ucuLogo from "../../assets/ucu-logo.png";
import citeLogo from "../../assets/cite-logo.png";

export default function SetPassword() {
    const [showPassword, setShowPassword] = useState(false);
    const { data, setData, post, processing, errors, reset } = useForm({
        password: "",
        password_confirmation: "",
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route("password.force.update"), {
            onFinish: () => reset("password", "password_confirmation"),
        });
    };

    const mismatch =
        data.password_confirmation.length > 0 &&
        data.password !== data.password_confirmation;

    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
            <Head title="Set New Password" />

            <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border-t-4 border-blue-600 p-8 [color-scheme:light]">
                <div className="flex flex-col items-center mb-6">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-16 h-16 overflow-hidden flex items-center justify-center">
                            <img
                                src={ucuLogo}
                                alt="UCU Logo"
                                className="w-20 h-25 object-contain"
                            />
                        </div>
                        <div className="h-14 w-px bg-gray-200" />
                        <img
                            src={citeLogo}
                            alt="CITE Logo"
                            className="w-18 h-12 object-contain"
                        />
                    </div>
                    <h1 className="text-xl font-bold text-gray-900">
                        Set Your New Password
                    </h1>
                    <p className="text-sm text-gray-500 mt-1 text-center">
                        You must replace your temporary password before continuing
                    </p>
                </div>

                <form onSubmit={submit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            New Password
                        </label>
                        <div className="relative">
                            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input
                                type={showPassword ? "text" : "password"}
                                value={data.password}
                                onChange={(e) =>
                                    setData("password", e.target.value)
                                }
                                placeholder="**********"
                                autoComplete="new-password"
                                autoFocus
                                className="w-full pl-10 pr-10 py-2.5 border border-blue-200 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((prev) => !prev)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                                tabIndex={-1}
                            >
                                {showPassword ? (
                                    <Eye className="w-4 h-4" />
                                ) : (
                                    <EyeOff className="w-4 h-4" />
                                )}
                            </button>
                        </div>
                        {errors.password && (
                            <p className="text-xs text-red-500 mt-1">
                                {errors.password}
                            </p>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Confirm New Password
                        </label>
                        <div className="relative">
                            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input
                                type={showPassword ? "text" : "password"}
                                value={data.password_confirmation}
                                onChange={(e) =>
                                    setData("password_confirmation", e.target.value)
                                }
                                placeholder="**********"
                                autoComplete="new-password"
                                className="w-full pl-10 pr-3 py-2.5 border border-blue-200 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                required
                            />
                        </div>
                        {mismatch && (
                            <p className="text-xs text-red-500 mt-1">
                                Passwords do not match.
                            </p>
                        )}
                        {errors.password_confirmation && (
                            <p className="text-xs text-red-500 mt-1">
                                {errors.password_confirmation}
                            </p>
                        )}
                    </div>

                    <button
                        type="submit"
                        disabled={processing || mismatch || !data.password}
                        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-lg transition disabled:opacity-50"
                    >
                        {processing ? "Saving..." : "Save Password and Continue"}
                    </button>
                </form>

                <p className="text-center text-xs text-gray-400 mt-6">
                    © 2026 College of Information Technology Education
                    <br />
                    CITE Grade Management System v1.0
                </p>
            </div>
        </div>
    );
}