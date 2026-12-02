import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ChevronDown, Download, FileSpreadsheet, FileText, Printer, Table } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import DashboardLayout from '../../../layouts/dashboard-layout';

interface TermResult {
    grade: number | null;
    status: 'ok' | 'inc';
}

interface OverallResult {
    overall: number | null;
    status: 'ok' | 'inc';
    terms: Record<string, number> | null;
}

interface StudentRow {
    enrollmentId: number;
    studentNumber: string | null;
    fullName: string;
    course?: string | null;
    isDropped?: boolean;
    prelim: TermResult;
    midterm: TermResult;
    finals: TermResult;
    overall: OverallResult;
    remarks: string;
}

interface GradeSummary {
    periods: string[];
    passingGrade: number;
    students: StudentRow[];
}

interface ClassRecordInfo {
    id: number;
    academicYear: string | null;
    course: string;
    courseCode: string | null;
    courseDescription: string;
    schedule: string | null;
    instructor: string;
    studentCount: number;
    maleCount: number;
    femaleCount: number;
    department: string | null;
    collegeLogo: string | null;
}

interface SettingsInfo {
    collegeDean: string | null;
    programHead: string | null;
    universityRegistrar: string | null;
    vpAcademicAffairs: string | null;
}

type Cell = string | number | null;

interface PutOptions {
    bold?: boolean;
    size?: number;
    align?: 'left' | 'center' | 'right';
    color?: string;
    border?: boolean;
    numFmt?: string;
    underline?: boolean;
    wrap?: boolean;
}

const NAME_SUFFIX = /^(jr|sr|ii|iii|iv)\.?$/i;

function splitSuffix(text: string): { body: string; suffix: string } {
    const tokens = text.split(' ').filter(Boolean);
    const last = tokens[tokens.length - 1];

    if (tokens.length > 1 && last && NAME_SUFFIX.test(last)) {
        return { body: tokens.slice(0, -1).join(' '), suffix: last };
    }

    return { body: tokens.join(' '), suffix: '' };
}

const initialWithDot = (token: string) => (/^[A-Za-z]$/.test(token) ? `${token.toUpperCase()}.` : token);

function formatPersonName(raw: string): string {
    const parts = raw
        .replace(/\s+/g, ' ')
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);

    if (parts.length === 0) return '';

    let suffix = '';
    const bodies: string[] = [];

    parts.forEach((part, i) => {
        if (i > 0 && NAME_SUFFIX.test(part)) {
            suffix = part;
            return;
        }

        const split = splitSuffix(part);
        if (split.suffix) suffix = split.suffix;
        bodies.push(split.body);
    });

    const [last, ...rest] = bodies;
    const ordered = bodies.length > 1 ? [...rest, last] : [last];
    const text = ordered.join(' ').split(' ').filter(Boolean).map(initialWithDot).join(' ');

    return suffix ? `${text} ${suffix}` : text;
}

function remarksOf(s: StudentRow): string {
    return s.isDropped ? 'DROPPED' : s.remarks.toUpperCase();
}

function remarksClass(remarks: string) {
    const r = remarks.toUpperCase();
    if (r === 'PASSED') return 'text-black';
    if (r === 'DROPPED') return 'text-slate-600';
    return 'text-red-600';
}

function fmtNullable(v: number | null): string {
    return v === null ? '—' : v.toFixed(2);
}

function fmtTerm(t: TermResult): string {
    return t.status === 'inc' ? 'INC' : fmtNullable(t.grade);
}

function fmtOverall(o: OverallResult): string {
    return o.status === 'inc' ? 'INC' : fmtNullable(o.overall);
}

function termText(s: StudentRow, t: TermResult): string {
    return s.isDropped ? 'D' : fmtTerm(t);
}

function overallText(s: StudentRow): string {
    return s.isDropped ? 'D' : fmtOverall(s.overall);
}

function csvEscape(value: Cell): string {
    const s = value === null || value === undefined ? '' : String(value);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function triggerDownload(blob: Blob, fileName: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

async function loadImageAsDataUrl(url: string): Promise<string | null> {
    try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const blob = await res.blob();
        return await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () => reject(new Error('read failed'));
            reader.readAsDataURL(blob);
        });
    } catch {
        return null;
    }
}

export default function ClassRecordsShow({
    classRecord,
    gradeSummary,
    settings,
}: {
    classRecord: ClassRecordInfo;
    gradeSummary: GradeSummary;
    settings: SettingsInfo;
}) {
    const printableRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const [downloading, setDownloading] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setMenuOpen(false);
            }
        };

        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setMenuOpen(false);
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleEscape);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleEscape);
        };
    }, []);

    const baseName = `${classRecord.courseCode || classRecord.course}-${classRecord.id}-grading-sheet`;
    const deanLabel = classRecord.department ? `Dean, ${classRecord.department}` : 'College Dean';
    const instructorName = formatPersonName(classRecord.instructor);

    const courseOf = (s: StudentRow): string => s.course || classRecord.course;

    const passedCount = gradeSummary.students.filter((s) => remarksOf(s) === 'PASSED').length;
    const failedCount = gradeSummary.students.filter((s) => remarksOf(s) === 'FAILED').length;
    const droppedCount = gradeSummary.students.filter((s) => remarksOf(s) === 'DROPPED').length;
    const incompleteCount = gradeSummary.students.filter((s) => remarksOf(s).includes('INCOMPLETE')).length;

    const handlePrint = () => window.print();

    const waitForImages = async (el: HTMLElement) => {
        const imgs = Array.from(el.querySelectorAll('img'));
        await Promise.all(
            imgs.map((img) =>
                img.complete
                    ? Promise.resolve()
                    : new Promise<void>((resolve) => {
                          img.addEventListener('load', () => resolve(), { once: true });
                          img.addEventListener('error', () => resolve(), { once: true });
                      }),
            ),
        );
    };

    const handleDownloadPdf = async () => {
        setMenuOpen(false);
        if (!printableRef.current || downloading) return;
        setDownloading(true);
        try {
            const html2canvas = (await import('html2canvas-pro')).default;
            const { jsPDF } = await import('jspdf');

            const el = printableRef.current;

            await waitForImages(el);
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

            const canvas = await html2canvas(el, {
                scale: 2,
                useCORS: true,
                backgroundColor: '#ffffff',
            });

            const imgData = canvas.toDataURL('image/jpeg', 0.98);

            const pdf = new jsPDF({ unit: 'in', format: 'legal', orientation: 'portrait' });

            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = pdf.internal.pageSize.getHeight();
            const imgWidth = pdfWidth;
            const imgHeight = (canvas.height * imgWidth) / canvas.width;

            let heightLeft = imgHeight;
            let position = 0;

            pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
            heightLeft -= pdfHeight;

            while (heightLeft > 0) {
                position = heightLeft - imgHeight;
                pdf.addPage();
                pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
                heightLeft -= pdfHeight;
            }

            pdf.save(`${baseName}.pdf`);
        } finally {
            setDownloading(false);
        }
    };

    const buildRows = (textGrades: boolean): Cell[][] => {
        const grade = (v: number | null): Cell => (v === null ? '' : textGrades ? v.toFixed(2) : v);
        const term = (s: StudentRow, t: TermResult): Cell => (s.isDropped ? 'D' : t.status === 'inc' ? 'INC' : grade(t.grade));
        const overall = (s: StudentRow): Cell => (s.isDropped ? 'D' : s.overall.status === 'inc' ? 'INC' : grade(s.overall.overall));

        return [
            ['Urdaneta City University'],
            ['Grading Sheet'],
            [],
            ['Semester, A.Y', '', classRecord.academicYear ?? ''],
            ['Course Code', '', classRecord.courseCode ?? ''],
            ['Course Description', '', classRecord.courseDescription],
            ['Instructor', '', instructorName],
            ['Schedule (Day - Time)', '', classRecord.schedule ?? ''],
            [],
            ['No.', 'Student No.', 'Name of Students', 'Course', 'Prelim', 'Midterm', 'Tent. Final', 'Final', 'Remarks'],
            ...gradeSummary.students.map((s, i): Cell[] => [
                i + 1,
                s.studentNumber ?? '',
                s.fullName,
                courseOf(s),
                term(s, s.prelim),
                term(s, s.midterm),
                term(s, s.finals),
                overall(s),
                remarksOf(s),
            ]),
            [],
            ['', '', 'Summary'],
            ['', '', 'No. of Students Enrolled', classRecord.studentCount],
            ['', '', 'Male', classRecord.maleCount],
            ['', '', 'Female', classRecord.femaleCount],
            ['', '', 'No. of Passed', passedCount],
            ['', '', 'No. of Failed', failedCount],
            ['', '', 'No. of Dropped', droppedCount],
            ['', '', 'No. of Students Incomplete', incompleteCount],
        ];
    };

    const handleDownloadCsv = () => {
        setMenuOpen(false);
        const csv = buildRows(true)
            .map((row) => row.map(csvEscape).join(','))
            .join('\r\n');
        triggerDownload(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }), `${baseName}.csv`);
    };

    const handleDownloadXlsx = async () => {
        setMenuOpen(false);
        if (downloading) return;
        setDownloading(true);
        try {
            const ExcelJS = (await import('exceljs')).default;

            const wb = new ExcelJS.Workbook();
            const ws = wb.addWorksheet('Class Record', {
                pageSetup: {
                    paperSize: 5,
                    orientation: 'portrait',
                    fitToPage: true,
                    fitToWidth: 1,
                    fitToHeight: 0,
                    margins: { left: 0.3, right: 0.3, top: 0.3, bottom: 0.3, header: 0.1, footer: 0.1 },
                },
                views: [{ showGridLines: false }],
            });

            ws.columns = [{ width: 5 }, { width: 34 }, { width: 10 }, { width: 11 }, { width: 11 }, { width: 12 }, { width: 11 }, { width: 22 }];

            const thin = { style: 'thin' as const, color: { argb: 'FF000000' } };
            const box = { top: thin, left: thin, bottom: thin, right: thin };

            const put = (r: number, c1: number, c2: number, value: Cell, o: PutOptions = {}) => {
                if (c2 > c1) ws.mergeCells(r, c1, r, c2);
                const cell = ws.getCell(r, c1);
                cell.value = value === null ? '' : value;
                cell.font = {
                    name: 'Arial',
                    size: o.size ?? 10,
                    bold: o.bold ?? false,
                    underline: o.underline ?? false,
                    color: { argb: o.color ?? 'FF000000' },
                };
                cell.alignment = { horizontal: o.align ?? 'left', vertical: 'middle', wrapText: o.wrap ?? false };
                if (o.numFmt) cell.numFmt = o.numFmt;
                if (o.border) {
                    for (let c = c1; c <= c2; c++) ws.getCell(r, c).border = box;
                }
            };

            ws.getRow(1).height = 34;
            ws.getRow(2).height = 22;
            ws.getRow(3).height = 30;

            put(1, 1, 8, 'URDANETA CITY UNIVERSITY', { bold: true, size: 18, align: 'center' });
            put(2, 1, 8, 'San Vicente West, Urdaneta City', { size: 12, align: 'center' });
            put(3, 1, 8, 'GRADING SHEET', { bold: true, size: 15, align: 'center' });

            const [ucuLogo, collegeLogo] = await Promise.all([
                loadImageAsDataUrl('/images/ucu-logo.png'),
                classRecord.collegeLogo ? loadImageAsDataUrl(classRecord.collegeLogo) : Promise.resolve(null),
            ]);

            if (ucuLogo) {
                const id = wb.addImage({ base64: ucuLogo, extension: 'png' });
                ws.addImage(id, { tl: { col: 0.2, row: 0.1 }, ext: { width: 110, height: 110 } });
            }
            if (collegeLogo) {
                const id = wb.addImage({ base64: collegeLogo, extension: 'png' });
                ws.addImage(id, { tl: { col: 7.1, row: 0.1 }, ext: { width: 110, height: 110 } });
            }

            ws.getRow(4).height = 30;
            put(4, 1, 2, 'SEMESTER, A.Y:', { bold: true });
            put(4, 3, 5, classRecord.academicYear ?? '', { wrap: true });
            put(4, 6, 7, 'SCHEDULE (DAY - TIME):', { bold: true, wrap: true });
            put(4, 8, 8, classRecord.schedule ?? '', { wrap: true });

            put(5, 1, 2, 'COURSE CODE:', { bold: true });
            put(5, 3, 8, classRecord.courseCode ?? '');

            ws.getRow(6).height = 30;
            put(6, 1, 2, 'COURSE DESCRIPTION:', { bold: true });
            put(6, 3, 5, classRecord.courseDescription, { wrap: true });
            put(6, 6, 7, 'INSTRUCTOR:', { bold: true });
            put(6, 8, 8, instructorName, { wrap: true, underline: true });

            const headerRow = 7;
            ws.getRow(headerRow).height = 20;
            put(headerRow, 1, 1, '', { border: true });
            put(headerRow, 2, 2, 'Name of Students', { bold: true, border: true });
            ['Course', 'Prelim', 'Midterm', 'Tent. Final', 'Final', 'Remarks'].forEach((label, i) => {
                put(headerRow, 3 + i, 3 + i, label, { bold: true, align: 'center', border: true });
            });

            const gradeCell = (r: number, c: number, t: { status: 'ok' | 'inc'; value: number | null }, dropped: boolean) => {
                if (dropped) {
                    put(r, c, c, 'D', { align: 'center', border: true });
                } else if (t.status === 'inc') {
                    put(r, c, c, 'INC', { align: 'center', border: true });
                } else if (t.value === null) {
                    put(r, c, c, '—', { align: 'center', border: true });
                } else {
                    put(r, c, c, t.value, { align: 'center', border: true, numFmt: '0.00' });
                }
            };

            gradeSummary.students.forEach((s, i) => {
                const r = headerRow + 1 + i;
                const remarks = remarksOf(s);
                const dropped = !!s.isDropped;
                put(r, 1, 1, i + 1, { align: 'center', border: true });
                put(r, 2, 2, s.fullName, { border: true });
                put(r, 3, 3, courseOf(s), { align: 'center', border: true });
                gradeCell(r, 4, { status: s.prelim.status, value: s.prelim.grade }, dropped);
                gradeCell(r, 5, { status: s.midterm.status, value: s.midterm.grade }, dropped);
                gradeCell(r, 6, { status: s.finals.status, value: s.finals.grade }, dropped);
                gradeCell(r, 7, { status: s.overall.status, value: s.overall.overall }, dropped);
                ws.getCell(r, 7).font = { name: 'Arial', size: 10, bold: true };
                put(r, 8, 8, remarks, {
                    bold: true,
                    align: 'center',
                    border: true,
                    color: remarks === 'PASSED' ? 'FF000000' : remarks === 'DROPPED' ? 'FF475569' : 'FFDC2626',
                });
            });

            const summaryStart = headerRow + gradeSummary.students.length + 3;

            put(summaryStart, 1, 3, 'SUMMARY', { bold: true, border: true });
            const summaryRows: [string, number, boolean][] = [
                ['No. of Students Enrolled:', classRecord.studentCount, false],
                ['Male:', classRecord.maleCount, true],
                ['Female:', classRecord.femaleCount, true],
                ['No. of Passed:', passedCount, false],
                ['No. of Failed:', failedCount, false],
                ['No. of Dropped:', droppedCount, false],
                ['No. of Students Incomplete:', incompleteCount, false],
            ];
            summaryRows.forEach(([label, value, indented], i) => {
                const r = summaryStart + 1 + i;
                put(r, 1, 2, label, { border: true, align: indented ? 'right' : 'left' });
                put(r, 3, 3, value, { border: true, align: 'center' });
            });

            const signatories: { text: string; bold?: boolean; underline?: boolean }[] = [
                { text: 'Submitted By:' },
                { text: instructorName.toUpperCase(), bold: true, underline: true },
                { text: 'Instructor' },
                { text: '' },
                { text: 'Noted:' },
                { text: settings.programHead ?? '', bold: true, underline: true },
                { text: `Program Head, ${classRecord.course}` },
                { text: '' },
                { text: settings.collegeDean ?? '', bold: true, underline: true },
                { text: deanLabel },
                { text: '' },
                { text: settings.universityRegistrar ?? '', bold: true, underline: true },
                { text: 'University Registrar' },
                { text: '' },
                { text: settings.vpAcademicAffairs ?? '', bold: true, underline: true },
                { text: 'VP for Academic Affairs' },
            ];
            signatories.forEach((line, i) => {
                put(summaryStart + i, 5, 8, line.text, { bold: line.bold, underline: line.underline });
            });

            const buffer = await wb.xlsx.writeBuffer();
            triggerDownload(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${baseName}.xlsx`);
        } finally {
            setDownloading(false);
        }
    };

    return (
        <DashboardLayout>
            <Head title={`${classRecord.courseDescription} — Class Record`} />
            <style>{`
            @media print {
                @page {
                    size: legal portrait;
                    margin: 0.3in;
                }
                body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                table { page-break-inside: auto; }
                tr { page-break-inside: avoid; page-break-after: auto; }
                thead { display: table-header-group; }
            }
            `}</style>

            <div className="mb-6 flex items-center justify-between print:hidden">
                <Link
                    href={route('instructor.class-records.index')}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-700"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Class Records
                </Link>

                <div className="flex items-center gap-3">
                    <div ref={menuRef} className="relative">
                        <button
                            onClick={() => setMenuOpen((v) => !v)}
                            disabled={downloading}
                            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                            <Download className="h-4 w-4" />
                            {downloading ? 'Generating...' : 'Download'}
                            <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
                        </button>

                        {menuOpen && (
                            <div className="absolute top-full right-0 z-20 mt-1 w-48 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                                <button
                                    onClick={handleDownloadPdf}
                                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                                >
                                    <FileText className="h-4 w-4 text-red-500" />
                                    PDF document
                                </button>
                                <button
                                    onClick={handleDownloadXlsx}
                                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                                >
                                    <FileSpreadsheet className="h-4 w-4 text-green-600" />
                                    Excel (.xlsx)
                                </button>
                                <button
                                    onClick={handleDownloadCsv}
                                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                                >
                                    <Table className="h-4 w-4 text-slate-500" />
                                    CSV (.csv)
                                </button>
                            </div>
                        )}
                    </div>

                    <button
                        onClick={handlePrint}
                        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                    >
                        <Printer className="h-4 w-4" />
                        Print
                    </button>
                </div>
            </div>

            <div
                ref={printableRef}
                className="rounded-xl border border-slate-200 bg-white p-8 text-black print:border-none print:p-0 print:text-[10px] print:shadow-none"
            >
                <div className="flex items-center justify-center gap-6 pb-2 print:gap-4 print:pb-1">
                    <img src="/images/ucu-logo.png" alt="UCU Seal" className="h-38 w-38 object-contain print:h-20 print:w-20" />
                    <div className="text-center">
                        <h1 className="text-2xl font-bold tracking-wide uppercase print:text-xl">Urdaneta City University</h1>
                        <p className="mt-0.5 text-base print:text-[11px]">San Vicente West, Urdaneta City</p>
                        <h2 className="mt-2 text-xl font-bold uppercase print:mt-1 print:text-base">Grading Sheet</h2>
                    </div>
                    {classRecord.collegeLogo ? (
                        <img
                            src={classRecord.collegeLogo}
                            alt={`${classRecord.department ?? 'College'} Seal`}
                            className="h-28 w-28 object-contain print:h-20 print:w-20"
                        />
                    ) : (
                        <div className="h-28 w-28 print:h-20 print:w-20" aria-hidden="true" />
                    )}
                </div>

                <div className="grid grid-cols-[auto_1fr_auto_1fr] gap-x-3 gap-y-1 py-3 text-sm print:gap-y-0.5 print:py-1.5 print:text-[10px]">
                    <span className="font-bold">SEMESTER, A.Y:</span>
                    <span>{classRecord.academicYear}</span>
                    <span className="font-bold">SCHEDULE (DAY - TIME):</span>
                    <span>{classRecord.schedule}</span>

                    <span className="font-bold">COURSE CODE:</span>
                    <span className="col-span-3">{classRecord.courseCode}</span>

                    <span className="font-bold">COURSE DESCRIPTION:</span>
                    <span>{classRecord.courseDescription}</span>
                    <span className="font-bold">INSTRUCTOR:</span>
                    <span className="underline">{instructorName}</span>
                </div>

                <table className="mt-0 w-full border-collapse border border-black text-sm print:text-[10px]">
                    <thead>
                        <tr className="text-center font-bold">
                            <th className="w-[5%] border border-black px-2 py-1 print:px-1 print:py-0.5">No.</th>
                            <th className="w-[25%] border border-black px-2 py-1 text-left print:px-1 print:py-0.5">Name of Students</th>
                            <th className="w-[8%] border border-black px-2 py-1 print:px-1 print:py-0.5">Program</th>
                            <th className="w-[10%] border border-black px-2 py-1 print:px-1 print:py-0.5">Prelim</th>
                            <th className="w-[10%] border border-black px-2 py-1 print:px-1 print:py-0.5">Midterm</th>
                            <th className="w-[10%] border border-black px-2 py-1 print:px-1 print:py-0.5">Tent. Final</th>
                            <th className="w-[10%] border border-black px-2 py-1 print:px-1 print:py-0.5">Final</th>
                            <th className="w-[12%] border border-black px-2 py-1 print:px-1 print:py-0.5">Remarks</th>
                        </tr>
                    </thead>
                    <tbody>
                        {gradeSummary.students.map((s, i) => (
                            <tr key={s.enrollmentId}>
                                <td className="border border-black px-2 py-1 text-center print:px-1 print:py-0.5">{i + 1}</td>
                                <td className="border border-black px-2 py-1 print:px-1 print:py-0.5">{s.fullName}</td>
                                <td className="border border-black px-2 py-1 text-center print:px-1 print:py-0.5">{courseOf(s)}</td>
                                <td className="border border-black px-2 py-1 text-center print:px-1 print:py-0.5">{termText(s, s.prelim)}</td>
                                <td className="border border-black px-2 py-1 text-center print:px-1 print:py-0.5">{termText(s, s.midterm)}</td>
                                <td className="border border-black px-2 py-1 text-center print:px-1 print:py-0.5">{termText(s, s.finals)}</td>
                                <td className="border border-black px-2 py-1 text-center font-semibold print:px-1 print:py-0.5">
                                    {overallText(s)}
                                </td>
                                <td
                                    className={`border border-black px-2 py-1 text-center font-bold print:px-1 print:py-0.5 ${remarksClass(remarksOf(s))}`}
                                >
                                    {remarksOf(s)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                <div className="mt-8 grid grid-cols-2 gap-8 text-sm print:mt-3 print:gap-4 print:text-[10px]">
                    <table className="h-fit w-full border-collapse border border-black">
                        <tbody>
                            <tr>
                                <td colSpan={2} className="border border-black px-2 py-1 font-bold print:px-1 print:py-0.5">
                                    SUMMARY
                                </td>
                            </tr>
                            <tr>
                                <td className="border border-black px-2 py-1 print:px-1 print:py-0.5">No. of Students Enrolled:</td>
                                <td className="border border-black px-2 py-1 print:px-1 print:py-0.5">{classRecord.studentCount}</td>
                            </tr>
                            <tr>
                                <td className="border border-black px-2 py-1 pr-6 text-right print:px-1 print:py-0.5">Male:</td>
                                <td className="border border-black px-2 py-1 print:px-1 print:py-0.5">{classRecord.maleCount}</td>
                            </tr>
                            <tr>
                                <td className="border border-black px-2 py-1 pr-6 text-right print:px-1 print:py-0.5">Female:</td>
                                <td className="border border-black px-2 py-1 print:px-1 print:py-0.5">{classRecord.femaleCount}</td>
                            </tr>
                            <tr>
                                <td className="border border-black px-2 py-1 print:px-1 print:py-0.5">No. of Passed:</td>
                                <td className="border border-black px-2 py-1 print:px-1 print:py-0.5">{passedCount}</td>
                            </tr>
                            <tr>
                                <td className="border border-black px-2 py-1 print:px-1 print:py-0.5">No. of Failed:</td>
                                <td className="border border-black px-2 py-1 print:px-1 print:py-0.5">{failedCount}</td>
                            </tr>
                            <tr>
                                <td className="border border-black px-2 py-1 print:px-1 print:py-0.5">No. of Dropped:</td>
                                <td className="border border-black px-2 py-1 print:px-1 print:py-0.5">{droppedCount}</td>
                            </tr>
                            <tr>
                                <td className="border border-black px-2 py-1 print:px-1 print:py-0.5">No. of Students Incomplete:</td>
                                <td className="border border-black px-2 py-1 print:px-1 print:py-0.5">{incompleteCount}</td>
                            </tr>
                        </tbody>
                    </table>

                    <div className="space-y-1 print:space-y-0">
                        <p>Submitted By:</p>
                        <p className="mt-4 font-semibold underline print:mt-2">{instructorName.toUpperCase()}</p>
                        <p>Instructor</p>

                        <p className="mt-6 print:mt-3">Noted:</p>

                        <p className="mt-4 font-semibold underline print:mt-2">{settings.programHead ?? '\u00A0'}</p>
                        <p>Program Head, {classRecord.course}</p>

                        <p className="mt-6 font-semibold underline print:mt-3">{settings.collegeDean ?? '\u00A0'}</p>
                        <p>{deanLabel}</p>

                        <p className="mt-10 font-semibold underline print:mt-4">{settings.universityRegistrar || '\u00A0'}</p>
                        <p>University Registrar</p>

                        <p className="mt-6 font-semibold underline print:mt-3">{settings.vpAcademicAffairs || '\u00A0'}</p>
                        <p>VP for Academic Affairs</p>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
}