import { Link, router } from "@inertiajs/react";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { PERIODS } from "./constants";
import { PeriodKey } from "./types";

interface Props {
    classRecordId: number;
    period: PeriodKey;
}

export default function GradesTopBar({ classRecordId, period }: Props) {
    const goToPeriod = (newPeriod: string) => {
        router.get(route("instructor.classes.grades.show", [classRecordId, newPeriod]));
    };

    return (
        <div className="flex items-center justify-between flex-wrap gap-4 mb-6 px-1 py-3">
            <Link
                href={route("instructor.classes.index")}
                className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-700 transition"
            >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>Back to Course Information</span>
            </Link>

            <div className="relative inline-block">
                <select
                    value={period}
                    onChange={(e) => goToPeriod(e.target.value)}
                    className="appearance-none text-sm font-bold uppercase tracking-wide pl-4 pr-10 py-2.5 rounded-lg border border-black bg-white text-black cursor-pointer focus:outline-none"
                >
                    {PERIODS.map((item) => (
                        <option key={item.key} value={item.key}>
                            {item.label}
                        </option>
                    ))}
                </select>
                <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-black" />
            </div>
        </div>
    );
}
