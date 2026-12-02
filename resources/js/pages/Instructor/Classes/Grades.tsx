import { Head, useForm, router } from "@inertiajs/react";
import { Lock } from "lucide-react";
import DashboardLayout from "../../../layouts/dashboard-layout";
import GradesTopBar from "./Grades/GradesTopBar";
import WeightConfigPanel from "./Grades/WeightConfigPanel";
import GradeTable from "./Grades/GradeTable";
import OverallTable from "./Grades/OverallTable";
import { PERIODS, DEFAULT_WEIGHTS, sortByStandardOrder } from "./Grades/constants";
import { ComponentWeight, GradesProps } from "./Grades/types";

export default function Grades({
    classRecord,
    period,
    gradeSummary,
    inheritedFrom = null,
    termIsActive = true,
}: GradesProps & { inheritedFrom?: string | null; termIsActive?: boolean }) {
    const componentConfig =
        period !== "overall" ? gradeSummary.periodComponentConfig?.[period] ?? [] : [];

    const initialWeights: ComponentWeight[] =
        componentConfig.length > 0
            ? sortByStandardOrder(componentConfig.map((c) => c.type)).map((type) => {
                  const cfg = componentConfig.find((c) => c.type === type)!;
                  return {
                      type: cfg.type,
                      weight: cfg.weight,
                      enabled: cfg.enabled,
                      hasItems: cfg.hasItems,
                  };
              })
            : DEFAULT_WEIGHTS;

    // Lives here so the table can react instantly to a checkbox toggle, before saving.
    const { data, setData, processing, setDefaults, isDirty } = useForm<{ weights: ComponentWeight[] }>({
        weights: initialWeights,
    });

    const handleWeightChange = (index: number, value: number) => {
        if (!termIsActive) return;
        const updated = [...data.weights];
        updated[index] = { ...updated[index], weight: value };
        setData("weights", updated);
    };

    const handleToggle = (index: number) => {
        if (!termIsActive) return;
        const updated = [...data.weights];
        updated[index] = { ...updated[index], enabled: !updated[index].enabled };
        setData("weights", updated);
    };

    const saveWeights = (classRecordId: number, periodKey: string, applyToOthers: boolean) => {
        if (!termIsActive) return;
        const totalWeight = data.weights.filter((w) => w.enabled).reduce((s, w) => s + Number(w.weight || 0), 0);
        if (Math.abs(totalWeight - 100) > 0.01) {
            alert("Enabled component weights must total exactly 100%.");
            return;
        }
        router.post(
            route("instructor.classes.grading.weights", [classRecordId, periodKey]),
            {
                weights: data.weights.map((w) => ({
                    type: w.type,
                    weight_percent: w.weight,
                    enabled: w.enabled,
                })),
                apply_to_other_classes: applyToOthers,
            },
            {
                preserveScroll: true,
                onSuccess: () => setDefaults("weights", data.weights),
                onError: (errors) =>
                    alert(Object.values(errors)[0] ?? "Could not save weights. Please check the values and try again."),
            },
        );
    };

    // Derived from current (possibly unsaved) checkbox state so columns hide immediately.
    const activeComponents = sortByStandardOrder(data.weights.filter((w) => w.enabled).map((w) => w.type));

    const periodLabel = PERIODS.find((p) => p.key === period)?.label ?? "";

    return (
        <DashboardLayout>
            <Head title={`${classRecord.courseDescription}: ${periodLabel}`} />

            <GradesTopBar
                classRecordId={classRecord.id}
                period={period}
                courseCode={classRecord.courseCode}
                courseDescription={classRecord.courseDescription}
                section={classRecord.section}
                studentCount={classRecord.studentCount}
            />

            {!termIsActive && (
                <div className="mb-4 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                    <p>This term is not active. Grades are view only.</p>
                </div>
            )}

            {classRecord.studentCount === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-300 px-4 py-12 text-center text-sm text-slate-500">
                    No students are enrolled in this class yet.
                </p>
            ) : (
                <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                    {period !== "overall" && (
                        // A disabled fieldset disables every input and button inside it.
                        <fieldset disabled={!termIsActive} className="m-0 min-w-0 border-0 p-0 disabled:opacity-60">
                            <WeightConfigPanel
                                weights={data.weights}
                                processing={processing}
                                dirty={isDirty}
                                inheritedFrom={inheritedFrom}
                                onWeightChange={handleWeightChange}
                                onToggle={handleToggle}
                                onSave={({ applyToOthers }) => saveWeights(classRecord.id, period, applyToOthers)}
                            />
                        </fieldset>
                    )}

                    <div className="max-h-[70vh] overflow-auto">
                        {period === "overall" ? (
                            <OverallTable classRecordId={classRecord.id} students={gradeSummary.students} />
                        ) : (
                            <GradeTable
                                classRecordId={classRecord.id}
                                period={period}
                                periodLabel={periodLabel}
                                activeComponents={activeComponents}
                                weights={data.weights}
                                students={gradeSummary.students}
                            />
                        )}
                    </div>
                </div>
            )}
        </DashboardLayout>
    );
}