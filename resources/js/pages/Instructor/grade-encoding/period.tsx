import { Head } from "@inertiajs/react";
import DashboardLayout from "../../../layouts/dashboard-layout";
import GradesTopBar from "../../../components/grades/GradesTopBar";
import WeightConfigPanel from "../../../components/grades/WeightConfigPanel";
import GradeTable from "../../../components/grades/GradeTable";
import { PERIODS } from "../../../components/grades/constants";
import { ComponentWeight, StudentGradeRow } from "../../../components/grades/types";

interface ClassRecordMini {
    id: number;
    courseDescription: string;
    courseCode?: string;
    section: string;
    studentCount: number;
}

export default function GradeEncodingPeriod({
    classRecord,
    period,
    activeComponents,
    weights,
    students,
}: {
    classRecord: ClassRecordMini;
    period: "prelim" | "midterm" | "finals";
    activeComponents: string[];
    weights: ComponentWeight[];
    students: StudentGradeRow[];
}) {
    const periodLabel = PERIODS.find((p) => p.key === period)?.label ?? period;

    return (
        <DashboardLayout>
            <Head title={`Grade Encoding — ${periodLabel}`} />

            <GradesTopBar classRecordId={classRecord.id} period={period} />

            <div className="mb-4">
                <h1 className="text-lg font-semibold text-slate-800">
                    {classRecord.courseCode} — {classRecord.courseDescription}
                </h1>
                <p className="text-sm text-slate-500">{classRecord.section}</p>
            </div>

            <div className="bg-white rounded-xl border border-black overflow-hidden">
                <WeightConfigPanel
                    classRecordId={classRecord.id}
                    period={period}
                    initialWeights={weights}
                />

                <div className="overflow-x-auto">
                    <GradeTable
                        classRecordId={classRecord.id}
                        period={period}
                        periodLabel={periodLabel}
                        activeComponents={activeComponents}
                        weights={weights}
                        students={students}
                    />
                </div>
            </div>
        </DashboardLayout>
    );
}