import { Head, Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import DashboardLayout from '../../../layouts/dashboard-layout';
import RoomScheduleGrid from './RoomScheduleGrid';
import { RoomSession, RoomType, TYPE_LABEL } from './rooms';

interface RoomInfo {
    code: string;
    name: string;
    type: RoomType;
    is_active: boolean;
    building: string;
    floor: string | null;
}

interface RoomShowProps {
    room: RoomInfo;
    sessions: RoomSession[];
    openMinutes: number;
    closeMinutes: number;
}

export default function RoomShow({ room, sessions, openMinutes, closeMinutes }: RoomShowProps) {
    const details = [room.building, room.floor, TYPE_LABEL[room.type]].filter(Boolean).join(' · ');
    const classCount = `${sessions.length} ${sessions.length === 1 ? 'class' : 'classes'} a week`;

    return (
        <DashboardLayout>
            <Head title={`${room.name} — Rooms`} />

            <Link
                href={route('instructor.rooms.index')}
                className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
            >
                <ArrowLeft className="h-4 w-4" />
                Back to Rooms
            </Link>

            <div className="mb-6">
                <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-2xl font-semibold text-slate-900">{room.name}</h1>
                    {!room.is_active && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">Unavailable</span>
                    )}
                </div>
                <p className="mt-1 text-sm text-slate-500">{details}</p>
            </div>

            <section className="rounded-xl border border-slate-200 bg-white">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-5 py-4">
                    <h2 className="font-semibold text-slate-900">Weekly schedule</h2>
                    <p className="text-sm text-slate-500">{classCount}</p>
                </div>

                <div className="p-4">
                    <RoomScheduleGrid sessions={sessions} openMinutes={openMinutes} closeMinutes={closeMinutes} />
                </div>
            </section>
        </DashboardLayout>
    );
}