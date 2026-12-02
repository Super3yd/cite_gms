import { Link, usePage } from "@inertiajs/react";
import { useEffect, useState } from "react";
import DroppedBadge from "@/components/DroppedBadge";
import { COMPONENT_LABELS } from "./constants";
import { fmtContribution, fmtTerm } from "./formatters";
import StudentActionsMenu, { GradeDetail } from "./StudentActionsMenu";
import { ComponentWeight, StudentGradeRow } from "./types";

interface Props {
    classRecordId: number;
    period: "prelim" | "midterm" | "finals";
    periodLabel: string;
    activeComponents: string[];
    weights: ComponentWeight[];
    students: StudentGradeRow[];
}

const HIGHLIGHT_MS = 5000;

export default function GradeTable({
    classRecordId,
    period,
    periodLabel,
    activeComponents,
    weights,
    students,
}: Props) {
    const { url } = usePage();
    const [highlightId, setHighlightId] = useState<number | null>(null);

    
    useEffect(() => {
        const query = url.includes("?") ? url.slice(url.indexOf("?") + 1) : "";
        const raw = new URLSearchParams(query).get("student");
        const id = raw === null ? NaN : Number(raw);

        if (!Number.isFinite(id)) return;

        setHighlightId(id);

        const frame = window.requestAnimationFrame(() => {
            document.getElementById(`student-row-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
        });
        const timer = window.setTimeout(() => setHighlightId(null), HIGHLIGHT_MS);

        return () => {
            window.cancelAnimationFrame(frame);
            window.clearTimeout(timer);
        };
    }, [url]);

    const weightFor = (type: string) => weights.find((w) => w.type === type)?.weight ?? 0;

    const detailFor = (row: StudentGradeRow): GradeDetail => ({
        label: periodLabel,
        items: activeComponents.map((type) => {
            const score = row.breakdown[period]?.[type] ?? null;

            return {
                label: COMPONENT_LABELS[type] ?? type,
                weight: weightFor(type),
                value:
                    type === "exam" && score === null && !row.isDropped
                        ? "No exam"
                        : fmtContribution(score, weightFor(type)),
            };
        }),
        total: row.isDropped && row[period].status === "inc" ? "Dropped" : fmtTerm(row[period]),
    });

    return (
      
        <table className="w-full border-separate border-spacing-0 text-sm tabular-nums [&_th]:border-r [&_td]:border-r [&_th]:border-slate-200 [&_td]:border-slate-200 [&_th:last-child]:border-r-0 [&_td:last-child]:border-r-0">
            <thead className="[&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:border-b [&_th]:border-b-slate-300 [&_th]:bg-slate-50">
                <tr className="text-slate-600">
                    <th className="w-12 px-3 py-2.5 text-right font-medium">#</th>
                    <th className="px-4 py-2.5 text-left font-medium">Student</th>

                    {activeComponents.map((type) => (
                        <th key={type} className="px-4 py-2.5 text-right font-medium">
                            <Link
                                href={route("instructor.classes.grading.encode", [classRecordId, period, type])}
                                title={`Encode ${(COMPONENT_LABELS[type] ?? type).toLowerCase()} scores`}
                                className="hover:text-blue-700 hover:underline"
                            >
                                {COMPONENT_LABELS[type] ?? type}
                            </Link>
                            <span className="block text-xs font-normal text-slate-500">{weightFor(type)}%</span>
                        </th>
                    ))}

                    <th className="px-4 py-2.5 text-right font-medium whitespace-nowrap">
                        {periodLabel} grade
                    </th>
                </tr>
            </thead>

            <tbody className="[&_td]:border-b [&_td]:border-b-slate-200 [&_tr:last-child>td]:border-b-0">
                {students.map((row, idx) => {
                    const highlighted = highlightId === row.enrollmentId;

                    return (
                        <tr
                            key={row.enrollmentId}
                            id={`student-row-${row.enrollmentId}`}
                            className={`transition-colors duration-500 ${
                                highlighted
                                    ? "bg-blue-50 text-slate-900"
                                    : row.isDropped
                                      ? "bg-slate-50 text-slate-500"
                                      : "text-slate-900 hover:bg-slate-50"
                            }`}
                        >
                            <td
                                className={`px-3 py-2 text-right text-slate-400 ${
                                    highlighted ? "shadow-[inset_3px_0_0_0_#2563eb]" : ""
                                }`}
                            >
                                {idx + 1}
                            </td>
                            <td className="px-4 py-2 whitespace-nowrap">
                                <div className="flex items-center gap-2">
                                    <span className="font-medium">{row.fullName}</span>
                                    {row.isDropped && <DroppedBadge />}
                                    <span className="ml-auto pl-3">
                                        <StudentActionsMenu
                                            classRecordId={classRecordId}
                                            row={row}
                                            detail={detailFor(row)}
                                            rows={students}
                                            getDetail={detailFor}
                                        />
                                    </span>
                                </div>
                            </td>

                            {activeComponents.map((type) => {
                                const score = row.breakdown[period]?.[type] ?? null;

                                if (type === "exam" && score === null && !row.isDropped) {
                                    return (
                                        <td key={type} className="px-4 py-2 text-right whitespace-nowrap text-red-600">
                                            No exam
                                        </td>
                                    );
                                }

                                return (
                                    <td key={type} className="px-4 py-2 text-right">
                                        {fmtContribution(score, weightFor(type))}
                                    </td>
                                );
                            })}

                            <td
                                className={`px-4 py-2 text-right font-semibold ${
                                    !row.isDropped && row[period].status === "inc" ? "text-red-600" : ""
                                }`}
                            >
                                {row.isDropped && row[period].status === "inc" ? "Dropped" : fmtTerm(row[period])}
                            </td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}