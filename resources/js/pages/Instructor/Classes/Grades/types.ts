import type { FormDataConvertible } from '@inertiajs/core';

export interface TermResult {
    grade: number | null;
    status: 'ok' | 'inc';
}

export interface OverallResult {
    overall: number | null;
    status: 'ok' | 'inc';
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
    isDropped: boolean;
}

export type ComponentType = 'quiz' | 'attendance' | 'class_participation' | 'graded_recitation' | 'assignment' | 'activity' | 'project' | 'exam';

export interface ComponentWeight extends Record<string, FormDataConvertible> {
    id?: number;
    type: ComponentType;
    weight: number;
    enabled: boolean;
    hasItems?: boolean;
}

export interface GradeSummary {
    periods: ('prelim' | 'midterm' | 'finals')[];
    periodComponents: Record<string, string[]>;
    periodWeights: Record<string, Record<string, number>>;
    periodComponentConfig: Record<string, ComponentWeight[]>;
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

export type PeriodKey = 'prelim' | 'midterm' | 'finals' | 'overall';

export interface GradesProps {
    classRecord: ClassRecordMini;
    period: PeriodKey;
    gradeSummary: GradeSummary;
    terms: import('@/types/classes').AcademicTerm[];
    selectedTermId: number;
}
