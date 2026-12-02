import { ReactNode } from "react";
import ucuLogo from "../assets/ucu-logo.png";
import citeLogo from "../assets/cite-logo.png";

interface Props {
    title: string;
    subtitle?: string;
    children: ReactNode;
}

export default function AuthCard({ title, subtitle, children }: Props) {
    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-8 sm:p-6">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border-t-4 border-blue-600 p-6 sm:p-8 [color-scheme:light]">
                <div className="flex flex-col items-center mb-6 sm:mb-8">
                    <div className="flex items-center justify-center gap-3 mb-4">
                        <img src={ucuLogo} alt="UCU Logo" className="h-14 sm:h-16 w-auto max-w-[5.5rem] object-contain" />
                        <div className="h-12 sm:h-14 w-px bg-gray-200" />
                        <img src={citeLogo} alt="CITE Logo" className="h-10 sm:h-12 w-auto max-w-[5.5rem] object-contain" />
                    </div>
                    <h1 className="text-lg sm:text-xl font-bold text-gray-900 text-center">{title}</h1>
                    {subtitle && <p className="mt-2 text-sm text-gray-500 text-center">{subtitle}</p>}
                </div>

                {children}

                <p className="text-center text-xs text-gray-400 mt-6">
                    © 2026 College of Information Technology Education
                    <br />
                    CITE Admin Console v1.0
                </p>
            </div>
        </div>
    );
}