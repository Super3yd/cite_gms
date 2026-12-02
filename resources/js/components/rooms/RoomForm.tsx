
import { Field, digitsOnly, ghostBtn, inputCls, primaryBtn } from '@/components/admin/ui';
import { useForm } from '@inertiajs/react';
import { FormEvent } from 'react';
import type { AdminRoom } from './rooms';

declare const route: (name: string, params?: unknown, absolute?: boolean) => string;

interface Props {
    room?: AdminRoom;
    buildingNames: string[];
    onClose: () => void;
}

export default function RoomForm({ room, buildingNames, onClose }: Props) {
    const form = useForm({
        name: room?.name ?? '',
        building: room?.building ?? '',
        floor: room?.floor ? String(room.floor) : '',
        type: room?.type === 'lab' ? 'laboratory' : 'lecture',
        capacity: room ? String(room.capacity) : '40',
        is_active: room?.is_active ?? true,
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        const options = { preserveScroll: true, onSuccess: onClose };

        if (room) form.put(route('admin.rooms.update', room.id), options);
        else form.post(route('admin.rooms.store'), options);
    };

    return (
        <form onSubmit={submit} className="space-y-4">
            <Field label="Room name" error={form.errors.name} hint="Use the name instructors pick when scheduling, e.g. TEC 401.">
                <input className={inputCls} value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} placeholder="e.g. TEC 401" autoFocus />
            </Field>

            <div className="grid grid-cols-[1fr_6rem] gap-3">
                <Field label="Building" error={form.errors.building}>
                    <input
                        list="room-buildings"
                        className={inputCls}
                        value={form.data.building}
                        onChange={(e) => form.setData('building', e.target.value)}
                        placeholder="e.g. TEC Building"
                    />
                    <datalist id="room-buildings">
                        {buildingNames.map((b) => (
                            <option key={b} value={b} />
                        ))}
                    </datalist>
                </Field>
                <Field label="Floor" error={form.errors.floor}>
                    <input
                        inputMode="numeric"
                        maxLength={2}
                        className={inputCls}
                        value={form.data.floor}
                        onChange={(e) => form.setData('floor', digitsOnly(e.target.value))}
                        placeholder="e.g. 4"
                    />
                </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <Field label="Type" error={form.errors.type}>
                    <select className={inputCls} value={form.data.type} onChange={(e) => form.setData('type', e.target.value)}>
                        <option value="lecture">Lecture</option>
                        <option value="laboratory">Laboratory</option>
                    </select>
                </Field>
                <Field label="Capacity" error={form.errors.capacity}>
                    <input
                        inputMode="numeric"
                        className={inputCls}
                        value={form.data.capacity}
                        onChange={(e) => form.setData('capacity', digitsOnly(e.target.value))}
                    />
                </Field>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                    type="checkbox"
                    checked={form.data.is_active}
                    onChange={(e) => form.setData('is_active', e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                />
                Available for scheduling
            </label>

            <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={onClose} className={ghostBtn}>
                    Cancel
                </button>
                <button type="submit" disabled={form.processing} className={primaryBtn}>
                    {room ? 'Save changes' : 'Add room'}
                </button>
            </div>
        </form>
    );
}