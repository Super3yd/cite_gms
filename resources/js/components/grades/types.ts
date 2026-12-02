export interface TermResult {
    grade: number | null;
    status: "ok" | "inc";
}

export interface OverallResult {
    overall: number | null;
    status: "ok" | "inc";
    terms: Record<string, number> | null;
}

export interface StudentGradeRow {
    enrollmentId: number;
    studentNumber: string | null;
    fullName: string;
    prelim: TermResult;
    midterm: TermResult;
    finals: TermResult;
    overall: OverallResult;
    remarks: string;
    breakdown: Record<string, Record<string, number | null>>;
}

export type ComponentType =
    | "quiz"
    | "laboratory"
    | "assignment"
    | "attendance"
    | "activity"
    | "project"
    | "class_participation"
    | "graded_recitation"
    | "exam";

export interface ComponentWeight {
    id?: number;
    type: ComponentType;
    weight: number;
    enabled: boolean;
}

export interface GradeSummary {
    periods: ("prelim" | "midterm" | "finals")[];
    periodComponents: Record<string, string[]>;
    periodWeights: Record<string, Record<string, number>>;
    passingGrade: number;
    students: StudentGradeRow[];
}

export interface ClassRecordMini {
    id: number;
    courseDescription: string;
    courseCode?: string;
    section: string;
    studentCount: number;
    schedule?: string;
}

export type PeriodKey = "prelim" | "midterm" | "finals" | "overall";