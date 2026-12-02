import { router } from "@inertiajs/react";
import { ChevronLeft, ChevronRight, MoreHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import DroppedBadge from "@/components/DroppedBadge";
import { fmtNullable, fmtTerm } from "./formatters";
import { StudentGradeRow } from "./types";

export interface GradeDetail {
    label: string;
    items: { label: string; weight: number; value: string }[];
    total: string;
}

interface Props {
    classRecordId: number;
    row: StudentGradeRow;
    detail?: GradeDetail;
    rows?: StudentGradeRow[];
    getDetail?: (row: StudentGradeRow) => GradeDetail | undefined;
}

const sentenceCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

const remarkClass = (remarks: string) => {
    if (remarks === "PASSED") return "text-slate-900";
    if (remarks === "DROPPED") return "text-slate-500";
    return "text-red-600";
};

export default function StudentActionsMenu({ classRecordId, row, detail, rows, getDetail }: Props) {
    const [open, setOpen] = useState(false);
    const [viewOpen, setViewOpen] = useState(false);
    const [viewId, setViewId] = useState(row.enrollmentId);
    const [pos, setPos] = useState({ top: 0, left: 0 });
    const buttonRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const bodyRef = useRef<HTMLDivElement>(null);

    const list = rows && rows.length > 0 ? rows : [row];
    const foundIndex = list.findIndex((r) => r.enrollmentId === viewId);
    const index = foundIndex >= 0 ? foundIndex : 0;
    const current = list[index] ?? row;
    const prev = index > 0 ? list[index - 1] : null;
    const next = index < list.length - 1 ? list[index + 1] : null;
    const currentDetail = current.enrollmentId === row.enrollmentId ? detail : getDetail?.(current);

    useEffect(() => {
        if (!open) return;

        const close = () => setOpen(false);
        const onMouseDown = (e: MouseEvent) => {
            const target = e.target as Node;
            if (menuRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
            close();
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") close();
        };

        document.addEventListener("mousedown", onMouseDown);
        document.addEventListener("keydown", onKeyDown);
        window.addEventListener("scroll", close, true);
        window.addEventListener("resize", close);
        return () => {
            document.removeEventListener("mousedown", onMouseDown);
            document.removeEventListener("keydown", onKeyDown);
            window.removeEventListener("scroll", close, true);
            window.removeEventListener("resize", close);
        };
    }, [open]);

    useEffect(() => {
        if (!viewOpen) return;

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setViewOpen(false);
            if (e.key === "ArrowLeft" && prev) setViewId(prev.enrollmentId);
            if (e.key === "ArrowRight" && next) setViewId(next.enrollmentId);
        };

        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [viewOpen, prev, next]);

    useEffect(() => {
        if (viewOpen) bodyRef.current?.scrollTo({ top: 0 });
    }, [viewId, viewOpen]);

    const toggleMenu = () => {
        if (!open && buttonRef.current) {
            const rect = buttonRef.current.getBoundingClientRect();
            const left = Math.min(rect.left, window.innerWidth - 184);
            setPos({ top: rect.bottom + 4, left: Math.max(8, left) });
        }
        setOpen((v) => !v);
    };

    const handleView = () => {
        setOpen(false);
        setViewId(row.enrollmentId);
        setViewOpen(true);
    };

    const handleDropToggle = () => {
        setOpen(false);

        const dropping = !row.isDropped;
        const message = dropping
            ? `Drop ${row.fullName}? Their grades will no longer count.`
            : `Restore ${row.fullName}?`;

        if (!window.confirm(message)) return;

        const routeName = dropping
            ? "instructor.classes.enrollments.drop"
            : "instructor.classes.enrollments.restore";

        router.patch(
            route(routeName, [classRecordId, row.enrollmentId]),
            {},
            {
                preserveScroll: true,
                preserveState: true,
                onError: (errors) =>
                    alert(Object.values(errors)[0] ?? "Could not update the student. Please try again."),
            },
        );
    };

    const remarksKey = current.isDropped ? "DROPPED" : current.remarks.toUpperCase();
    const finalGrade = current.isDropped
        ? current.overall.status === "inc"
            ? "Dropped"
            : fmtNullable(current.overall.overall)
        : current.overall.status === "inc"
          ? "INC"
          : fmtNullable(current.overall.overall);
    const termText = (term: typeof current.prelim) =>
        current.isDropped && term.status === "inc" ? "Dropped" : fmtTerm(term);

    const navButton =
        "flex min-w-0 flex-1 flex-col rounded-md border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500";

    return (
        <>
            <button
                ref={buttonRef}
                type="button"
                onClick={toggleMenu}
                aria-label={`Options for ${row.fullName}`}
                aria-haspopup="menu"
                aria-expanded={open}
                className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
            >
                <MoreHorizontal className="h-4 w-4" />
            </button>

            {open &&
                createPortal(
                    <div
                        ref={menuRef}
                        role="menu"
                        style={{ position: "fixed", top: pos.top, left: pos.left }}
                        className="z-50 w-44 rounded-md border border-slate-200 bg-white py-1 shadow-md"
                    >
                        <button
                            type="button"
                            role="menuitem"
                            onClick={handleView}
                            className="block w-full px-3 py-2 text-left text-sm text-slate-900 hover:bg-slate-50"
                        >
                            View grades
                        </button>
                        <button
                            type="button"
                            role="menuitem"
                            onClick={handleDropToggle}
                            className={`block w-full px-3 py-2 text-left text-sm hover:bg-slate-50 ${
                                row.isDropped ? "text-slate-900" : "text-red-600"
                            }`}
                        >
                            {row.isDropped ? "Restore student" : "Drop student"}
                        </button>
                    </div>,
                    document.body,
                )}

            {viewOpen &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900 px-4"
                        onMouseDown={(e) => {
                            if (e.target === e.currentTarget) setViewOpen(false);
                        }}
                    >
                        <div
                            role="dialog"
                            aria-modal="true"
                            aria-label={`Grades for ${current.fullName}`}
                            className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-lg border border-slate-300 bg-white text-slate-900 shadow-2xl [color-scheme:light]"
                        >
                            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
                                <div className="min-w-0">
                                    <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold text-slate-900">
                                        {current.fullName}
                                        {current.isDropped && <DroppedBadge />}
                                    </h2>
                                    <p className="mt-0.5 text-sm text-slate-500">
                                        {list.length > 1 ? `Student ${index + 1} of ${list.length}` : "Grades for this student"}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setViewOpen(false)}
                                    aria-label="Close"
                                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
                                >
                                    <X className="h-5 w-5" />
                                </button>
                            </div>

                            <div ref={bodyRef} className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-4">
                                {currentDetail && (
                                    <section>
                                        <h3 className="mb-2 text-sm font-medium text-slate-900">{currentDetail.label} breakdown</h3>
                                        <table className="w-full border-collapse text-sm tabular-nums">
                                            <thead>
                                                <tr className="border-b border-slate-300 text-slate-500">
                                                    <th className="py-1.5 text-left font-medium">Component</th>
                                                    <th className="w-20 py-1.5 text-right font-medium">Weight</th>
                                                    <th className="w-28 py-1.5 text-right font-medium">Contribution</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {currentDetail.items.map((item) => (
                                                    <tr key={item.label} className="border-b border-slate-100">
                                                        <td className="py-1.5 text-slate-900">{item.label}</td>
                                                        <td className="py-1.5 text-right text-slate-500">{item.weight}%</td>
                                                        <td
                                                            className={`py-1.5 text-right ${
                                                                item.value === "No exam" ? "text-red-600" : "text-slate-900"
                                                            }`}
                                                        >
                                                            {item.value}
                                                        </td>
                                                    </tr>
                                                ))}
                                                <tr>
                                                    <td className="py-2 font-semibold text-slate-900" colSpan={2}>
                                                        {currentDetail.label} grade
                                                    </td>
                                                    <td className="py-2 text-right font-semibold text-slate-900">{currentDetail.total}</td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </section>
                                )}

                                <section>
                                    <h3 className="mb-2 text-sm font-medium text-slate-900">Term grades</h3>
                                    <table className="w-full border-collapse text-sm tabular-nums">
                                        <tbody>
                                            <tr className="border-b border-slate-100">
                                                <td className="py-1.5 text-slate-900">Prelim</td>
                                                <td className="py-1.5 text-right text-slate-900">{termText(current.prelim)}</td>
                                            </tr>
                                            <tr className="border-b border-slate-100">
                                                <td className="py-1.5 text-slate-900">Midterm</td>
                                                <td className="py-1.5 text-right text-slate-900">{termText(current.midterm)}</td>
                                            </tr>
                                            <tr className="border-b border-slate-300">
                                                <td className="py-1.5 text-slate-900">Finals</td>
                                                <td className="py-1.5 text-right text-slate-900">{termText(current.finals)}</td>
                                            </tr>
                                            <tr className="border-b border-slate-100">
                                                <td className="py-2 font-semibold text-slate-900">Final grade</td>
                                                <td className="py-2 text-right font-semibold text-slate-900">{finalGrade}</td>
                                            </tr>
                                            <tr>
                                                <td className="py-2 font-semibold text-slate-900">Remarks</td>
                                                <td className={`py-2 text-right font-semibold ${remarkClass(remarksKey)}`}>
                                                    {sentenceCase(remarksKey)}
                                                </td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </section>
                            </div>

                            {list.length > 1 && (
                                <div className="flex items-stretch gap-3 border-t border-slate-200 px-5 py-3">
                                    {prev ? (
                                        <button
                                            type="button"
                                            onClick={() => setViewId(prev.enrollmentId)}
                                            aria-label={`Previous student: ${prev.fullName}`}
                                            className={`${navButton} items-start text-left`}
                                        >
                                            <span className="flex items-center gap-1 text-xs text-slate-500">
                                                <ChevronLeft className="h-3.5 w-3.5" />
                                                Previous
                                            </span>
                                            <span className="w-full truncate text-sm font-medium text-slate-900">{prev.fullName}</span>
                                        </button>
                                    ) : (
                                        <div className="flex-1" />
                                    )}

                                    {next ? (
                                        <button
                                            type="button"
                                            onClick={() => setViewId(next.enrollmentId)}
                                            aria-label={`Next student: ${next.fullName}`}
                                            className={`${navButton} items-end text-right`}
                                        >
                                            <span className="flex items-center gap-1 text-xs text-slate-500">
                                                Next
                                                <ChevronRight className="h-3.5 w-3.5" />
                                            </span>
                                            <span className="w-full truncate text-sm font-medium text-slate-900">{next.fullName}</span>
                                        </button>
                                    ) : (
                                        <div className="flex-1" />
                                    )}
                                </div>
                            )}
                        </div>
                    </div>,
                    document.body,
                )}
        </>
    );
}