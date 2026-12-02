import { TermResult } from "./types";

export function fmtNullable(value: number | null): string {
    return value === null ? "—" : value.toFixed(2);
}

export function fmtTerm(term: TermResult): string {
    return term.status === "inc" ? "INC" : fmtNullable(term.grade);
}

export function fmtContribution(score: number | null, weightPercent: number): string {
    if (score === null) return "—";
    return (score * (weightPercent / 100)).toFixed(2);
}

export function termCellClass(status: "ok" | "inc") {
    return status === "inc" ? "text-red-600 font-bold" : "text-black";
}
