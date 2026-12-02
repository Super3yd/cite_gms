import { Link } from "@inertiajs/react";
import { ChevronRight } from "lucide-react";

export default function EmptyClasses() {
    return (
        <div className="text-center py-16 px-6">
            <p className="text-sm text-slate-500 mb-3">
                No classes for this term yet.
            </p>
            <Link
                href={route("instructor.classes.create")}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700"
            >
                Add your first class
                <ChevronRight className="w-3.5 h-3.5" />
            </Link>
        </div>
    );
}