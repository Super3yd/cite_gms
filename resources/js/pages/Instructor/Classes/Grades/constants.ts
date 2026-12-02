import { ComponentWeight, PeriodKey } from "./types";

export const PERIODS: { key: PeriodKey; label: string }[] = [
    { key: "prelim", label: "Prelim" },
    { key: "midterm", label: "Midterm" },
    { key: "finals", label: "Finals" },
    { key: "overall", label: "Overall Grade" },
];

export const COMPONENT_LABELS: Record<string, string> = {
    quiz: "Quiz",
    attendance: "Attendance",
    class_participation: "Class Participation",
    graded_recitation: "Graded Recitation",
    assignment: "Assignment",
    activity: "Activity",
    project: "Project",
    exam: "Exam",
};

export const COMPONENT_ORDER = [
    "quiz",
    "attendance",
    "class_participation",
    "graded_recitation",
    "assignment",
    "activity",
    "project",
    "exam",
];

export const DEFAULT_WEIGHTS: ComponentWeight[] = [
    { type: "quiz", weight: 10, enabled: true },
    { type: "attendance", weight: 3, enabled: true },
    { type: "class_participation", weight: 2, enabled: true },
    { type: "graded_recitation", weight: 0, enabled: false },
    { type: "assignment", weight: 5, enabled: true },
    { type: "activity", weight: 20, enabled: true },
    { type: "project", weight: 20, enabled: true },
    { type: "exam", weight: 40, enabled: true },
];

export function sortByStandardOrder(types: string[]): string[] {
    return [...types].sort((a, b) => {
        const ai = COMPONENT_ORDER.indexOf(a);
        const bi = COMPONENT_ORDER.indexOf(b);
        return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    });
}