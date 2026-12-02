import DroppedBadge from "@/components/DroppedBadge";
import { fmtNullable, fmtTerm, termCellClass } from "./formatters";
import StudentActionsMenu from "./StudentActionsMenu";
import { StudentGradeRow } from "./types";

interface Props {
    classRecordId: number;
    students: StudentGradeRow[];
}

const sentenceCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

export default function OverallTable({ classRecordId, students }: Props) {
    return (
        <table className="w-full border-collapse text-sm tabular-nums [&_th]:border-r [&_td]:border-r [&_th]:border-slate-200 [&_td]:border-slate-200 [&_th:last-child]:border-r-0 [&_td:last-child]:border-r-0">
            <thead>
                <tr className="border-b border-slate-300 bg-slate-50 text-slate-600">
                    <th className="w-12 px-3 py-2.5 text-right font-medium">#</th>
                    <th className="px-4 py-2.5 text-left font-medium">Student</th>
                    <th className="w-24 px-4 py-2.5 text-right font-medium">Prelim</th>
                    <th className="w-24 px-4 py-2.5 text-right font-medium">Midterm</th>
                    <th className="w-24 px-4 py-2.5 text-right font-medium">Finals</th>
                    <th className="w-28 px-4 py-2.5 text-right font-medium">Final grade</th>
                    <th className="w-24 px-4 py-2.5 text-right font-medium">Remarks</th>
                </tr>
            </thead>

            <tbody>
                {students.map((row, idx) => {
                    const termClass = (status: string) => (row.isDropped ? "" : termCellClass(status as any));

                    const termText = (term: any) => (row.isDropped ? "D" : fmtTerm(term));

                    const failed = row.remarks.toUpperCase() !== "PASSED";

                    return (
                        <tr
                            key={row.enrollmentId}
                            className={`border-b border-slate-200 last:border-b-0 ${
                                row.isDropped ? "bg-slate-50 text-slate-500" : "text-slate-900 hover:bg-slate-50"
                            }`}
                        >
                            <td className="px-3 py-2 text-right text-slate-400">{idx + 1}</td>
                            <td className="px-4 py-2 whitespace-nowrap">
                                <div className="flex items-center gap-2">
                                    <span className="font-medium">{row.fullName}</span>
                                    {row.isDropped && <DroppedBadge />}
                                    <span className="ml-auto pl-3">
                                        <StudentActionsMenu classRecordId={classRecordId} row={row} />
                                    </span>
                                </div>
                            </td>
                            <td className={`px-4 py-2 text-right ${termClass(row.prelim.status)}`}>{termText(row.prelim)}</td>
                            <td className={`px-4 py-2 text-right ${termClass(row.midterm.status)}`}>{termText(row.midterm)}</td>
                            <td className={`px-4 py-2 text-right ${termClass(row.finals.status)}`}>{termText(row.finals)}</td>
                            <td
                                className={`px-4 py-2 text-right font-semibold ${
                                    !row.isDropped && row.overall.status === "inc" ? "text-red-600" : ""
                                }`}
                            >
                                {row.isDropped ? "D" : row.overall.status === "inc" ? "INC" : fmtNullable(row.overall.overall)}
                            </td>
                            <td className={`px-4 py-2 text-right ${!row.isDropped && failed ? "font-medium text-red-600" : ""}`}>
                                {row.isDropped ? "Dropped" : sentenceCase(row.remarks)}
                            </td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}