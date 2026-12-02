import { ActiveBadge, Flash, Modal, ghostBtn } from '@/components/admin/ui';
import RoomForm from '@/components/rooms/RoomForm';
import { AdminRoom, DAYS, formatMinutes, RoomSession, TYPE_LABEL } from '@/components/rooms/rooms';
import RoomScheduleGrid from '@/components/rooms/RoomScheduleGrid';
import AdminLayout from '@/layouts/admin-layout';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Pencil, Power, Trash2 } from 'lucide-react';
import { useState } from 'react';

declare const route: (name: string, params?: unknown, absolute?: boolean) => string;

interface Props {
    room: AdminRoom & { floorLabel: string | null };
    buildingNames: string[];
    sessions: RoomSession[];
    openMinutes: number;
    closeMinutes: number;
}

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="truncate text-xs text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">{value}</p>
        </div>
    );
}

export default function RoomShow({ room, buildingNames, sessions, openMinutes, closeMinutes }: Props) {
    const [editing, setEditing] = useState(false);

    const toggle = () => router.patch(route('admin.rooms.availability', room.id), {}, { preserveScroll: true });

    const remove = () => {
        if (confirm(`Delete ${room.name}? If it is already used in a schedule, mark it unavailable instead.`)) {
            router.delete(route('admin.rooms.destroy', room.id));
        }
    };

    const details = [room.building, room.floorLabel, TYPE_LABEL[room.type]].filter(Boolean).join(' · ');

    const usedMinutes = sessions.reduce((sum, s) => sum + Math.max(0, s.end - s.start), 0);
    const weekCapacity = (closeMinutes - openMinutes) * DAYS.length;
    const usagePct = weekCapacity > 0 ? Math.round((usedMinutes / weekCapacity) * 100) : 0;
    const hoursUsed = usedMinutes / 60;
    const hoursText = Number.isInteger(hoursUsed) ? String(hoursUsed) : hoursUsed.toFixed(1);

    return (
        <AdminLayout>
            <Head title={`${room.name} — Rooms`} />

            <Link
                href={route('admin.rooms.index')}
                className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
            >
                <ArrowLeft className="h-4 w-4" />
                Back to Rooms
            </Link>

            <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <h1 className="text-2xl font-semibold text-slate-900">{room.name}</h1>
                        <ActiveBadge active={room.is_active} />
                    </div>
                    {details && <p className="mt-1 text-sm text-slate-500">{details}</p>}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button className={ghostBtn} onClick={() => setEditing(true)}>
                        <Pencil className="h-4 w-4" /> Edit
                    </button>
                    <button className={ghostBtn} onClick={toggle}>
                        <Power className="h-4 w-4" /> {room.is_active ? 'Mark unavailable' : 'Mark available'}
                    </button>
                    <button className={`${ghostBtn} hover:text-red-600`} onClick={remove}>
                        <Trash2 className="h-4 w-4" /> Delete
                    </button>
                </div>
            </div>

            <Flash />

            <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Stat label="Classes a week" value={String(sessions.length)} />
                <Stat label="Hours in use" value={hoursText} />
                <Stat label="Weekly usage" value={`${usagePct}%`} />
            </div>

            <section className="rounded-xl border border-slate-200 bg-white">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-slate-200 px-5 py-4">
                    <h2 className="font-semibold text-slate-900">Weekly schedule</h2>
                    <p className="text-sm text-slate-500">
                        Open {formatMinutes(openMinutes)} – {formatMinutes(closeMinutes)}
                    </p>
                </div>

                <div className="p-4">
                    <RoomScheduleGrid sessions={sessions} openMinutes={openMinutes} closeMinutes={closeMinutes} />
                </div>
            </section>

            {editing && (
                <Modal title="Edit room" onClose={() => setEditing(false)}>
                    <RoomForm room={room} buildingNames={buildingNames} onClose={() => setEditing(false)} />
                </Modal>
            )}
        </AdminLayout>
    );
}