import { splitFacultyName } from '@/lib/faculty-template';

export interface PreviewRow {
    line: number;
    faculty_id: string;
    full_name: string;
    given_name: string;
    middle_initial: string;
    last_name: string;
    extension_name: string;
    department: string;
    email: string;
    errors: string[];
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEPARTMENTS = ['BSIT', 'BLIS'];

function cellText(value: unknown): string {
    if (value === null || value === undefined) return '';
    if (value instanceof Date) return value.toISOString().slice(0, 10);

    if (typeof value === 'object') {
        const v = value as Record<string, unknown>;
        if (Array.isArray(v.richText)) return v.richText.map((part: any) => part.text ?? '').join('').trim();
        if ('result' in v) return cellText(v.result);
        if ('text' in v) return cellText(v.text);
        return '';
    }

    return String(value).trim();
}

function parseCsv(text: string): string[][] {
    const rows: string[][] = [];
    const src = text.replace(/^\uFEFF/, '');
    let row: string[] = [];
    let cell = '';
    let quoted = false;

    for (let i = 0; i < src.length; i++) {
        const ch = src[i];

        if (quoted) {
            if (ch === '"') {
                if (src[i + 1] === '"') {
                    cell += '"';
                    i++;
                } else {
                    quoted = false;
                }
            } else {
                cell += ch;
            }
        } else if (ch === '"') {
            quoted = true;
        } else if (ch === ',') {
            row.push(cell);
            cell = '';
        } else if (ch === '\n' || ch === '\r') {
            if (ch === '\r' && src[i + 1] === '\n') i++;
            row.push(cell);
            cell = '';
            rows.push(row);
            row = [];
        } else {
            cell += ch;
        }
    }

    if (cell !== '' || row.length > 0) {
        row.push(cell);
        rows.push(row);
    }

    return rows;
}

async function readRows(file: File): Promise<{ line: number; cells: string[] }[]> {
    const name = file.name.toLowerCase();

    if (name.endsWith('.csv') || name.endsWith('.txt')) {
        const text = await file.text();
        return parseCsv(text).map((cells, i) => ({ line: i + 1, cells: cells.map((c) => c.trim()) }));
    }

    if (name.endsWith('.xlsx')) {
        const mod: any = await import('exceljs');
        const ExcelJS = mod.default ?? mod;
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(await file.arrayBuffer());

        const ws = wb.worksheets[0];
        if (!ws) throw new Error('This workbook has no sheets.');

        const width = ws.columnCount;
        const rows: { line: number; cells: string[] }[] = [];

        ws.eachRow({ includeEmpty: true }, (row: any, line: number) => {
            rows.push({ line, cells: Array.from({ length: width }, (_, c) => cellText(row.getCell(c + 1).value)) });
        });

        return rows;
    }

    throw new Error('Use the Excel (.xlsx) or CSV template.');
}

export async function parseFacultyFile(file: File): Promise<PreviewRow[]> {
    const raw = await readRows(file);

    const headerAt = raw.findIndex((r) => {
        const cells = r.cells.map((c) => c.toLowerCase());
        return cells.includes('faculty_id') && cells.includes('email');
    });

    if (headerAt === -1) {
        throw new Error('Could not find the template headings. Download the template again and keep the heading row unchanged.');
    }

    const header = raw[headerAt].cells.map((c) => c.toLowerCase());

    if (!header.includes('full_name') || !header.includes('department')) {
        throw new Error('This file uses an old template. Download the new template (faculty_id, full_name, department, email) and try again.');
    }

    const col = (key: string) => header.indexOf(key);
    const at = (cells: string[], key: string) => (col(key) >= 0 ? (cells[col(key)] ?? '').trim() : '');

    const seenIds = new Set<string>();
    const seenEmails = new Set<string>();
    const result: PreviewRow[] = [];

    for (const { line, cells } of raw.slice(headerAt + 1)) {
        if (cells.every((c) => c === '')) continue;

        const fullName = at(cells, 'full_name');
        const parts = splitFacultyName(fullName);

        const row: PreviewRow = {
            line,
            faculty_id: at(cells, 'faculty_id').replace(/\.0+$/, ''),
            full_name: fullName,
            given_name: parts.given_name,
            middle_initial: parts.middle_initial,
            last_name: parts.last_name,
            extension_name: parts.extension_name,
            department: at(cells, 'department').toUpperCase(),
            email: at(cells, 'email').toLowerCase(),
            errors: [],
        };

        if (!row.faculty_id) row.errors.push('Faculty ID is missing');

        if (!fullName) row.errors.push('Name is missing');
        else if (!parts.valid) row.errors.push('Name must be Last Name, Given Name');

        if (!row.department) row.errors.push('Department is missing');
        else if (!DEPARTMENTS.includes(row.department)) row.errors.push('Department must be BSIT or BLIS');

        if (!row.email) row.errors.push('Email is missing');
        else if (!EMAIL_PATTERN.test(row.email)) row.errors.push('Email is not valid');

        if (row.faculty_id) {
            if (seenIds.has(row.faculty_id)) row.errors.push('Duplicate faculty ID in file');
            seenIds.add(row.faculty_id);
        }

        if (row.email) {
            if (seenEmails.has(row.email)) row.errors.push('Duplicate email in file');
            seenEmails.add(row.email);
        }

        result.push(row);
    }

    return result;
}