import { fmtNullable, fmtTerm, termCellClass } from "./formatters";
import { StudentGradeRow } from "./types";

interface Props {
    students: StudentGradeRow[];
}

export default function OverallTable({ students }: Props) {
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
                    <th className="w-24 border border-black px-4 py-2 text-center text-xs font-bold text-black uppercase">
                        Prelim
                    </th>
                    <th className="w-24 border border-black px-4 py-2 text-center text-xs font-bold text-black uppercase">
                        Midterm
                    </th>
                    <th className="w-24 border border-black px-4 py-2 text-center text-xs font-bold text-black uppercase">
                        Finals
                    </th>
                    <th className="w-28 border border-black px-4 py-2 text-center text-xs font-bold text-black uppercase">
                        Final Grade
                    </th>
                    <th className="w-24 border border-black px-4 py-2 text-center text-xs font-bold text-black uppercase">
                        Remarks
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
                        <td className={`border border-black px-4 py-2 text-center ${termCellClass(row.prelim.status)}`}>
                            {fmtTerm(row.prelim)}
                        </td>
                        <td className={`border border-black px-4 py-2 text-center ${termCellClass(row.midterm.status)}`}>
                            {fmtTerm(row.midterm)}
                        </td>
                        <td className={`border border-black px-4 py-2 text-center ${termCellClass(row.finals.status)}`}>
                            {fmtTerm(row.finals)}
                        </td>
                        <td
                            className={`border border-black px-4 py-2 text-center font-bold ${
                                row.overall.status === "inc" ? "text-red-600" : "text-black"
                            }`}
                        >
                            {row.overall.status === "inc" ? "INC" : fmtNullable(row.overall.overall)}
                        </td>
                        <td
                            className={`border border-black px-4 py-2 text-center font-bold ${
                                row.remarks.toUpperCase() === "PASSED" ? "text-black" : "text-red-600"
                            }`}
                        >
                            {row.remarks.toUpperCase()}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
