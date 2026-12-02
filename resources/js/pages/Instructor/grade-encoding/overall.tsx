import { Head } from "@inertiajs/react";
import DashboardLayout from "../../../layouts/dashboard-layout";
import GradesTopBar from "../../../components/grades/GradesTopBar";
import OverallTable from "../../../components/grades/OverallTable";
import { StudentGradeRow } from "../../../components/grades/types";

interface ClassRecordMini {
    id: number;
    courseDescription: string;
    courseCode?: string;
    section: string;
    studentCount: number;
}

export default function GradeEncodingOverall({
    classRecord,
    students,
}: {
    classRecord: ClassRecordMini;
    students: StudentGradeRow[];
}) {
    return (
        <DashboardLayout>
            <Head title="Overall Grade" />

            <GradesTopBar classRecordId={classRecord.id} period="overall" />

            <div className="mb-4">
                <h1 className="text-lg font-semibold text-slate-800">
                    {classRecord.courseCode} — {classRecord.courseDescription}
                </h1>
                <p className="text-sm text-slate-500">{classRecord.section}</p>
            </div>

            <div className="bg-white rounded-xl border border-black overflow-hidden overflow-x-auto">
                <OverallTable students={students} />
            </div>
        </DashboardLayout>
    );
}