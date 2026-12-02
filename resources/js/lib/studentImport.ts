export interface StudentPreviewRow {
    line: number;
    student_number: string;
    full_name: string;
    gender: string;
    year_level: string;
    course: string;
    errors: string[];
}

const EXPECTED = ['student_number', 'full_name', 'gender', 'year_level', 'course'];

export function toProperName(value: string): string {
    return value
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase()
        .replace(/(^|[\s\-'’.])([a-z\u00e0-\u00ff])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

function cellText(v: any): string {
    if (v === null || v === undefined) return '';
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    if (typeof v === 'object') {
        if (Array.isArray(v.richText)) return v.richText.map((p: any) => p.text ?? '').join('').trim();
        if (v.result !== undefined) return cellText(v.result);
        if (v.text !== undefined) return cellText(v.text);
        return '';
    }
    return String(v).trim();
}

function parseCsv(text: string): string[][] {
    const src = text.replace(/^\uFEFF/, '');
    const rows: string[][] = [];
    let row: string[] = [];
    let cell = '';
    let quoted = false;

    for (let i = 0; i < src.length; i++) {
        const ch = src[i];

        if (quoted) {
            if (ch === '"' && src[i + 1] === '"') {
                cell += '"';
                i++;
            } else if (ch === '"') {
                quoted = false;
            } else {
                cell += ch;
            }
            continue;
        }

        if (ch === '"') quoted = true;
        else if (ch === ',') {
            row.push(cell);
            cell = '';
        } else if (ch === '\n' || ch === '\r') {
            if (ch === '\r' && src[i + 1] === '\n') i++;
            row.push(cell);
            rows.push(row);
            row = [];
            cell = '';
        } else cell += ch;
    }

    if (cell !== '' || row.length > 0) {
        row.push(cell);
        rows.push(row);
    }

    return rows;
}

async function readSheet(file: File): Promise<{ line: number; cells: string[] }[]> {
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

        const width = Math.max(ws.columnCount, EXPECTED.length);
        const out: { line: number; cells: string[] }[] = [];

        ws.eachRow({ includeEmpty: false }, (row: any, line: number) => {
            out.push({ line, cells: Array.from({ length: width }, (_, c) => cellText(row.getCell(c + 1).value)) });
        });

        return out;
    }

    throw new Error('Use an Excel (.xlsx) or CSV file.');
}

export function canPreview(file: File): boolean {
    const name = file.name.toLowerCase();
    return name.endsWith('.csv') || name.endsWith('.txt') || name.endsWith('.xlsx');
}

export async function parseStudentFile(file: File): Promise<StudentPreviewRow[]> {
    const sheet = await readSheet(file);

    const headerAt = sheet.findIndex((r) => r.cells.some((c) => c.toLowerCase() === 'full_name'));
    if (headerAt === -1) {
        throw new Error('Could not find the heading row. Use the template and keep the headings as they are.');
    }

    const headers = sheet[headerAt].cells.map((c) => c.toLowerCase());
    const col = (key: string) => headers.indexOf(key);
    const get = (cells: string[], key: string) => (col(key) >= 0 ? (cells[col(key)] ?? '').trim() : '');

    const seen = new Set<string>();
    const rows: StudentPreviewRow[] = [];

    for (const { line, cells } of sheet.slice(headerAt + 1)) {
        if (cells.every((c) => c === '')) continue;

        const errors: string[] = [];

        const student_number = get(cells, 'student_number').replace(/\.0+$/, '');
        const full_name = toProperName(get(cells, 'full_name'));
        const gender = get(cells, 'gender').toLowerCase();
        const yearRaw = get(cells, 'year_level');
        const year_level = yearRaw.match(/[1-5]/)?.[0] ?? '';
        const course = get(cells, 'course').toUpperCase();

        if (!full_name) errors.push('Name is missing');
        else if (!full_name.includes(',')) errors.push('Name must be Last, First');

        if (student_number) {
            if (!/^\d{8}$/.test(student_number)) errors.push('ID must be 8 digits');
            else if (seen.has(student_number)) errors.push('Duplicate ID in file');
            seen.add(student_number);
        }

        if (gender && gender !== 'male' && gender !== 'female') errors.push('Gender must be male or female');
        if (yearRaw && !year_level) errors.push('Year level must be 1 to 5');

        rows.push({ line, student_number, full_name, gender, year_level, course, errors });
    }

    return rows;
}