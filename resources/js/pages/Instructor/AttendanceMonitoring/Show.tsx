import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import { useRef, useState } from 'react';
import DashboardLayout from '../../../layouts/dashboard-layout';

interface AttendanceItem {
    id: number;
    name: string;
}

interface StudentAttendanceRow {
    enrollmentId: number;
    studentNumber: string | null;
    fullName: string;
    attendance: Record<string, Record<string, string | null>>;
}

interface Props {
    classRecord: {
        id: number;
        courseCode: string | null;
        subject: string;
        section: string;
        academicYear: string | null;
        schedule: string | null;
        instructor: string;
        department?: string | null;
        collegeLogo?: string | null;
    };
    periods: string[];
    periodItems: Record<string, AttendanceItem[]>;
    students: StudentAttendanceRow[];
}

const PERIOD_LABELS: Record<string, string> = {
    prelim: 'PRELIM',
    midterm: 'MIDTERM',
    finals: 'FINALS',
};

const MIN_COLUMNS_PER_PERIOD = 10;

function formatDate(raw: string): string {
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
        const parsed = new Date(raw);
        if (!Number.isNaN(parsed.getTime())) {
            return `${parsed.getMonth() + 1}/${parsed.getDate()}/${parsed.getFullYear()}`;
        }
    }
    return raw || '—';
}

function getPeriodColumns(items: AttendanceItem[]): (AttendanceItem | null)[] {
    const columns: (AttendanceItem | null)[] = [...items];
    while (columns.length < MIN_COLUMNS_PER_PERIOD) {
        columns.push(null);
    }
    return columns;
}

export default function AttendanceMonitoringShow({ classRecord, periods, periodItems, students }: Props) {
    const sheetRef = useRef<HTMLDivElement>(null);
    const [downloading, setDownloading] = useState(false);

    const collegeLogo = classRecord.collegeLogo ?? '/images/cite_logo.png';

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
        if (!sheetRef.current || downloading) return;
        setDownloading(true);
        try {
            const html2canvas = (await import('html2canvas-pro')).default;
            const { jsPDF } = await import('jspdf');

            const el = sheetRef.current;

            await waitForImages(el);
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

            const canvas = await html2canvas(el, {
                scale: 2,
                useCORS: true,
                backgroundColor: '#ffffff',
                windowWidth: el.scrollWidth,
            });

            const imgData = canvas.toDataURL('image/jpeg', 0.98);

            const captureScale = 2;
            const pageWidth = canvas.width / captureScale;
            const pageHeight = canvas.height / captureScale;

            const pdf = new jsPDF({
                unit: 'px',
                format: [pageWidth, pageHeight],
                orientation: pageWidth >= pageHeight ? 'landscape' : 'portrait',
            });

            pdf.addImage(imgData, 'JPEG', 0, 0, pageWidth, pageHeight);

            const filename = `attendance-monitoring-${classRecord.courseCode ?? classRecord.subject}`.replace(/\s+/g, '-').toLowerCase();
            pdf.save(`${filename}.pdf`);
        } catch (error) {
            console.error('Download PDF failed:', error);
            alert('Could not generate the PDF. Check the browser console for the error details.');
        } finally {
            setDownloading(false);
        }
    };

    return (
        <DashboardLayout>
            <Head title={`Attendance Monitoring — ${classRecord.subject}`} />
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

            <div className="mb-4 flex items-center justify-between print:hidden">
                <Link
                    href={route('instructor.attendance-monitoring.index', classRecord.id)}
                    className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Courses
                </Link>

                <div className="flex items-center gap-3">
                    <button
                        onClick={handleDownloadPdf}
                        disabled={downloading}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    >
                        <Download className="h-4 w-4" />
                        {downloading ? 'Generating...' : 'Download PDF'}
                    </button>
                    <button
                        onClick={handlePrint}
                        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                    >
                        <Printer className="h-4 w-4" />
                        Print
                    </button>
                </div>
            </div>

            <div ref={sheetRef} className="overflow-x-auto rounded-lg border border-black bg-white p-4 print:border-0 print:p-0 print:shadow-none">
                <div className="flex items-center justify-center gap-6 pb-2 print:gap-4 print:pb-1">
                    <img src="/images/ucu-logo.png" alt="UCU" className="h-38 w-38 shrink-0 object-contain print:h-20 print:w-20" />
                    <div className="text-center">
                        <h1 className="text-2xl font-bold tracking-wide text-black uppercase print:text-xl">Urdaneta City University</h1>
                        <p className="mt-0.5 text-base text-black print:text-[11px]">San Vicente West, Urdaneta City</p>
                        <h2 className="mt-2 text-xl font-bold tracking-wide text-black uppercase print:mt-1 print:text-base">
                            Attendance Monitoring Sheet
                        </h2>
                    </div>
                    <img src={collegeLogo} alt="College Seal" className="h-28 w-28 shrink-0 object-contain print:h-20 print:w-20" />
                </div>

                <div className="mb-3 grid grid-cols-[auto_1fr_auto_1fr] gap-x-3 gap-y-1 py-3 text-sm text-black print:mb-1 print:gap-y-0.5 print:py-1.5 print:text-[10px]">
                    <span className="font-bold">SEMESTER, A.Y:</span>
                    <span>{classRecord.academicYear}</span>
                    <span className="font-bold">SCHEDULE (DAY - TIME):</span>
                    <span>{classRecord.schedule}</span>

                    <span className="font-bold print:hidden">COURSE CODE:</span>
                    <span className="col-span-3 print:hidden">{classRecord.courseCode}</span>

                    <span className="font-bold print:hidden">COURSE DESCRIPTION:</span>
                    <span className="print:hidden">{classRecord.subject}</span>
                    <span className="font-bold print:col-start-3">INSTRUCTOR:</span>
                    <span>{classRecord.instructor}</span>
                </div>

                <table className="w-full border-collapse border-2 border-black text-xs print:text-[10px]">
                    <thead>
                        <tr>
                            <th
                                rowSpan={2}
                                className="w-10 border border-black bg-slate-100 px-2 py-1 text-center align-middle font-bold text-black print:px-1 print:py-0.5"
                            >
                                NO.
                            </th>
                            <th
                                rowSpan={2}
                                className="w-56 border border-r-2 border-black border-r-black bg-slate-100 px-2 py-1 text-left align-middle font-bold text-black print:px-1 print:py-0.5"
                            >
                                NAME
                            </th>
                            {periods.map((period) => {
                                const columns = getPeriodColumns(periodItems[period] ?? []);
                                return (
                                    <th
                                        key={period}
                                        colSpan={columns.length}
                                        className="border border-b-2 border-l-2 border-black border-b-black border-l-black bg-slate-200 px-2 py-1 text-center font-bold text-black print:px-1 print:py-0.5"
                                    >
                                        {PERIOD_LABELS[period] ?? period.toUpperCase()}
                                    </th>
                                );
                            })}
                        </tr>
                        <tr>
                            {periods.map((period) => {
                                const columns = getPeriodColumns(periodItems[period] ?? []);
                                return columns.map((item, colIndex) => {
                                    const sectionStart = colIndex === 0 ? 'border-l-2 border-l-black' : '';
                                    if (!item) {
                                        return (
                                            <th
                                                key={`${period}-blank-${colIndex}`}
                                                className={`w-10 border border-b-2 border-black border-b-black bg-slate-100 ${sectionStart}`}
                                            />
                                        );
                                    }
                                    return (
                                        <th
                                            key={item.id}
                                            className={`w-10 border border-b-2 border-black border-b-black bg-slate-100 text-center text-xs font-semibold text-black ${sectionStart}`}
                                        >
                                            <div className="relative h-20">
                                                <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90 whitespace-nowrap">
                                                    {formatDate(item.name)}
                                                </span>
                                            </div>
                                        </th>
                                    );
                                });
                            })}
                        </tr>
                    </thead>

                    <tbody>
                        {students.map((row, index) => (
                            <tr key={row.enrollmentId} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                <td className="border border-black px-2 py-1 text-center text-slate-600 print:px-1 print:py-0.5">{index + 1}</td>
                                <td className="border border-r-2 border-black border-r-black px-2 py-1 font-medium whitespace-nowrap text-black print:px-1 print:py-0.5">
                                    {row.fullName}
                                </td>
                                {periods.map((period) => {
                                    const columns = getPeriodColumns(periodItems[period] ?? []);
                                    return columns.map((item, colIndex) => {
                                        const sectionStart = colIndex === 0 ? 'border-l-2 border-l-black' : '';
                                        if (!item) {
                                            return (
                                                <td
                                                    key={`${period}-blank-${colIndex}`}
                                                    className={`border border-black px-1 py-1 print:px-1 print:py-0.5 ${sectionStart}`}
                                                />
                                            );
                                        }
                                        const code = row.attendance[period]?.[String(item.id)] ?? null;
                                        return (
                                            <td
                                                key={item.id}
                                                className={`border border-black px-1 py-1 text-center font-semibold text-black print:px-1 print:py-0.5 ${sectionStart}`}
                                            >
                                                {code ?? ''}
                                            </td>
                                        );
                                    });
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </DashboardLayout>
    );
}
