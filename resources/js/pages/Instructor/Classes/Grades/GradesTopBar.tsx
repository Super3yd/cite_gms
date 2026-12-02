import { Link, router } from "@inertiajs/react";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { PERIODS } from "./constants";
import { PeriodKey } from "./types";

interface Props {
    classRecordId: number;
    period: PeriodKey;
    // Grades.tsx passes these; all optional so the bar still works without them.
    courseCode?: string | null;
    courseDescription?: string;
    section?: string;
    studentCount?: number;
}

export default function GradesTopBar({ classRecordId, period, courseCode, courseDescription, section, studentCount }: Props) {
    const goToPeriod = (newPeriod: string) => {
        router.get(route("instructor.classes.grades.show", [classRecordId, newPeriod]));
    };

    const meta = [courseCode, section, studentCount !== undefined ? `${studentCount} ${studentCount === 1 ? "student" : "students"}` : null]
        .filter(Boolean)
        .join(" | ");

    return (
        <div className="mb-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <Link
                    href={route("instructor.grade-encoding.index")}
                    className="inline-flex items-center gap-2 text-sm text-slate-500 transition hover:text-slate-800"
                >
                    <ArrowLeft className="h-4 w-4 shrink-0" />
                    <span>Back to courses</span>
                </Link>

                <div className="relative inline-block">
                    <select
                        value={period}
                        onChange={(e) => goToPeriod(e.target.value)}
                        aria-label="Grading period"
                        className="cursor-pointer appearance-none rounded-lg border border-black bg-white py-2.5 pr-10 pl-4 text-sm font-bold tracking-wide text-black uppercase focus:outline-none"
                    >
                        {PERIODS.map((item) => (
                            <option key={item.key} value={item.key}>
                                {item.label}
                            </option>
                        ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-black" />
                </div>
            </div>

            {courseDescription && (
                <div className="mt-4">
                    <h1 className="text-xl font-semibold text-slate-900">{courseDescription}</h1>
                    {meta && <p className="mt-1 text-sm text-slate-500">{meta}</p>}
                </div>
            )}
        </div>
    );
}