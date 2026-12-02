import { ComponentWeight, PeriodKey } from "./types";

export const PERIODS: { key: PeriodKey; label: string }[] = [
    { key: "prelim", label: "Prelim" },
    { key: "midterm", label: "Midterm" },
    { key: "finals", label: "Finals" },
    { key: "overall", label: "Overall Grade" },
];

export const COMPONENT_LABELS: Record<string, string> = {
    quiz: "Quiz",
    assignment: "Assignment",
    exam: "Exam",
    laboratory: "Act/Proj",
    attendance: "Att/CP",
};

export const COMPONENT_ORDER = ["quiz", "assignment", "attendance", "laboratory", "exam"];

export const DEFAULT_WEIGHTS: ComponentWeight[] = [
    { type: "quiz", weight: 10 },
    { type: "attendance", weight: 5 },
    { type: "assignment", weight: 5 },
    { type: "laboratory", weight: 40 },
    { type: "exam", weight: 40 },
];

export function sortByStandardOrder(types: string[]): string[] {
    return [...types].sort((a, b) => COMPONENT_ORDER.indexOf(a) - COMPONENT_ORDER.indexOf(b));
}
