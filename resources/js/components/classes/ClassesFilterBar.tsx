import { Search } from "lucide-react";

export default function ClassesFilterBar({
    query,
    onQueryChange,
}: {
    query: string;
    onQueryChange: (v: string) => void;
}) {
    return (
        <div className="flex items-center gap-3 mb-6">
            <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                    value={query}
                    onChange={(e) => onQueryChange(e.target.value)}
                    type="text"
                    placeholder="Search subject or section"
                    className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
            </div>
        </div>
    );
}