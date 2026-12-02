import citeLogoUrl from '@/assets/cite-logo.png';
import ucuLogoUrl from '@/assets/ucu-logo.png';

const TEMPLATE_COLUMNS = [
    { key: 'student_number', width: 20 },
    { key: 'full_name', width: 44 },
    { key: 'gender', width: 14 },
    { key: 'year_level', width: 14 },
    { key: 'course', width: 16 },
];

const UCU_LOGO_BOX = { width: 110, height: 88 };
const CITE_LOGO_BOX = { width: 88, height: 88 };
const TEMPLATE_HEADER_ROW = 6;
const TEMPLATE_DATA_ROWS = 60;
const EMU_PER_PX = 9525;

function saveBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

async function loadImageBuffer(url: string): Promise<ArrayBuffer | null> {
    try {
        const res = await fetch(url);
        if (!res.ok) return null;
        return await res.arrayBuffer();
    } catch {
        return null;
    }
}

export function downloadStudentCsvTemplate() {
    const header = TEMPLATE_COLUMNS.map((c) => c.key).join(',');
    saveBlob(new Blob(['\uFEFF' + header + '\r\n'], { type: 'text/csv;charset=utf-8;' }), 'import-students-template-cite-gms.csv');
}

export async function downloadStudentXlsxTemplate() {
    const mod: any = await import('exceljs');
    const ExcelJS = mod.default ?? mod;

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Students', {
        pageSetup: { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });

    const lastCol = TEMPLATE_COLUMNS.length;
    const border = { style: 'thin', color: { argb: 'FF94A3B8' } } as const;
    const allBorders = { top: border, left: border, bottom: border, right: border };

    TEMPLATE_COLUMNS.forEach((c, i) => {
        ws.getColumn(i + 1).width = c.width;
    });

    const banner = (row: number, text: string, size: number, bold: boolean, height: number) => {
        ws.mergeCells(row, 1, row, lastCol);
        const cell = ws.getCell(row, 1);
        cell.value = text;
        cell.font = { name: 'Arial', size, bold };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        ws.getRow(row).height = height;
    };

    banner(1, 'URDANETA CITY UNIVERSITY', 16, true, 28);
    banner(2, 'San Vicente West, Urdaneta City', 11, false, 20);
    banner(3, 'IMPORT STUDENT TEMPLATE', 14, true, 28);

    ws.getRow(4).height = 8;
    for (let c = 1; c <= lastCol; c++) {
        ws.getCell(4, c).border = { bottom: { style: 'medium', color: { argb: 'FF0F172A' } } };
    }

    ws.mergeCells(5, 1, 5, lastCol);
    const note = ws.getCell(5, 1);
    note.value =
        'Enter one student per row under the headings. Do not rename or move the headings. student_number: 8 digits. full_name: Last Name, First Name M.I. - middle INITIAL only, never the full middle name (e.g. Dela Cruz, Juan P.). gender: male or female. . course: e.g. BSIT. Names are auto-capitalized on import.';
    note.font = { name: 'Arial', size: 9, italic: true, color: { argb: 'FF475569' } };
    note.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
    ws.getRow(5).height = 48;

    const headerRow = ws.getRow(TEMPLATE_HEADER_ROW);
    headerRow.height = 24;
    TEMPLATE_COLUMNS.forEach((c, i) => {
        const cell = headerRow.getCell(i + 1);
        cell.value = c.key;
        cell.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.border = allBorders;
    });

    for (let r = TEMPLATE_HEADER_ROW + 1; r <= TEMPLATE_HEADER_ROW + TEMPLATE_DATA_ROWS; r++) {
        ws.getRow(r).height = 20;

        TEMPLATE_COLUMNS.forEach((c, i) => {
            const cell = ws.getCell(r, i + 1);
            cell.font = { name: 'Arial', size: 11 };
            cell.border = allBorders;
            cell.alignment = { horizontal: c.key === 'full_name' ? 'left' : 'center', vertical: 'middle' };
            if (c.key === 'student_number') cell.numFmt = '@';
        });

        ws.getCell(r, 2).dataValidation = {
            type: 'custom',
            allowBlank: true,
            formulae: [`AND(LEN(TRIM(B${r}))>=3,RIGHT(TRIM(B${r}),1)=".",MID(TRIM(B${r}),LEN(TRIM(B${r}))-2,1)=" ")`],
            showInputMessage: true,
            promptTitle: 'Student name',
            prompt: 'Format: Last Name, First Name M.I.\nMiddle initial only.\nExample: Dela Cruz, Juan P.',
            showErrorMessage: true,
            errorStyle: 'stop',
            errorTitle: 'Middle initial only',
            error: 'End the name with the middle INITIAL and a period, not the full middle name.\nExample: Dela Cruz, Juan P.',
        };

        ws.getCell(r, 3).dataValidation = {
            type: 'list',
            allowBlank: true,
            formulae: ['"male,female"'],
            showErrorMessage: true,
            errorTitle: 'Invalid gender',
            error: 'Choose male or female.',
        };

        ws.getCell(r, 4).dataValidation = {
            type: 'whole',
            operator: 'between',
            allowBlank: true,
            formulae: [1, 5],
            showErrorMessage: true,
            errorTitle: 'Invalid year level',
            error: 'Enter a number from 1 to 5.',
        };
    }

    ws.views = [{ state: 'frozen', ySplit: TEMPLATE_HEADER_ROW }];

    const [ucuLogo, citeLogo] = await Promise.all([loadImageBuffer(ucuLogoUrl), loadImageBuffer(citeLogoUrl)]);

    const columnPx = TEMPLATE_COLUMNS.map((c) => Math.round(c.width * 7 + 5));
    const totalPx = columnPx.reduce((sum, w) => sum + w, 0);
    const center = totalPx / 2;

    const anchorAt = (xPx: number, yPx: number) => {
        let acc = 0;
        let col = columnPx.length - 1;
        let offset = 0;

        for (let i = 0; i < columnPx.length; i++) {
            if (xPx < acc + columnPx[i]) {
                col = i;
                offset = xPx - acc;
                break;
            }
            acc += columnPx[i];
        }

        return {
            nativeCol: col,
            nativeColOff: Math.round(Math.max(0, offset) * EMU_PER_PX),
            nativeRow: 0,
            nativeRowOff: Math.round(Math.max(0, yPx) * EMU_PER_PX),
        };
    };

    const fitSize = (buffer: ArrayBuffer, maxW: number, maxH: number) => {
        const view = new DataView(buffer);
        const isPng = view.byteLength > 24 && view.getUint32(0) === 0x89504e47;
        const w = isPng ? view.getUint32(16) : 1;
        const h = isPng ? view.getUint32(20) : 1;
        const scale = Math.min(maxW / w, maxH / h);

        return { width: Math.round(w * scale), height: Math.round(h * scale) };
    };

    const bannerHeightPx = Math.round(((28 + 20 + 28) * 96) / 72);
    const topOffset = (heightPx: number) => Math.max(0, (bannerHeightPx - heightPx) / 2);

    const titleHalfWidth = 165;
    const logoGap = 24;

    if (ucuLogo) {
        const size = fitSize(ucuLogo, UCU_LOGO_BOX.width, UCU_LOGO_BOX.height);
        const left = center - titleHalfWidth - logoGap - size.width;
        const id = wb.addImage({ buffer: ucuLogo, extension: 'png' });
        ws.addImage(id, { tl: anchorAt(left, topOffset(size.height)), ext: size });
    }

    if (citeLogo) {
        const size = fitSize(citeLogo, CITE_LOGO_BOX.width, CITE_LOGO_BOX.height);
        const left = center + titleHalfWidth + logoGap;
        const id = wb.addImage({ buffer: citeLogo, extension: 'png' });
        ws.addImage(id, { tl: anchorAt(left, topOffset(size.height)), ext: size });
    }

    const buffer = await wb.xlsx.writeBuffer();

    saveBlob(
        new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
        'import-students-template-cite-gms.xlsx',
    );
}

export const downloadCsvTemplate = downloadStudentCsvTemplate;
export const downloadXlsxTemplate = downloadStudentXlsxTemplate;