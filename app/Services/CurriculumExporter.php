<?php

namespace App\Services;

use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Str;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Worksheet\Drawing;
use PhpOffice\PhpSpreadsheet\Worksheet\PageSetup;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use PhpOffice\PhpWord\IOFactory as WordIO;
use PhpOffice\PhpWord\PhpWord;
use PhpOffice\PhpWord\SimpleType\Jc;
use PhpOffice\PhpWord\Style\Cell as CellStyle;
use PhpOffice\PhpWord\Style\Table as TableStyle;

class CurriculumExporter
{
    private const YEARS = ['FIRST YEAR', 'SECOND YEAR', 'THIRD YEAR', 'FOURTH YEAR', 'FIFTH YEAR'];

    private const YEAR_NAMES = ['First Year', 'Second Year', 'Third Year', 'Fourth Year', 'Fifth Year'];

    private const RESULT_LABELS = ['Total Earn Units', 'Incomplete', 'Failed', 'Dropped', 'Highest Grade', 'Lowest Grade', 'Total of GWA'];

    private const NOTE_LINES = [
        'Bring your evaluation form during',
        '• Evaluation schedule',
        '• Enrollment schedule',
        '• Academic consultation',
        'Don’t lose this evaluation form.',
        'Don’t fold this evaluation form.',
    ];

    private const PAGE_AVAILABLE = 940;

    private function semesterTitle(int $year, int $semester): string
    {
        if ($semester === 1) {
            return 'First Semester';
        }

        if ($semester === 2) {
            return 'Second Semester';
        }

        return (self::YEAR_NAMES[$year - 1] ?? '') . ' - Middle Term';
    }

    private function groups(array $d): array
    {
        $out = [];

        foreach (collect($d['entries'])->where('retired', false)->groupBy('year_level')->sortKeys() as $year => $rows) {
            foreach ($rows->groupBy('semester')->sortKeys() as $semester => $items) {
                $out[] = [
                    'year' => (int) $year,
                    'semester' => (int) $semester,
                    'title' => $this->semesterTitle((int) $year, (int) $semester),
                    'rows' => $items->values()->all(),
                ];
            }
        }

        return $out;
    }

    private function slotRows(array $groups, int $year): array
    {
        $has = collect($groups)->contains(fn ($g) => $g['year'] === $year && $g['semester'] === 3);

        return $has ? [[1, 2], [null, 3]] : [[1, 2]];
    }

    private function find(array $groups, int $year, int $semester): ?array
    {
        return collect($groups)->first(fn ($g) => $g['year'] === $year && $g['semester'] === $semester);
    }

    private function logoPath(): ?string
    {
        $exact = [
            resource_path('js/assets/ucu-logo.png'),
            public_path('ucu-logo.png'),
            public_path('images/ucu-logo.png'),
            public_path('img/ucu-logo.png'),
            public_path('assets/ucu-logo.png'),
        ];

        foreach ($exact as $path) {
            if (is_file($path)) {
                return $path;
            }
        }

        foreach ([public_path('*ucu*.{png,jpg,jpeg}'), public_path('*/*ucu*.{png,jpg,jpeg}')] as $pattern) {
            $found = glob($pattern, GLOB_BRACE);

            if ($found) {
                return $found[0];
            }
        }

        return null;
    }

    private function logo(): ?string
    {
        $path = $this->logoPath();

        if (! $path) {
            return null;
        }

        return 'data:' . mime_content_type($path) . ';base64,' . base64_encode(file_get_contents($path));
    }

    private function signatureSvg(float $height, float $size): string
    {
        $mid = round($height / 2, 2);
        $dy = round($mid + $size * 0.35, 2);

        $svg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="' . $height . '" viewBox="0 0 10 ' . $height . '">'
            . '<text x="5" y="' . $dy . '" font-family="Helvetica" font-size="' . $size . '" text-anchor="middle" transform="rotate(-90 5 ' . $mid . ')">Student Signature / Date</text>'
            . '</svg>';

        return 'data:image/svg+xml;base64,' . base64_encode($svg);
    }

    private function rowLines(array $r, float $scale): int
    {
        $font = 5.5 * $scale;
        $perLine = max(8, (int) floor(218 / $font));
        $perPre = max(4, (int) floor(34 / (0.55 * $font)));

        return max(
            1,
            (int) ceil(mb_strlen((string) $r['title']) / $perLine),
            (int) ceil(mb_strlen((string) ($r['prerequisite'] ?: 'None')) / $perPre)
        );
    }

    private function bodyHeight(array $g, float $scale): float
    {
        $font = 5.5 * $scale;
        $line = $font * 1.2;
        $pad = 3 * $scale + 1;
        $sum = 0;

        foreach ($g['rows'] as $r) {
            $sum += $this->rowLines($r, $scale) * $line + $pad;
        }

        return $sum;
    }

    private function estimate(array $groups, array $d, float $scale): float
    {
        $font = 5.5 * $scale;
        $line = $font * 1.2;
        $pad = 3 * $scale + 1;
        // title row + 2 header rows + GWA row + taller Evaluator/Date row (12pt * scale)
        $fixed = (6.5 * $scale * 1.2 + $pad) + 2 * ($line + $pad) + ($line + $pad) + (12 * $scale + $pad);

        $total = 85 + 175 * $scale;

        foreach (collect($groups)->groupBy('year') as $year => $items) {
            $total += 14 * $scale + 5 * $scale;

            foreach ($this->slotRows($groups, (int) $year) as $slots) {
                $max = 0;

                foreach ($slots as $s) {
                    $g = $s ? $this->find($groups, (int) $year, $s) : null;

                    if ($g) {
                        $max = max($max, $fixed + $this->bodyHeight($g, $scale));
                    }
                }

                $total += $max + 4 * $scale;
            }

            if (! empty($d['notes'][$year])) {
                $total += $line + 2;
            }
        }

        return $total * 1.06;
    }

    private function fitScale(array $groups, array $d): float
    {
        for ($s = 1.0; $s >= 0.5; $s -= 0.025) {
            if ($this->estimate($groups, $d, $s) <= self::PAGE_AVAILABLE) {
                return round($s, 3);
            }
        }

        return 0.5;
    }

    private function viewData(array $d): array
    {
        $groups = $this->groups($d);
        $scale = $this->fitScale($groups, $d);

        $groups = array_map(function ($g) use ($scale) {
            $body = $this->bodyHeight($g, $scale);
            $height = round(max(20, $body * 0.85), 2);
            $size = round(min(5.5 * $scale, $height / (24 * 0.52)), 2);

            return $g + ['sigH' => $height, 'sigSize' => $size];
        }, $groups);

        return $d + [
            'groups' => $groups,
            'scale' => $scale,
            'yearNames' => self::YEARS,
            'logo' => $this->logo(),
            'sig' => fn (float $h, float $s) => $this->signatureSvg($h, $s),
            'resultLabels' => self::RESULT_LABELS,
        ];
    }

    private function filename(array $d, string $extension): string
    {
        $suffix = $d['version'] ? '-' . Str::slug($d['version']['label']) : '';

        return "Curriculum-{$d['code']}{$suffix}.{$extension}";
    }

    public function pdf(array $d)
    {
        return Pdf::loadView('exports.curriculum', $this->viewData($d))
            ->setPaper('legal', 'portrait')
            ->download($this->filename($d, 'pdf'));
    }

    private function wCell($row, int $width, ?string $text = '', array $o = [])
    {
        $style = ['valign' => 'center'];

        if (! empty($o['nb'])) {
            $style['borderSize'] = 0;
            $style['borderColor'] = 'FFFFFF';
        } else {
            $style['borderSize'] = 6;
            $style['borderColor'] = '000000';
        }

        if (isset($o['bg'])) {
            $style['bgColor'] = $o['bg'];
        }

        if (isset($o['span'])) {
            $style['gridSpan'] = $o['span'];
        }

        if (isset($o['vm'])) {
            $style['vMerge'] = $o['vm'];
        }

        if (isset($o['dir'])) {
            $style['textDirection'] = $o['dir'];
        }

        $cell = $row->addCell($width, $style);

        if (($o['vm'] ?? null) !== 'continue') {
            $cell->addText(
                (string) $text,
                ['bold' => $o['bold'] ?? false, 'italic' => $o['italic'] ?? false, 'size' => $o['size'] ?? 7],
                ['alignment' => $o['align'] ?? Jc::CENTER, 'spaceBefore' => 0, 'spaceAfter' => 0]
            );
        }

        return $cell;
    }

    private function wSemester($section, array $g): void
    {
        // Grade and Units columns widened so the headers stay on one line.
        $w = [1200, 800, 4550, 750, 550, 550, 1500, 1100];
        $main = array_sum(array_slice($w, 0, 7));

        $t = $section->addTable(['borderSize' => 0, 'cellMargin' => 30, 'layout' => TableStyle::LAYOUT_FIXED]);

        $r = $t->addRow();
        $this->wCell($r, $main, $g['title'], ['span' => 7, 'bg' => 'B7B7B7', 'bold' => true, 'size' => 8]);
        $this->wCell($r, $w[7], '', ['nb' => true]);

        $r = $t->addRow();
        $this->wCell($r, $w[0], 'Course Code', ['vm' => 'restart', 'bold' => true]);
        $this->wCell($r, $w[1], 'Grade', ['vm' => 'restart', 'bold' => true]);
        $this->wCell($r, $w[2], 'Course Description', ['vm' => 'restart', 'bold' => true]);
        $this->wCell($r, $w[3], 'Units', ['vm' => 'restart', 'bold' => true]);
        $this->wCell($r, $w[4] + $w[5], 'Hours', ['span' => 2, 'bold' => true]);
        $this->wCell($r, $w[6], 'Pre-requisites', ['vm' => 'restart', 'bold' => true]);
        $this->wCell($r, $w[7], '', ['nb' => true]);

        $r = $t->addRow();
        foreach ([0, 1, 2, 3] as $i) {
            $this->wCell($r, $w[$i], '', ['vm' => 'continue']);
        }
        $this->wCell($r, $w[4], 'Lec', ['bold' => true]);
        $this->wCell($r, $w[5], 'Lab', ['bold' => true]);
        $this->wCell($r, $w[6], '', ['vm' => 'continue']);
        $this->wCell($r, $w[7], '', ['nb' => true]);

        foreach ($g['rows'] as $i => $row) {
            $r = $t->addRow();
            $this->wCell($r, $w[0], $row['code'], ['bold' => true, 'align' => Jc::LEFT]);
            $this->wCell($r, $w[1], '', ['bg' => 'FFABAB']);
            $this->wCell($r, $w[2], $row['title'], ['align' => Jc::LEFT]);
            $this->wCell($r, $w[3], (string) $row['units']);
            $this->wCell($r, $w[4], $row['lec'] ? (string) $row['lec'] : '');
            $this->wCell($r, $w[5], $row['lab'] ? (string) $row['lab'] : '');
            $this->wCell($r, $w[6], $row['prerequisite'] ?: 'None');

            if ($i === 0) {
                $this->wCell($r, $w[7], 'Student Signature / Date', ['vm' => 'restart', 'dir' => CellStyle::TEXT_DIR_BTLR, 'size' => 6]);
            } else {
                $this->wCell($r, $w[7], '', ['vm' => 'continue']);
            }
        }

        $rows = collect($g['rows']);

        $r = $t->addRow();
        $this->wCell($r, $w[0], 'GWA', ['bold' => true, 'align' => Jc::LEFT]);
        $this->wCell($r, $w[1], '', ['bg' => 'FFABAB']);
        $this->wCell($r, $w[2], 'Total', ['bold' => true, 'align' => Jc::RIGHT]);
        $this->wCell($r, $w[3], (string) $rows->sum('units'), ['bold' => true]);
        $this->wCell($r, $w[4], (string) $rows->sum('lec'), ['bold' => true]);
        $this->wCell($r, $w[5], (string) $rows->sum('lab'), ['bold' => true]);
        $this->wCell($r, $w[6], '');
        $this->wCell($r, $w[7], '', ['nb' => true]);

        // Evaluator / Date: one wide cell holding a nested table, so the two boxes are exact equal halves
        // and tall enough to write in.
        $half = intdiv($main, 2);

        $r = $t->addRow();
        $cell = $r->addCell($main, ['valign' => 'top', 'gridSpan' => 7, 'borderSize' => 6, 'borderColor' => '000000']);
        $nested = $cell->addTable(['borderSize' => 0, 'cellMargin' => 30, 'layout' => TableStyle::LAYOUT_FIXED]);
        $nr = $nested->addRow(420);
        $evaluator = $nr->addCell($half - 60, ['valign' => 'top', 'borderRightSize' => 6, 'borderRightColor' => '000000']);
        $evaluator->addText('Evaluator:', ['size' => 6], ['alignment' => Jc::LEFT, 'spaceBefore' => 0, 'spaceAfter' => 0]);
        $date = $nr->addCell($half - 60, ['valign' => 'top']);
        $date->addText('Date:', ['size' => 6], ['alignment' => Jc::LEFT, 'spaceBefore' => 0, 'spaceAfter' => 0]);
        $this->wCell($r, $w[7], '', ['nb' => true]);

        $section->addTextBreak(1, ['size' => 4]);
    }

    public function docx(array $d)
    {
        $word = new PhpWord();
        $word->setDefaultFontName('Arial');
        $word->setDefaultFontSize(7);
        $word->setDefaultParagraphStyle(['spaceBefore' => 0, 'spaceAfter' => 0]);

        $section = $word->addSection([
            'pageSizeW' => 12240,
            'pageSizeH' => 20160,
            'orientation' => 'portrait',
            'marginLeft' => 600,
            'marginRight' => 600,
            'marginTop' => 500,
            'marginBottom' => 500,
        ]);

        $top = $section->addTable(['borderSize' => 0, 'layout' => TableStyle::LAYOUT_FIXED]);
        $r = $top->addRow();

        $left = $r->addCell(7400, ['valign' => 'top']);
        $id = $left->addTable(['borderSize' => 0, 'layout' => TableStyle::LAYOUT_FIXED]);

        foreach (['IDNO:', 'NAME:'] as $label) {
            $ir = $id->addRow(400);
            $this->wCell($ir, 1300, $label, ['align' => Jc::RIGHT, 'size' => 9]);
            $this->wCell($ir, 6000, '');
        }

        $note = $r->addCell(3600, ['borderSize' => 6, 'borderColor' => '000000', 'valign' => 'top']);
        $note->addText('NOTE:', ['bold' => true, 'size' => 7]);

        foreach (self::NOTE_LINES as $line) {
            $note->addText($line, ['size' => 7]);
        }

        $section->addTextBreak(1, ['size' => 4]);

        $logo = $this->logoPath();

        if ($logo) {
            [$iw, $ih] = getimagesize($logo);
            $section->addImage($logo, ['width' => round(40 * $iw / $ih), 'height' => 40, 'alignment' => Jc::CENTER]);
        }

        $center = ['alignment' => Jc::CENTER, 'spaceAfter' => 0];

        $section->addText('URDANETA CITY UNIVERSITY', ['bold' => true, 'size' => 11], $center);
        $section->addText('Urdaneta City, Pangasinan', ['size' => 8], $center);
        $section->addText('CURRICULUM for', ['size' => 8], $center);
        $section->addText($d['degree'], ['bold' => true, 'size' => 9], $center);

        foreach ($d['headerLines'] as $line) {
            $section->addText($line, ['size' => 8], $center);
        }

        $section->addTextBreak(1, ['size' => 6]);

        $groups = $this->groups($d);

        foreach (collect($groups)->pluck('year')->unique()->sort() as $year) {
            $section->addText(self::YEARS[$year - 1] ?? '', ['bold' => true, 'size' => 9], $center);

            foreach ($this->slotRows($groups, $year) as $slots) {
                foreach ($slots as $s) {
                    $g = $s ? $this->find($groups, $year, $s) : null;

                    if ($g) {
                        $this->wSemester($section, $g);
                    }
                }
            }

            if (! empty($d['notes'][$year])) {
                $section->addText($d['notes'][$year], ['bold' => true, 'italic' => true, 'size' => 7]);
                $section->addTextBreak(1, ['size' => 4]);
            }
        }

        $bottom = $section->addTable(['borderSize' => 0, 'layout' => TableStyle::LAYOUT_FIXED]);
        $r = $bottom->addRow();

        $lc = $r->addCell(5400, ['valign' => 'top']);
        $res = $lc->addTable(['borderSize' => 0, 'layout' => TableStyle::LAYOUT_FIXED]);

        foreach (self::RESULT_LABELS as $label) {
            $rr = $res->addRow(260);
            $this->wCell($rr, 3200, $label, ['nb' => true, 'align' => Jc::LEFT]);
            $this->wCell($rr, 1400, '', ['bg' => 'FFABAB']);
        }

        $rc = $r->addCell(5400, ['valign' => 'top']);

        if ($d['summary']) {
            $rc->addText('SUMMARY OF UNITS', ['bold' => true, 'size' => 8]);
            $sum = $rc->addTable(['borderSize' => 0, 'layout' => TableStyle::LAYOUT_FIXED]);

            foreach ($d['summary'] as $s) {
                $sr = $sum->addRow();
                $this->wCell($sr, 4300, $s['label'], ['nb' => true, 'align' => Jc::LEFT]);
                $this->wCell($sr, 900, (string) $s['units'], ['nb' => true, 'align' => Jc::RIGHT]);
            }

            $sr = $sum->addRow();
            $this->wCell($sr, 4300, 'Total', ['nb' => true, 'bold' => true, 'align' => Jc::LEFT]);
            $this->wCell($sr, 900, (string) $d['summaryTotal'], ['nb' => true, 'bold' => true, 'align' => Jc::RIGHT]);
        }

        foreach ($d['signatories'] as $s) {
            $rc->addTextBreak(1, ['size' => 6]);
            $rc->addText($s['label'], ['size' => 8]);
            $rc->addText($s['name'] ? strtoupper($s['name']) : '________________________________', ['bold' => true, 'size' => 8], ['indentation' => ['left' => 300]]);
            $rc->addText($s['title'], ['italic' => true, 'size' => 8], ['indentation' => ['left' => 300]]);
        }

        return response()->streamDownload(
            fn () => WordIO::createWriter($word, 'Word2007')->save('php://output'),
            $this->filename($d, 'docx'),
            ['Content-Type' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
        );
    }

    private function xSemester($ws, int $c0, int $row, array $g): int
    {
        $col = fn (int $i) => Coordinate::stringFromColumnIndex($c0 + $i);

        $line = ['borderStyle' => Border::BORDER_THIN, 'color' => ['rgb' => '000000']];
        $border = ['borders' => ['allBorders' => $line]];
        $center = ['alignment' => ['horizontal' => Alignment::HORIZONTAL_CENTER, 'vertical' => Alignment::VERTICAL_CENTER, 'wrapText' => true]];
        $left = ['alignment' => ['horizontal' => Alignment::HORIZONTAL_LEFT, 'vertical' => Alignment::VERTICAL_CENTER, 'wrapText' => true]];
        $bold = ['font' => ['bold' => true]];
        $fill = fn (string $rgb) => ['fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => $rgb]]];

        $ws->setCellValue($col(0) . $row, $g['title']);
        $ws->mergeCells($col(0) . $row . ':' . $col(6) . $row);
        $ws->getStyle($col(0) . $row . ':' . $col(6) . $row)->applyFromArray($center + $bold + $fill('B7B7B7') + $border);

        $h1 = $row + 1;
        $h2 = $row + 2;

        foreach ([0 => 'Course Code', 1 => 'Grade', 2 => 'Course Description', 3 => 'Units', 6 => 'Pre-requisites'] as $i => $label) {
            $ws->setCellValue($col($i) . $h1, $label);
            $ws->mergeCells($col($i) . $h1 . ':' . $col($i) . $h2);
        }

        $ws->setCellValue($col(4) . $h1, 'Hours');
        $ws->mergeCells($col(4) . $h1 . ':' . $col(5) . $h1);
        $ws->setCellValue($col(4) . $h2, 'Lec');
        $ws->setCellValue($col(5) . $h2, 'Lab');
        $ws->getStyle($col(0) . $h1 . ':' . $col(6) . $h2)->applyFromArray($center + $bold + $border);

        $r = $row + 3;

        foreach ($g['rows'] as $item) {
            $ws->setCellValue($col(0) . $r, $item['code']);
            $ws->setCellValue($col(2) . $r, $item['title']);
            $ws->setCellValue($col(3) . $r, $item['units']);
            $ws->setCellValue($col(4) . $r, $item['lec'] ?: null);
            $ws->setCellValue($col(5) . $r, $item['lab'] ?: null);
            $ws->setCellValue($col(6) . $r, $item['prerequisite'] ?: 'None');

            $ws->getStyle($col(0) . $r . ':' . $col(6) . $r)->applyFromArray($border + $center);
            $ws->getStyle($col(0) . $r)->applyFromArray($bold + $left);
            $ws->getStyle($col(1) . $r)->applyFromArray($fill('FFABAB'));
            $ws->getStyle($col(2) . $r)->applyFromArray($left);
            $r++;
        }

        $rows = collect($g['rows']);

        $ws->setCellValue($col(0) . $r, 'GWA');
        $ws->setCellValue($col(2) . $r, 'Total');
        $ws->setCellValue($col(3) . $r, $rows->sum('units'));
        $ws->setCellValue($col(4) . $r, $rows->sum('lec'));
        $ws->setCellValue($col(5) . $r, $rows->sum('lab'));
        $ws->getStyle($col(0) . $r . ':' . $col(6) . $r)->applyFromArray($border + $center + $bold);
        $ws->getStyle($col(1) . $r)->applyFromArray($fill('FFABAB'));
        $ws->getStyle($col(2) . $r)->getAlignment()->setHorizontal(Alignment::HORIZONTAL_RIGHT);
        $r++;

        // Evaluator (A:C) and Date (D:G) are equal width because the column widths in xlsx() are balanced
        // around that split. The row is taller so there is space to write.
        $ws->setCellValue($col(0) . $r, 'Evaluator:');
        $ws->mergeCells($col(0) . $r . ':' . $col(2) . $r);
        $ws->setCellValue($col(3) . $r, 'Date:');
        $ws->mergeCells($col(3) . $r . ':' . $col(6) . $r);
        $ws->getStyle($col(0) . $r . ':' . $col(6) . $r)->applyFromArray($border);
        $ws->getStyle($col(0) . $r . ':' . $col(6) . $r)->getAlignment()
            ->setHorizontal(Alignment::HORIZONTAL_LEFT)
            ->setVertical(Alignment::VERTICAL_TOP);
        $ws->getRowDimension($r)->setRowHeight(24);

        return $r;
    }

    public function xlsx(array $d)
    {
        $book = new Spreadsheet();
        $ws = $book->getActiveSheet();
        $ws->setTitle($d['code']);

        $line = ['borderStyle' => Border::BORDER_THIN, 'color' => ['rgb' => '000000']];
        $border = ['borders' => ['allBorders' => $line]];
        $center = ['alignment' => ['horizontal' => Alignment::HORIZONTAL_CENTER, 'vertical' => Alignment::VERTICAL_CENTER]];
        $bold = ['font' => ['bold' => true]];
        $pink = ['fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'FFABAB']]];

        // Columns A:C and D:G of each semester block are both 41 wide so Evaluator and Date are equal.
        $widths = [10, 7, 24, 7, 7, 7, 20, 2, 10, 7, 24, 7, 7, 7, 20];

        foreach ($widths as $i => $width) {
            $ws->getColumnDimension(Coordinate::stringFromColumnIndex($i + 1))->setWidth($width);
        }

        foreach ([1, 2] as $r) {
            $ws->setCellValue("A{$r}", $r === 1 ? 'IDNO:' : 'NAME:');
            $ws->mergeCells("A{$r}:B{$r}");
            $ws->getStyle("A{$r}")->getAlignment()->setHorizontal(Alignment::HORIZONTAL_RIGHT);
            $ws->mergeCells("C{$r}:G{$r}");
            $ws->getStyle("A{$r}:G{$r}")->applyFromArray($border);
            $ws->getRowDimension($r)->setRowHeight(24);
        }

        $ws->getRowDimension(3)->setRowHeight(24);
        $ws->setCellValue('L1', "NOTE:\n" . implode("\n", self::NOTE_LINES));
        $ws->mergeCells('L1:O3');
        $ws->getStyle('L1:O3')->applyFromArray($border);
        $ws->getStyle('L1')->getAlignment()->setWrapText(true)->setVertical(Alignment::VERTICAL_TOP);
        $ws->getStyle('L1')->getFont()->setSize(8);

        $row = 5;

        $lines = array_merge(['URDANETA CITY UNIVERSITY', 'Urdaneta City, Pangasinan', 'CURRICULUM for', $d['degree']], $d['headerLines']);

        foreach ($lines as $i => $text) {
            $ws->setCellValue("A{$row}", $text);
            $ws->mergeCells("A{$row}:O{$row}");
            $ws->getStyle("A{$row}")->applyFromArray($center + ['font' => ['bold' => in_array($i, [0, 3], true), 'size' => $i === 0 ? 13 : 10]]);
            $row++;
        }

        $logo = $this->logoPath();

        if ($logo) {
            $drawing = new Drawing();
            $drawing->setPath($logo);
            $drawing->setHeight(60);
            $drawing->setCoordinates('E5');
            $drawing->setOffsetX(5);
            $drawing->setWorksheet($ws);
        }

        $row += 1;

        $groups = $this->groups($d);

        foreach (collect($groups)->pluck('year')->unique()->sort() as $year) {
            $ws->setCellValue("A{$row}", self::YEARS[$year - 1] ?? '');
            $ws->mergeCells("A{$row}:O{$row}");
            $ws->getStyle("A{$row}")->applyFromArray($center + $bold);
            $row++;

            foreach ($this->slotRows($groups, $year) as $slots) {
                $end = $row;

                foreach ($slots as $s) {
                    $g = $s ? $this->find($groups, $year, $s) : null;

                    if ($g) {
                        $end = max($end, $this->xSemester($ws, $s === 1 ? 1 : 9, $row, $g));
                    }
                }

                $row = $end + 2;
            }

            if (! empty($d['notes'][$year])) {
                $ws->setCellValue("A{$row}", $d['notes'][$year]);
                $ws->mergeCells("A{$row}:O{$row}");
                $ws->getStyle("A{$row}")->getFont()->setBold(true)->setItalic(true);
                $row += 2;
            }
        }

        $start = $row;

        foreach (self::RESULT_LABELS as $label) {
            $ws->setCellValue("A{$row}", $label);
            $ws->mergeCells("A{$row}:C{$row}");
            $ws->getStyle("D{$row}")->applyFromArray($border + $pink);
            $row++;
        }

        $r = $start;

        if ($d['summary']) {
            $ws->setCellValue("I{$r}", 'SUMMARY OF UNITS');
            $ws->getStyle("I{$r}")->applyFromArray($bold);
            $r++;

            foreach ($d['summary'] as $s) {
                $ws->setCellValue("I{$r}", $s['label']);
                $ws->mergeCells("I{$r}:N{$r}");
                $ws->setCellValue("O{$r}", $s['units']);
                $r++;
            }

            $ws->setCellValue("I{$r}", 'Total');
            $ws->mergeCells("I{$r}:N{$r}");
            $ws->setCellValue("O{$r}", $d['summaryTotal']);
            $ws->getStyle("I{$r}:O{$r}")->applyFromArray($bold + ['borders' => ['top' => $line]]);
            $r += 2;
        }

        foreach ($d['signatories'] as $s) {
            $ws->setCellValue("I{$r}", $s['label']);
            $r++;
            $ws->setCellValue("I{$r}", $s['name'] ? strtoupper($s['name']) : '________________________________');
            $ws->getStyle("I{$r}")->applyFromArray($bold);
            $r++;
            $ws->setCellValue("I{$r}", $s['title']);
            $ws->getStyle("I{$r}")->getFont()->setItalic(true);
            $r += 2;
        }

        $ws->getPageSetup()
            ->setPaperSize(PageSetup::PAPERSIZE_LEGAL)
            ->setOrientation(PageSetup::ORIENTATION_PORTRAIT)
            ->setFitToPage(true)
            ->setFitToWidth(1)
            ->setFitToHeight(1);
        $ws->getPageMargins()->setLeft(0.25)->setRight(0.25)->setTop(0.25)->setBottom(0.25);

        return response()->streamDownload(
            fn () => (new Xlsx($book))->save('php://output'),
            $this->filename($d, 'xlsx'),
            ['Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
        );
    }
}