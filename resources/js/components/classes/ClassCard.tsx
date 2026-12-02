import { Link } from "@inertiajs/react";
import { Users, ChevronRight } from "lucide-react";
import { ClassItem } from "../../types/classes";

export default function ClassCard({ item }: { item: ClassItem }) {
    return (
        <Link
            href={route("instructor.classes.show", item.id)}
            className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col gap-4 hover:border-blue-200 hover:shadow-sm transition group"
        >
            <div className="min-w-0">
                <p className="font-medium text-slate-800 text-sm truncate">
                    {item.subject}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                    {item.section}
                </p>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Users className="w-3.5 h-3.5" />
                {item.studentCount} students
            </div>

            <div className="flex items-center justify-end text-xs font-medium text-blue-600 group-hover:text-blue-700">
                View class
                <ChevronRight className="w-3.5 h-3.5" />
            </div>
        </Link>
    );
}