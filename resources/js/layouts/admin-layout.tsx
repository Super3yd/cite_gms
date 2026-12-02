import citeLogo from '@/assets/cite-logo.png';
import ucu60Logo from '@/assets/ucu-60.png';
import ucuLogo from '@/assets/ucu-logo.png';
import { Link, router, usePage } from '@inertiajs/react';
import {
    CalendarRange,
    ChevronDown,
    DoorOpen,
    FileText,
    GraduationCap,
    LayoutDashboard,
    LogOut,
    Menu,
    Settings,
    ShieldCheck,
    UserCircle,
    UserPen,
    Users,
    X,
    type LucideIcon,
} from 'lucide-react';
import { ReactNode, useEffect, useRef, useState } from 'react';

const COLLAPSE_KEY = 'admin-sidebar-collapsed';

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
            <rect x="3" y="3" width="20" height="20" rx="4" />
            <line x1="9.5" y1="3" x2="9.5" y2="21" />
            {collapsed ? <path d="M5.3 9.5 7.2 12l-1.9 2.5" /> : <path d="M7.2 9.5 5.3 12l1.9 2.5" />}
        </svg>
    );
}

interface NavItem {
    label: string;
    icon: LucideIcon;
    routeName: string;
    superAdminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
    { label: 'Dashboard', icon: LayoutDashboard, routeName: 'admin.dashboard' },
    { label: 'Academic Years', icon: CalendarRange, routeName: 'admin.academic-years.index' },
    { label: 'Faculty Management', icon: Users, routeName: 'admin.faculty.index' },
    { label: 'Manage Admins', icon: ShieldCheck, routeName: 'admin.admins.index', superAdminOnly: true },
    { label: 'Students', icon: UserPen, routeName: 'admin.students.index' },
    { label: 'Manage Rooms', icon: DoorOpen, routeName: 'admin.rooms.index' },
    { label: 'Curriculum', icon: FileText, routeName: 'admin.curriculum.index' },
    { label: 'School Settings', icon: Settings, routeName: 'admin.settings.edit' },
];

function routeUrl(name: string): string | null {
    try {
        return route(name, undefined, false);
    } catch {
        return null;
    }
}

export default function AdminLayout({ children }: { children: ReactNode }) {
    const page = usePage<{ auth: { user?: { name: string; role?: string; avatar_path?: string | null } } }>();
    const user = page.props.auth?.user;
    const isSuperAdmin = user?.role === 'super_admin';
    const canManageCurriculum = user?.role === 'super_admin' || user?.role === 'program_head';

    const navItems: NavItem[] = NAV_ITEMS.filter((item) => !item.superAdminOnly || isSuperAdmin).map((item) =>
        item.routeName === 'admin.curriculum.index'
            ? { ...item, label: canManageCurriculum ? 'Manage Curriculum' : 'View Curriculum' }
            : item,
    );

    const [menuOpen, setMenuOpen] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [switching, setSwitching] = useState(false);
    const [collapsed, setCollapsed] = useState<boolean>(() => {
        try {
            return window.localStorage.getItem(COLLAPSE_KEY) === '1';
        } catch {
            return false;
        }
    });
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handleClickOutside(e: MouseEvent) {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
        }
        function handleEscape(e: KeyboardEvent) {
            if (e.key === 'Escape') {
                setMenuOpen(false);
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

    const currentPath = page.url.split('?')[0];

    const profileUrl = routeUrl('profile.edit');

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

    const isActive = (url: string | null) => !!url && (currentPath === url || currentPath.startsWith(`${url}/`));

    const handleLogout = () => {
        router.post(
            route('admin.logout'),
            {},
            {
                onSuccess: () => (window.location.href = route('admin.login')),
                onError: () => (window.location.href = route('admin.login')),
            },
        );
    };

    const handleInstructorPortal = () => {
        if (switching) return;
        setSwitching(true);
        router.post(
            route('admin.instructor.switch'),
            {},
            {
                onFinish: () => setSwitching(false),
            },
        );
    };

    const renderNavItem = (item: NavItem, mobile: boolean) => {
        const url = routeUrl(item.routeName);
        const active = isActive(url);
        const showLabel = mobile || !collapsed;

        const classes = `flex items-center rounded-lg text-sm transition ${
            mobile ? 'gap-3 px-3 py-3' : collapsed ? 'justify-center py-2.5' : 'gap-3 px-3 py-2.5'
        }`;

        return url ? (
            <Link
                key={item.routeName}
                href={url}
                title={!showLabel ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                onClick={mobile ? () => setDrawerOpen(false) : undefined}
                className={`${classes} ${active ? 'bg-[#2f7fe8] font-medium text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'}`}
            >
                <item.icon className="h-[18px] w-[18px] shrink-0" />
                {showLabel && <span className="truncate">{item.label}</span>}
            </Link>
        ) : (
            <div key={item.routeName} title="Coming soon" className={`${classes} cursor-not-allowed text-slate-500`}>
                <item.icon className="h-[18px] w-[18px] shrink-0" />
                {showLabel && (
                    <>
                        <span className="truncate">{item.label}</span>
                        <span className="ml-auto rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide uppercase">Soon</span>
                    </>
                )}
            </div>
        );
    };

    const renderPortalButton = (mobile: boolean) => {
        const showLabel = mobile || !collapsed;

        return (
            <button
                type="button"
                onClick={handleInstructorPortal}
                disabled={switching}
                title={!showLabel ? 'Instructor Portal' : undefined}
                className={`flex w-full items-center rounded-lg text-sm text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-60 ${
                    mobile ? 'gap-3 px-3 py-3' : collapsed ? 'justify-center py-2.5' : 'gap-3 px-3 py-2.5'
                }`}
            >
                <GraduationCap className="h-[18px] w-[18px] shrink-0" />
                {showLabel && <span className="truncate">{switching ? 'Switching...' : 'Instructor Portal'}</span>}
            </button>
        );
    };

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
                        <div className="flex min-w-0 items-center gap-2.5">
                            <img src={citeLogo} alt="Logo" className="h-10 w-10 shrink-0 object-contain" />
                            {!collapsed && (
                                <div className="min-w-0">
                                    <p className="text-xl leading-none font-bold">CITE</p>
                                    <p className="mt-1 text-[11px] whitespace-nowrap text-slate-400">Admin Console</p>
                                </div>
                            )}
                        </div>
                    </div>

                    <nav className="mt-4 space-y-1 px-3">
                        {navItems.map((item) => renderNavItem(item, false))}
                        {renderPortalButton(false)}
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
                            <div className="flex min-w-0 items-center gap-2.5">
                                <img src={citeLogo} alt="Logo" className="h-10 w-10 shrink-0 object-contain" />
                                <div className="min-w-0">
                                    <p className="text-xl leading-none font-bold">CITE</p>
                                    <p className="mt-1 truncate text-[11px] text-slate-400">Admin Console</p>
                                </div>
                            </div>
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
                            {renderPortalButton(true)}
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

                        <Link
                            href={routeUrl('admin.dashboard') ?? '#'}
                            aria-label="Dashboard"
                            className="hidden shrink-0 items-center gap-2 md:flex lg:hidden"
                        >
                            <img src={citeLogo} alt="CITE" className="h-9 w-9 object-contain" />
                            <span className="text-lg leading-none font-bold text-slate-900">CITE</span>
                        </Link>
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
                                        <img
                                            src={`/storage/${user.avatar_path}`}
                                            alt={user?.name ?? 'Admin'}
                                            className="h-full w-full object-cover"
                                        />
                                    ) : (
                                        (user?.name?.charAt(0) ?? 'A')
                                    )}
                                </div>
                                <p className="hidden max-w-[180px] truncate text-sm font-medium text-slate-800 md:block">{user?.name ?? 'Admin'}</p>
                                <ChevronDown className="hidden h-4 w-4 text-slate-400 md:block" />
                            </button>

                            {menuOpen && (
                                <div className="absolute right-0 z-40 mt-2 w-52 rounded-lg border border-slate-200 bg-white py-1 shadow-md">
                                    <div className="border-b border-slate-100 px-3 py-2 md:hidden">
                                        <p className="truncate text-sm font-medium text-slate-800">{user?.name ?? 'Admin'}</p>
                                    </div>
                                    {profileUrl && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setMenuOpen(false);
                                                    router.visit(profileUrl);
                                                }}
                                                className="flex w-full items-center gap-2 px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50 md:py-2"
                                            >
                                                <UserCircle className="h-4 w-4" />
                                                My Profile
                                            </button>
                                            <div className="my-1 h-px bg-slate-100" />
                                        </>
                                    )}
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