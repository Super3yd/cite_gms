import { router } from '@inertiajs/react';
import { RotateCcw, UserX } from 'lucide-react';

interface Props {
    classRecordId: number;
    enrollmentId: number;
    fullName: string;
    isDropped: boolean;
}

export default function DropToggleButton({ classRecordId, enrollmentId, fullName, isDropped }: Props) {
    const toggle = (): void => {
        const message = isDropped
            ? `Restore ${fullName}? They will be able to receive grades again.`
            : `Drop ${fullName}? Existing grades stay and they remain on the list, but no new grades can be encoded.`;

        if (!confirm(message)) return;

        router.patch(
            route(isDropped ? 'instructor.classes.enrollments.restore' : 'instructor.classes.enrollments.drop', [classRecordId, enrollmentId]),
            {},
            { preserveScroll: true },
        );
    };

    return (
        <button
            type="button"
            onClick={toggle}
            title={isDropped ? 'Restore student' : 'Drop student'}
            aria-label={isDropped ? `Restore ${fullName}` : `Drop ${fullName}`}
            className={isDropped ? 'text-slate-500 hover:text-emerald-600' : 'text-slate-400 hover:text-amber-600'}
        >
            {isDropped ? <RotateCcw className="h-4 w-4" /> : <UserX className="h-4 w-4" />}
        </button>
    );
}