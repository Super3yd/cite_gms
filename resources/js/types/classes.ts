export type Decimal = number | string;

export type SemesterCode = '1st' | '2nd' | 'midyear';

export interface AcademicYear {
    id: number;
    year_start: number;
    year_end: number;
}

export interface AcademicTerm {
    id: number;
    semester: SemesterCode;
    is_active: boolean;
    academic_year: AcademicYear;
}

export type ComponentType = 'quiz' | 'attendance' | 'class_participation' | 'graded_recitation' | 'assignment' | 'activity' | 'project' | 'exam';
export type Period = 'prelim' | 'midterm' | 'finals';
export type AttendanceCode = 'P' | 'L' | 'E' | 'A';

export interface GradeItem {
    id: number;
    grading_component_id: number;
    name: string;
    max_score: Decimal;
    passing_percent: Decimal | null;
    zero_equivalent: Decimal | null;
}

export interface EnrollmentRow {
    enrollmentId: number;
    studentId: number;
    studentNumber: string | null;
    fullName: string;
    yearLevel: number | null;
    gender: 'male' | 'female' | null;
    isDropped?: boolean; 
}

export interface GradingComponent {
    id: number;
    class_record_id: number;
    type: ComponentType;
    period: Period;
    weight_percent: Decimal;
    enabled: boolean;
    items?: GradeItem[];
}

export interface GradeCell {
    enrollment_id: number;
    grade_item_id: number;
    raw_score: Decimal | null;
    attendance_code: AttendanceCode | null;
}

export interface ClassItem {
    id: number;
    subject: string;
    section: string;
    studentCount: number;
    subjectCode: string;
    // Lecture/lab code combined (e.g. "C001-C001L"), sent by
    // ClassRecordController@index(). Optional/nullable since older
    // classes or manually-typed subjects may not have a code set.
    courseCode?: string | null;
}

export interface ClassesStats {
    totalClasses: number;
    totalStudents: number;
}
