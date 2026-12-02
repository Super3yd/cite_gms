import citeLogo from '@/assets/cite-logo.png';
import ucu60Logo from '@/assets/ucu-60.png';
import ucuLogo from '@/assets/ucu-logo.png';
import { Link, router, usePage } from '@inertiajs/react';
import {
    CalendarDays,
    Check,
    ChevronDown,
    ClipboardList,
    DoorOpen,
    LayoutDashboard,
    Library,
    LogOut,
    Menu,
    PlusSquare,
    ShieldCheck,
    UserCircle,
    UserPen,
    X,
} from 'lucide-react';
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';

type SemesterCode = '1st' | '2nd' | 'mid_year';

const SEMESTER_LABEL: Record<SemesterCode, string> = {
    '1st': '1st Semester',
    '2nd': '2nd Semester',
    mid_year: 'Mid-Year',
};

const SEMESTER_ORDER: SemesterCode[] = ['1st', '2nd', 'mid_year'];

const COLLAPSE_KEY = 'sidebar-collapsed';

function SidebarToggleIcon({ collapsed, className }: { collapsed: boolean; className?: string }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
        >
            <rect x="3" y="3" width="18" height="18" rx="4" />
            <line x1="9.5" y1="3" x2="9.5" y2="21" />
            {collapsed ? <path d="M5.3 9.5 7.2 12l-1.9 2.5" /> : <path d="M7.2 9.5 5.3 12l1.9 2.5" />}
        </svg>
    );
}

export interface ActiveTerm {
    id: number;
    semester: SemesterCode;
    school_year: string;
    is_active?: boolean;
}

const termRank = (t: ActiveTerm) => parseInt(t.school_year.split('-')[0], 10) * 10 + SEMESTER_ORDER.indexOf(t.semester);

type TermRelation = 'current' | 'past' | 'upcoming';

const toPathname = (href: string): string => {
    try {
        return new URL(href, window.location.origin).pathname.replace(/\/$/, '') || '/';
    } catch {
        return href;
    }
};

const GRADING_PATH = /\/classes\/[^/]+\/(grades|grading)(\/|$)|\/grade-encoding(\/|$)|\/encode(\/|$)/;
const ATTENDANCE_PATH = /\/attendance-monitoring(\/|$)/;

export default function DashboardLayout({ children }: { children: ReactNode }) {
    const {
        auth,
        activeTerm,
        viewingTerm: viewingTermProp,
        terms = [],
        isAlsoAdmin = false,
    } = usePage<any>().props as {
        auth?: any;
        activeTerm: ActiveTerm | null;
        viewingTerm?: ActiveTerm | null;
        terms?: ActiveTerm[];
        isAlsoAdmin?: boolean;
    };
    const { url } = usePage();
    const user = auth?.user;
    const viewingTerm = viewingTermProp ?? activeTerm;

    const [menuOpen, setMenuOpen] = useState(false);
    const [termOpen, setTermOpen] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [switching, setSwitching] = useState(false);
    const [termError, setTermError] = useState<string | null>(null);
    const [collapsed, setCollapsed] = useState<boolean>(() => {
        try {
            return window.localStorage.getItem(COLLAPSE_KEY) === '1';
        } catch {
            return false;
        }
    });
    const menuRef = useRef<HTMLDivElement>(null);
    const termRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handleClickOutside(e: MouseEvent) {
            const target = e.target as Node;
            if (menuRef.current && !menuRef.current.contains(target)) setMenuOpen(false);
            if (termRef.current && !termRef.current.contains(target)) setTermOpen(false);
        }
        function handleEscape(e: KeyboardEvent) {
            if (e.key === 'Escape') {
                setMenuOpen(false);
                setTermOpen(false);
                setDrawerOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleEscape);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleEscape);
        };
    }, []);

    useEffect(() => {
        try {
            window.localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0');
        } catch {
            return;
        }
    }, [collapsed]);

    const currentPath = toPathname(url);

    useEffect(() => {
        setDrawerOpen(false);
    }, [currentPath]);

    useEffect(() => {
        if (!drawerOpen) return;

        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const mq = window.matchMedia('(min-width: 1024px)');
        const closeOnDesktop = (e: MediaQueryListEvent) => e.matches && setDrawerOpen(false);
        mq.addEventListener('change', closeOnDesktop);

        return () => {
            document.body.style.overflow = previous;
            mq.removeEventListener('change', closeOnDesktop);
        };
    }, [drawerOpen]);

    const navItems = useMemo(() => {
        const base = [
            { label: 'Dashboard', icon: LayoutDashboard, href: route('dashboard') },
            { label: 'Course Management', icon: Library, href: route('instructor.classes.index') },
            { label: 'Student Management', icon: UserPen, href: route('instructor.students.index') },
            { label: 'Grade Encoding', icon: PlusSquare, href: route('instructor.grade-encoding.index') },
            { label: 'Final Grading Sheets', icon: ClipboardList, href: route('instructor.class-records.index') },
            { label: 'Attendance Monitoring', icon: CalendarDays, href: route('instructor.attendance-monitoring.index') },
            { label: 'Check Rooms', icon: DoorOpen, href: route('instructor.rooms.index') },
        ];

        const inGrading = GRADING_PATH.test(currentPath);
        const inAttendance = ATTENDANCE_PATH.test(currentPath);

        return base.map((item) => {
            const path = toPathname(item.href);
            const prefix = currentPath === path || currentPath.startsWith(`${path}/`);

            let active = prefix;
            if (item.label === 'Course Management') active = prefix && !inGrading && !inAttendance;
            if (item.label === 'Grade Encoding') active = prefix || inGrading;
            if (item.label === 'Attendance Monitoring') active = prefix || inAttendance;

            return { ...item, active };
        });
    }, [currentPath]);

    const schoolYears = Array.from(new Set(terms.map((t) => t.school_year)))
        .sort()
        .reverse();

    const termsFor = (year: string) =>
        terms.filter((t) => t.school_year === year).sort((a, b) => SEMESTER_ORDER.indexOf(a.semester) - SEMESTER_ORDER.indexOf(b.semester));

    let relation: TermRelation = 'current';
    if (viewingTerm && activeTerm && viewingTerm.id !== activeTerm.id) {
        relation = termRank(viewingTerm) < termRank(activeTerm) ? 'past' : 'upcoming';
    }

    const notOnActive = relation !== 'current';

    const selectTerm = (id: number) => {
        if (switching) return;

        if (viewingTerm && id === viewingTerm.id) {
            setTermOpen(false);
            return;
        }

        setTermError(null);
        setSwitching(true);

        router.post(
            route('instructor.term.view'),
            { term_id: id },
            {
                preserveScroll: true,
                onSuccess: () => setTermOpen(false),
                onError: (errors) => setTermError(String(Object.values(errors)[0] ?? 'Could not switch term.')),
                onFinish: () => setSwitching(false),
            },
        );
    };

    const backToActive = () => {
        if (switching) return;

        setTermError(null);
        setSwitching(true);

        router.delete(route('instructor.term.reset'), {
            preserveScroll: true,
            onSuccess: () => setTermOpen(false),
            onError: (errors) => setTermError(String(Object.values(errors)[0] ?? 'Could not reset term.')),
            onFinish: () => setSwitching(false),
        });
    };

    const handleLogout = () => {
        router.post(
            route('logout'),
            {},
            {
                onSuccess: () => (window.location.href = route('login')),
                onError: () => (window.location.href = route('login')),
            },
        );
    };

    const pillClass = !viewingTerm
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : relation === 'past'
          ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
          : relation === 'upcoming'
            ? 'border-teal-200 bg-teal-50 text-teal-700'
            : 'border-slate-200 text-slate-700 hover:bg-slate-50';

    const renderNavItem = (item: (typeof navItems)[number], mobile: boolean) => {
        const showLabel = mobile || !collapsed;

        return (
            <Link
                key={item.label}
                href={item.href}
                title={!showLabel ? item.label : undefined}
                aria-current={item.active ? 'page' : undefined}
                onClick={mobile ? () => setDrawerOpen(false) : undefined}
                className={`flex items-center rounded-lg text-sm transition ${
                    mobile ? 'gap-3 px-3 py-3' : collapsed ? 'justify-center py-2.5' : 'gap-3 px-3 py-2.5'
                } ${item.active ? 'bg-[#2f7fe8] font-medium text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'}`}
            >
                <item.icon className="h-[18px] w-[18px] shrink-0" />
                {showLabel && <span className="truncate">{item.label}</span>}
            </Link>
        );
    };

    const renderAdminLink = (mobile: boolean) => {
        const showLabel = mobile || !collapsed;

        return (
            <Link
                href={route('admin.dashboard')}
                title={!showLabel ? 'Admin Console' : undefined}
                onClick={mobile ? () => setDrawerOpen(false) : undefined}
                className={`flex items-center rounded-lg text-sm text-slate-300 transition hover:bg-white/10 hover:text-white ${
                    mobile ? 'gap-3 px-3 py-3' : collapsed ? 'justify-center py-2.5' : 'gap-3 px-3 py-2.5'
                }`}
            >
                <ShieldCheck className="h-[18px] w-[18px] shrink-0" />
                {showLabel && <span className="truncate">Admin Console</span>}
            </Link>
        );
    };

    const brand = (
        <div className="flex min-w-0 items-center gap-2.5">
            <img src={citeLogo} alt="Logo" className="h-10 w-10 shrink-0 object-contain" />
            <div className="min-w-0">
                <p className="text-xl leading-none font-bold">CITE</p>
                <p className="mt-1 truncate text-[11px] text-slate-400">Grade Management System</p>
            </div>
        </div>
    );

    const sidebarFooter = (
        <>
            <div className="mb-3 flex items-center justify-center gap-3">
                <img src={ucu60Logo} alt="UCU 60" className="h-10 w-10 object-contain" />
                <div className="h-8 w-px bg-white/15" />
                <img src={ucuLogo} alt="UCU" className="h-10 w-10 object-contain" />
            </div>
            <p className="text-center text-[10px] leading-tight text-slate-400">UCU - College of Information and Technology Education</p>
            <p className="mt-2 text-center text-[10px] text-slate-600">V.1</p>
        </>
    );

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 [color-scheme:light]">
            <aside
                className={`fixed z-40 hidden h-screen flex-col justify-between bg-[#0F1B33] text-white transition-[width] duration-200 lg:flex print:hidden ${
                    collapsed ? 'w-[72px]' : 'w-60'
                }`}
            >
                <button
                    type="button"
                    onClick={() => setCollapsed((v) => !v)}
                    aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                    title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                    className="absolute top-16 -right-3.5 z-30 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                >
                    <SidebarToggleIcon collapsed={collapsed} className="h-4 w-4" />
                </button>

                <div>
                    <div className={`flex h-16 items-center border-b border-white/10 ${collapsed ? 'justify-center' : 'px-4'}`}>
                        {collapsed ? <img src={citeLogo} alt="Logo" className="h-10 w-10 shrink-0 object-contain" /> : brand}
                    </div>

                    <nav className="mt-4 space-y-1 px-3">
                        {navItems.map((item) => renderNavItem(item, false))}
                        {isAlsoAdmin && renderAdminLink(false)}
                    </nav>
                </div>

                <div className={`border-t border-white/10 py-5 ${collapsed ? 'px-2' : 'px-5'}`}>
                    {collapsed ? (
                        <div className="flex justify-center">
                            <img src={ucuLogo} alt="UCU" className="h-9 w-9 object-contain" />
                        </div>
                    ) : (
                        sidebarFooter
                    )}
                </div>
            </aside>

            <div className="lg:hidden print:hidden">
                <div
                    onClick={() => setDrawerOpen(false)}
                    aria-hidden="true"
                    className={`fixed inset-0 z-50 bg-slate-900/50 transition-opacity duration-200 ${
                        drawerOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
                    }`}
                />

                <aside
                    role="dialog"
                    aria-modal="true"
                    aria-label="Navigation"
                    aria-hidden={!drawerOpen}
                    className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col justify-between bg-[#0F1B33] text-white transition-all duration-200 ${
                        drawerOpen ? 'visible translate-x-0' : 'invisible -translate-x-full'
                    }`}
                >
                    <div className="min-h-0 flex-1 overflow-y-auto">
                        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
                            {brand}
                            <button
                                type="button"
                                onClick={() => setDrawerOpen(false)}
                                aria-label="Close menu"
                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <nav className="mt-4 space-y-1 px-3 pb-4">
                            {navItems.map((item) => renderNavItem(item, true))}
                            {isAlsoAdmin && renderAdminLink(true)}
                        </nav>
                    </div>

                    <div className="border-t border-white/10 px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{sidebarFooter}</div>
                </aside>
            </div>

            <div className={`transition-[margin] duration-200 print:ml-0 ${collapsed ? 'lg:ml-[72px]' : 'lg:ml-60'}`}>
                <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 md:px-6 print:hidden">
                    <div className="flex min-w-0 items-center gap-2 md:gap-3">
                        <button
                            type="button"
                            onClick={() => setDrawerOpen(true)}
                            aria-label="Open menu"
                            aria-expanded={drawerOpen}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden"
                        >
                            <Menu className="h-6 w-6" />
                        </button>

                        <Link href={route('dashboard')} className="hidden shrink-0 items-center gap-2 md:flex lg:hidden" aria-label="Dashboard">
                            <img src={citeLogo} alt="CITE" className="h-9 w-9 object-contain" />
                            <span className="text-lg leading-none font-bold text-slate-900">CITE</span>
                        </Link>

                        <div className="relative min-w-0" ref={termRef}>
                            <button
                                type="button"
                                onClick={() => {
                                    setTermError(null);
                                    setTermOpen((p) => !p);
                                }}
                                aria-expanded={termOpen}
                                className={`flex max-w-full items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium transition ${pillClass}`}
                            >
                                <CalendarDays className="h-4 w-4 shrink-0" />
                                <span className="truncate">
                                    {viewingTerm ? `${SEMESTER_LABEL[viewingTerm.semester]} ${viewingTerm.school_year}` : 'No active term'}
                                </span>
                                {notOnActive && (
                                    <span className="hidden shrink-0 text-xs font-medium opacity-80 md:inline">
                                        {relation === 'past' ? 'Past term' : 'Upcoming'}
                                    </span>
                                )}
                                <ChevronDown className="h-4 w-4 shrink-0 opacity-60" />
                            </button>

                            {termOpen && (
                                <div className="fixed inset-x-3 top-[4.25rem] z-40 max-h-[70vh] overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-md sm:absolute sm:inset-x-auto sm:top-full sm:left-0 sm:mt-2 sm:max-h-96 sm:w-72">
                                    {schoolYears.length === 0 && <p className="px-3 py-3 text-sm text-slate-500">No terms available yet.</p>}

                                    {schoolYears.map((year, index) => (
                                        <div key={year} className={index > 0 ? 'border-t border-slate-100 py-1' : 'py-1'}>
                                            <p className="px-3 py-1 text-[11px] font-medium text-slate-400">S.Y. {year}</p>
                                            {termsFor(year).map((t) => {
                                                const selected = viewingTerm?.id === t.id;
                                                const isCurrent = activeTerm?.id === t.id;

                                                return (
                                                    <button
                                                        key={t.id}
                                                        type="button"
                                                        disabled={switching}
                                                        onClick={() => selectTerm(t.id)}
                                                        className={`flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60 sm:py-2 ${
                                                            selected ? 'bg-slate-50 font-medium text-slate-900' : 'text-slate-700'
                                                        }`}
                                                    >
                                                        <span className="flex items-center gap-2">
                                                            {SEMESTER_LABEL[t.semester]}
                                                            {isCurrent && <span className="text-xs font-medium text-blue-600">Active</span>}
                                                        </span>
                                                        {selected && <Check className="h-4 w-4 text-slate-500" />}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    ))}

                                    {switching && <p className="px-3 py-2 text-xs text-slate-500">Switching…</p>}

                                    {termError && (
                                        <p className="mx-3 my-2 rounded border border-red-200 bg-red-50 px-2 py-1.5 text-xs text-red-600">
                                            {termError}
                                        </p>
                                    )}

                                    {notOnActive && (
                                        <>
                                            <div className="my-1 h-px bg-slate-100" />
                                            <button
                                                type="button"
                                                disabled={switching}
                                                onClick={backToActive}
                                                className="w-full px-3 py-2.5 text-left text-sm font-medium text-blue-600 hover:bg-blue-50 disabled:cursor-wait disabled:opacity-60 sm:py-2"
                                            >
                                                Back to active term
                                            </button>
                                        </>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1 md:gap-3">
                        <div className="relative" ref={menuRef}>
                            <button
                                type="button"
                                onClick={() => setMenuOpen((p) => !p)}
                                aria-expanded={menuOpen}
                                aria-label="User menu"
                                className="flex items-center gap-2.5 rounded-lg p-1 pr-2 transition hover:bg-slate-50"
                            >
                                <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-blue-100 bg-blue-50 text-sm font-semibold text-blue-700">
                                    {user?.avatar_path ? (
                                        <img src={`/storage/${user.avatar_path}`} alt={user?.name ?? 'User'} className="h-full w-full object-cover" />
                                    ) : (
                                        (user?.name?.charAt(0) ?? 'U')
                                    )}
                                </div>
                                <p className="hidden max-w-[180px] truncate text-sm font-medium text-slate-800 md:block">{user?.name ?? 'User'}</p>
                                <ChevronDown className="hidden h-4 w-4 text-slate-400 md:block" />
                            </button>

                            {menuOpen && (
                                <div className="absolute right-0 z-40 mt-2 w-52 rounded-lg border border-slate-200 bg-white py-1 shadow-md">
                                    <div className="border-b border-slate-100 px-3 py-2 md:hidden">
                                        <p className="truncate text-sm font-medium text-slate-800">{user?.name ?? 'User'}</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setMenuOpen(false);
                                            router.visit('/profile');
                                        }}
                                        className="flex w-full items-center gap-2 px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50 md:py-2"
                                    >
                                        <UserCircle className="h-4 w-4" />
                                        My Profile
                                    </button>
                                    <div className="my-1 h-px bg-slate-100" />
                                    <button
                                        type="button"
                                        onClick={handleLogout}
                                        className="flex w-full items-center gap-2 px-3 py-2.5 text-sm text-red-600 hover:bg-red-50 md:py-2"
                                    >
                                        <LogOut className="h-4 w-4" />
                                        Log out
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </header>

                <main className="p-4 md:p-6 print:p-0">{children}</main>
            </div>
        </div>
    );
}