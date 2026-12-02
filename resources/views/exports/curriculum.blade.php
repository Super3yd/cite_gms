@php
    $f = round(5.5 * $scale, 2);
    $fh = round(6.5 * $scale, 2);
    $fy = round(7 * $scale, 2);
    $p = round(1.5 * $scale, 2);
    $fb = round(6.5 * $scale, 2);
    $evH = round(12 * $scale, 2);
@endphp
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
    @page { margin: 6mm; }
    body { font-family: Helvetica, Arial, sans-serif; font-size: {{ $f }}pt; color: #000; }
    table { border-collapse: collapse; }
    .sem { width: 100%; }
    .sem td, .sem th { border: 1px solid #000; padding: {{ $p }}pt; font-size: {{ $f }}pt; vertical-align: middle; }
    .sem .ttl { background: #b7b7b7; font-weight: bold; text-align: center; font-size: {{ $fh }}pt; }
    .sem .hd { text-align: center; font-weight: bold; background: #fff; }
    .sem .sp { border: 0; padding: 0; width: 3pt; }
    .sem .sig { padding: 0; width: 10pt; text-align: center; }
    .sem .evw { padding: 0; }
    .sem .ed { width: 100%; table-layout: fixed; }
    .sem .ed td { border: 0; width: 50%; height: {{ $evH }}pt; padding: {{ $p }}pt; vertical-align: top; font-size: {{ round(5 * $scale, 2) }}pt; }
    .sem .ed td.ev { border-right: 1px solid #000; }
    .c { text-align: center; }
    .l { text-align: left; }
    .r { text-align: right; }
    .b { font-weight: bold; }
    .pink { background: #ffabab; }
    .nw { white-space: nowrap; }
    .idt td, .idt th { border: 1px solid #000; height: 12pt; padding: 2pt 4pt; font-size: 7pt; font-weight: normal; }
    .idt th { width: 18%; text-align: right; }
</style>
</head>
<body>

<table width="100%" cellspacing="0" cellpadding="0">
    <tr>
        <td style="width:76%;vertical-align:top">
            <table class="idt" width="100%" cellspacing="0" cellpadding="0">
                <tr><th>IDNO:</th><td></td></tr>
                <tr><th>NAME:</th><td></td></tr>
            </table>
            <table width="100%" cellspacing="0" cellpadding="0" style="margin-top:5pt">
                <tr>
                    <td style="width:22%;text-align:right;vertical-align:middle">@if ($logo)<img src="{{ $logo }}" style="height:32pt">@endif</td>
                    <td style="text-align:center;vertical-align:middle;padding:0 6pt">
                        <div style="font-weight:bold;font-size:9pt">URDANETA CITY UNIVERSITY</div>
                        <div style="font-size:6.3pt">Urdaneta City, Pangasinan</div>
                        <div style="font-size:6.3pt">CURRICULUM for</div>
                        <div style="font-weight:bold;font-size:7.5pt">{{ $degree }}</div>
                        @foreach ($headerLines as $line)
                        <div style="font-size:6.3pt">{{ $line }}</div>
                        @endforeach
                    </td>
                    <td style="width:22%"></td>
                </tr>
            </table>
        </td>
        <td style="vertical-align:top;padding-left:8pt">
            <div style="border:1px solid #000;padding:3pt;font-size:6.3pt;line-height:1.4">
                <b>NOTE:</b><br>
                Bring your evaluation form during<br>
                &bull; Evaluation schedule<br>
                &bull; Enrollment schedule<br>
                &bull; Academic consultation<br>
                Don’t lose this evaluation form.<br>
                Don’t fold this evaluation form.
            </div>
        </td>
    </tr>
</table>

@foreach (collect($groups)->groupBy('year') as $year => $items)
@php
    $slotRows = [[1, 2]];
    if ($items->contains('semester', 3)) {
        $slotRows[] = [null, 3];
    }
@endphp
<div style="margin:{{ round(5 * $scale, 2) }}pt 0 0">
    <div style="text-align:center;font-weight:bold;font-size:{{ $fy }}pt;margin-bottom:{{ round(2 * $scale, 2) }}pt">{{ $yearNames[$year - 1] ?? '' }}</div>
    <table width="100%" cellspacing="0" cellpadding="0">
        @foreach ($slotRows as $slots)
        <tr>
            @foreach ($slots as $s)
            @php($g = $s ? $items->firstWhere('semester', $s) : null)
            <td style="width:50%;vertical-align:top;padding-{{ $loop->first ? 'right' : 'left' }}:3pt;padding-bottom:{{ round(4 * $scale, 2) }}pt">
                @if ($g)
                @php($count = count($g['rows']))
                <table class="sem" cellspacing="0" cellpadding="0">
                    <tr>
                        <td class="ttl" colspan="7">{{ $g['title'] }}</td>
                    </tr>
                    <tr>
                        <td class="hd" rowspan="2" style="width:13%">Course Code</td>
                        <td class="hd nw" rowspan="2" style="width:10%;white-space:nowrap">Grade</td>
                        <td class="hd" rowspan="2">Course Description</td>
                        <td class="hd nw" rowspan="2" style="width:9%;white-space:nowrap">Units</td>
                        <td class="hd" colspan="2">Hours</td>
                        <td class="hd" rowspan="2" style="width:14%">Pre-requisites</td>
                    </tr>
                    <tr>
                        <td class="hd" style="width:6%">Lec</td>
                        <td class="hd" style="width:6%">Lab</td>
                    </tr>
                    @foreach ($g['rows'] as $r)
                    <tr>
                        <td class="b">{{ $r['code'] }}</td>
                        <td class="pink"></td>
                        <td class="l">{{ $r['title'] }}</td>
                        <td class="c">{{ $r['units'] }}</td>
                        <td class="c">{{ $r['lec'] ?: '' }}</td>
                        <td class="c">{{ $r['lab'] ?: '' }}</td>
                        <td class="c">{{ $r['prerequisite'] ?: 'None' }}</td>
                        @if ($loop->first)
                        <td class="sp" rowspan="{{ $count }}"></td>
                        <td class="sig" rowspan="{{ $count }}"><img src="{{ $sig($g['sigH'], $g['sigSize']) }}" style="width:8pt;height:{{ $g['sigH'] }}pt"></td>
                        @endif
                    </tr>
                    @endforeach
                    <tr class="b">
                        <td class="b">GWA</td>
                        <td class="pink"></td>
                        <td class="r b">Total</td>
                        <td class="c b">{{ collect($g['rows'])->sum('units') }}</td>
                        <td class="c b">{{ collect($g['rows'])->sum('lec') }}</td>
                        <td class="c b">{{ collect($g['rows'])->sum('lab') }}</td>
                        <td></td>
                    </tr>
                    <tr>
                        <td class="evw" colspan="7">
                            <table class="ed" cellspacing="0" cellpadding="0">
                                <tr>
                                    <td class="ev">Evaluator:</td>
                                    <td>Date:</td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                </table>
                @endif
            </td>
            @endforeach
        </tr>
        @endforeach
    </table>
    @if (! empty($notes[$year]))
    <div style="font-weight:bold;font-style:italic;font-size:{{ $f }}pt">{{ $notes[$year] }}</div>
    @endif
</div>
@endforeach

<table width="100%" cellspacing="0" cellpadding="0" style="margin-top:{{ round(8 * $scale, 2) }}pt">
    <tr>
        <td style="width:50%;vertical-align:top">
            <table cellspacing="0" cellpadding="0">
                @foreach ($resultLabels as $label)
                <tr>
                    <td style="padding:{{ round(2 * $scale, 2) }}pt 14pt {{ round(2 * $scale, 2) }}pt 0;font-size:{{ $fb }}pt;white-space:nowrap">{{ $label }}</td>
                    <td class="pink" style="border:1px solid #000;width:60pt;height:{{ round(8 * $scale, 2) }}pt"></td>
                </tr>
                @endforeach
            </table>
        </td>
        <td style="vertical-align:top">
            @if (count($summary))
            <div style="font-weight:bold;font-size:{{ $fy }}pt;margin-bottom:{{ round(3 * $scale, 2) }}pt">SUMMARY OF UNITS</div>
            <table cellspacing="0" cellpadding="0" style="font-size:{{ $fb }}pt">
                @foreach ($summary as $s)
                <tr>
                    <td style="padding:{{ round(2 * $scale, 2) }}pt 14pt {{ round(2 * $scale, 2) }}pt 0">{{ $s['label'] }}</td>
                    <td style="text-align:right;width:30pt">{{ $s['units'] }}</td>
                </tr>
                @endforeach
                <tr>
                    <td style="border-top:1px solid #000;font-weight:bold;padding-top:2pt">Total</td>
                    <td style="border-top:1px solid #000;text-align:right;font-weight:bold;padding-top:2pt">{{ $summaryTotal }}</td>
                </tr>
            </table>
            @endif
            @foreach ($signatories as $s)
            <div style="margin-top:{{ round(8 * $scale, 2) }}pt;font-size:{{ $fy }}pt">
                {{ $s['label'] }}
                <div style="font-weight:bold;margin:{{ round(5 * $scale, 2) }}pt 0 0 14pt">{{ $s['name'] ? strtoupper($s['name']) : '________________________________' }}</div>
                <div style="font-style:italic;margin:2pt 0 0 14pt">{{ $s['title'] }}</div>
            </div>
            @endforeach
        </td>
    </tr>
</table>

</body>
</html>