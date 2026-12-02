import citeLogoUrl from '@/assets/cite-logo.png';
import ucuLogoUrl from '@/assets/ucu-logo.png';

const TEMPLATE_COLUMNS = [
    { key: 'faculty_id', width: 18 },
    { key: 'full_name', width: 48 },
    { key: 'department', width: 16 },
    { key: 'email', width: 36 },
];

const UCU_LOGO_BOX = { width: 110, height: 88 };
const CITE_LOGO_BOX = { width: 88, height: 88 };

const TEMPLATE_HEADER_ROW = 6;
const TEMPLATE_DATA_ROWS = 40;

const EMU_PER_PX = 9525;

const ROMAN_SUFFIX = /^(i{1,3}|iv|v|vi{0,3}|ix|x)$/i;
const EXTENSION_TOKEN = /^(jr\.?|sr\.?|ii|iii|iv|vi|vii|viii|ix)$/i;
const INITIAL_TOKEN = /^[a-z\u00e0-\u00ff]\.?$/i;

export function toProperName(value: string | null | undefined): string {
    return (value ?? '')
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase()
        .replace(/(^|[\s\-'’.])([a-z\u00e0-\u00ff])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

export function toMiddleInitial(value: string | null | undefined): string {
    const letter = (value ?? '').replace(/[^a-zA-Z\u00e0-\u00ff]/g, '').charAt(0);
    return letter ? letter.toUpperCase() + '.' : '';
}

export function toExtensionName(value: string | null | undefined): string {
    const raw = (value ?? '').trim().replace(/\.+$/, '');
    if (!raw) return '';
    if (ROMAN_SUFFIX.test(raw)) return raw.toUpperCase();
    return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase() + '.';
}

export interface SplitFacultyName {
    given_name: string;
    middle_initial: string;
    last_name: string;
    extension_name: string;
    valid: boolean;
}

export function splitFacultyName(value: string | null | undefined): SplitFacultyName {
    const raw = (value ?? '').trim().replace(/\s+/g, ' ');
    const empty = { given_name: '', middle_initial: '', last_name: '', extension_name: '', valid: false };

    const commaAt = raw.indexOf(',');
    if (!raw || commaAt === -1) return empty;

    const last = raw.slice(0, commaAt).trim();
    const tokens = raw
        .slice(commaAt + 1)
        .replace(/,/g, ' ')
        .split(' ')
        .filter(Boolean);

    let extension = '';
    let initial = '';

    if (tokens.length > 1 && EXTENSION_TOKEN.test(tokens[tokens.length - 1])) {
        extension = tokens.pop() as string;
    }

    if (tokens.length > 1 && INITIAL_TOKEN.test(tokens[tokens.length - 1])) {
        initial = tokens.pop() as string;
    }

    const given = tokens.join(' ');

    return {
        given_name: toProperName(given),
        middle_initial: toMiddleInitial(initial),
        last_name: toProperName(last),
        extension_name: toExtensionName(extension),
        valid: last !== '' && given !== '',
    };
}

export function normalizeFacultyRow<T extends Record<string, any>>(row: T) {
    const { valid, ...parts } = splitFacultyName(row.full_name);

    return {
        ...row,
        ...parts,
        faculty_id: String(row.faculty_id ?? '').trim(),
        email: String(row.email ?? '').trim().toLowerCase(),
    };
}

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

export function downloadFacultyCsvTemplate() {
    const header = TEMPLATE_COLUMNS.map((c) => c.key).join(',');
    saveBlob(new Blob(['\uFEFF' + header + '\r\n'], { type: 'text/csv;charset=utf-8;' }), 'import-faculty-template-cite-gms.csv');
}

export async function downloadFacultyXlsxTemplate() {
    const mod: any = await import('exceljs');
    const ExcelJS = mod.default ?? mod;

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Faculty', {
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
    banner(3, 'IMPORT FACULTY TEMPLATE', 14, true, 28);

    ws.getRow(4).height = 8;
    for (let c = 1; c <= lastCol; c++) {
        ws.getCell(4, c).border = { bottom: { style: 'medium', color: { argb: 'FF0F172A' } } };
    }

    ws.mergeCells(5, 1, 5, lastCol);
    const note = ws.getCell(5, 1);
    note.value =
        'Enter one instructor per row under the headings. Do not rename or move the headings. Faculty ID and email must be unique. full_name format: Last Name, Given Name M.I. Extension (e.g. Dela Cruz, Juan P. Jr.). Leave out the M.I. or extension if there is none. The name is split and auto-capitalized on import. department must be BSIT or BLIS. The email is the login email; the temporary password is sent to it.';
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

    const leftAligned = ['full_name', 'email'];

    const hintOnly = (promptTitle: string, prompt: string) => ({
        type: 'textLength' as const,
        operator: 'greaterThanOrEqual' as const,
        allowBlank: true,
        formulae: [0],
        showErrorMessage: false,
        showInputMessage: true,
        promptTitle,
        prompt,
    });

    for (let r = TEMPLATE_HEADER_ROW + 1; r <= TEMPLATE_HEADER_ROW + TEMPLATE_DATA_ROWS; r++) {
        ws.getRow(r).height = 20;

        TEMPLATE_COLUMNS.forEach((c, i) => {
            const cell = ws.getCell(r, i + 1);
            cell.font = { name: 'Arial', size: 11 };
            cell.border = allBorders;
            cell.alignment = { horizontal: leftAligned.includes(c.key) ? 'left' : 'center', vertical: 'middle' };
            if (c.key === 'faculty_id') cell.numFmt = '@';
        });

        ws.getCell(r, 1).dataValidation = hintOnly('Faculty ID', 'Must be unique.\nExample: 1111111');

        ws.getCell(r, 2).dataValidation = {
            type: 'custom',
            allowBlank: true,
            formulae: [`ISNUMBER(FIND(",",B${r}))`],
            showErrorMessage: true,
            errorStyle: 'warning',
            errorTitle: 'Check the name format',
            error: 'Use: Last Name, Given Name M.I. Extension (e.g. Dela Cruz, Juan P. Jr.). Put a comma after the last name.',
            showInputMessage: true,
            promptTitle: 'Full name',
            prompt: 'Format: Last Name, Given Name M.I. Extension\nExample: Dela Cruz, Juan P. Jr.',
        };

        ws.getCell(r, 3).dataValidation = {
            type: 'list',
            allowBlank: true,
            formulae: ['"BSIT,BLIS"'],
            showErrorMessage: true,
            errorStyle: 'stop',
            errorTitle: 'Department',
            error: 'Choose BSIT or BLIS.',
            showInputMessage: true,
            promptTitle: 'Department',
            prompt: 'BSIT or BLIS only.',
        };

        ws.getCell(r, 4).dataValidation = hintOnly('Login email', 'Must be unique. The temporary password is sent here.\nExample: juan.delacruz@ucu.edu.ph');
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
        'import-faculty-template-cite-gms.xlsx',
    );
}