import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';

// Returns null instead of throwing when a route is not registered,
// so a missing link simply hides.
function safeRoute(name: string): string | null {
    try {
        return route(name);
    } catch {
        return null;
    }
}

export function SettingsBack({ routeName = 'admin.dashboard', label = 'Back to dashboard' }: { routeName?: string; label?: string }) {
    const href = safeRoute(routeName);
    if (!href) return null;

    return (
        <Link href={href} className="mb-4 inline-flex items-center gap-2 text-base text-slate-500 transition hover:text-slate-800">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            {label}
        </Link>
    );
}

const TABS = [
    { key: 'profile', label: 'Profile', routeName: 'profile.edit' },
    { key: 'password', label: 'Password', routeName: 'password.edit' },
] as const;

export default function SettingsTabs({ current }: { current: (typeof TABS)[number]['key'] }) {
    return (
        <nav aria-label="Account settings" className="mb-6 flex gap-6 border-b border-slate-200">
            {TABS.map((tab) => {
                const href = safeRoute(tab.routeName);
                if (!href) return null;

                const active = tab.key === current;

                return (
                    <Link
                        key={tab.key}
                        href={href}
                        aria-current={active ? 'page' : undefined}
                        className={`-mb-px border-b-2 pb-2.5 text-sm transition ${
                            active
                                ? 'border-blue-600 font-medium text-slate-900'
                                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'
                        }`}
                    >
                        {tab.label}
                    </Link>
                );
            })}
        </nav>
    );
}