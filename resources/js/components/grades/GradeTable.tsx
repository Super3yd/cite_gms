import { Link } from "@inertiajs/react";
import { COMPONENT_LABELS } from "./constants";
import { fmtContribution, fmtTerm } from "./formatters";
import { ComponentWeight, StudentGradeRow } from "./types";

interface Props {
    classRecordId: number;
    period: "prelim" | "midterm" | "finals";
    periodLabel: string;
    activeComponents: string[];
    weights: ComponentWeight[];
    students: StudentGradeRow[];
}

export default function GradeTable({
    classRecordId,
    period,
    periodLabel,
    activeComponents,
    weights,
    students,
}: Props) {
    const weightFor = (type: string) => weights.find((w) => w.type === type)?.weight ?? 0;

    return (
        <table className="w-full text-sm border-collapse">
            <thead>
                <tr className="bg-slate-50">
                    <th className="w-12 border border-black px-3 py-2 text-center text-xs font-bold text-black uppercase">
                        No.
                    </th>
                    <th className="border border-black px-4 py-2 text-left text-xs font-bold text-black uppercase">
                        Name
                    </th>

                    {activeComponents.map((type) => (
                        <th key={type} className="border border-black px-3 py-2 text-center">
                            <Link
                                href={route("instructor.classes.grading.encode", [classRecordId, period, type])}
                                className="block text-xs font-bold text-black uppercase hover:text-blue-700 hover:underline"
                            >
                                {COMPONENT_LABELS[type] ?? type}
                            </Link>
                            <div className="text-xs font-semibold text-slate-500 mt-0.5">
                                {weightFor(type)}%
                            </div>
                        </th>
                    ))}

                    <th className="border border-black px-4 py-2 text-center text-xs font-bold text-black uppercase whitespace-nowrap">
                        {periodLabel} Grade (100%)
                    </th>
                </tr>
            </thead>

            <tbody>
                {students.map((row, idx) => (
                    <tr key={row.enrollmentId} className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}>
                        <td className="border border-black px-3 py-2 text-center text-slate-500">{idx + 1}</td>
                        <td className="border border-black px-4 py-2 text-black font-medium whitespace-nowrap">
                            {row.fullName}
                        </td>

                        {activeComponents.map((type) => {
                            const score = row.breakdown[period]?.[type] ?? null;
                            return (
                                <td
                                    key={type}
                                    className="border border-black px-3 py-2 text-center font-semibold text-black"
                                >
                                    {fmtContribution(score, weightFor(type))}
                                </td>
                            );
                        })}

                        <td
                            className={`border border-black px-4 py-2 text-center font-bold ${
                                row[period].status === "inc" ? "text-red-600" : "text-black"
                            }`}
                        >
                            {fmtTerm(row[period])}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
