<p style="text-align:center;font-weight:bold;font-size:13pt">URDANETA CITY UNIVERSITY</p>
<p style="text-align:center">Urdaneta City, Pangasinan</p>
<p style="text-align:center">CURRICULUM for</p>
<p style="text-align:center;font-weight:bold">{{ $degree }}</p>
@foreach ($headerLines as $line)
<p style="text-align:center">{{ $line }}</p>
@endforeach

@foreach ($groups as $g)
    @if ($loop->first || $groups[$loop->index - 1]['year'] !== $g['year'])
    <p style="text-align:center;font-weight:bold">{{ $yearNames[$g['year'] - 1] ?? '' }}</p>
    @endif

    <table width="100%" border="1" cellpadding="3" cellspacing="0" style="border-collapse:collapse;font-size:8pt">
        <tr>
            <td colspan="6" align="center" bgcolor="#c8d3e0"><b>{{ $g['title'] }}</b></td>
        </tr>
        <tr>
            <td width="13%" align="center" bgcolor="#eef2f8"><b>Course Code</b></td>
            <td align="center" bgcolor="#eef2f8"><b>Course Description</b></td>
            <td width="7%" align="center" bgcolor="#eef2f8"><b>Units</b></td>
            <td width="6%" align="center" bgcolor="#eef2f8"><b>Lec</b></td>
            <td width="6%" align="center" bgcolor="#eef2f8"><b>Lab</b></td>
            <td width="15%" align="center" bgcolor="#eef2f8"><b>Pre-requisites</b></td>
        </tr>
        @foreach ($g['rows'] as $r)
        <tr>
            <td><b>{{ $r['code'] }}</b></td>
            <td>{{ $r['title'] }}</td>
            <td align="center">{{ $r['units'] }}</td>
            <td align="center">{{ $r['lec'] ?: '' }}</td>
            <td align="center">{{ $r['lab'] ?: '' }}</td>
            <td align="center">{{ $r['prerequisite'] ?: 'None' }}</td>
        </tr>
        @endforeach
        <tr>
            <td colspan="2" align="center"><b>Total</b></td>
            <td align="center"><b>{{ collect($g['rows'])->sum('units') }}</b></td>
            <td align="center"><b>{{ collect($g['rows'])->sum('lec') }}</b></td>
            <td align="center"><b>{{ collect($g['rows'])->sum('lab') }}</b></td>
            <td></td>
        </tr>
    </table>

    @php($next = $groups[$loop->index + 1] ?? null)
    @if (! empty($notes[$g['year']]) && (! $next || $next['year'] !== $g['year']))
    <p style="font-style:italic;font-size:8pt">{{ $notes[$g['year']] }}</p>
    @endif
    <p>&#160;</p>
@endforeach

@if (count($summary))
<p style="font-weight:bold">SUMMARY OF UNITS</p>
<table width="60%" border="0" cellpadding="2" cellspacing="0" style="font-size:8pt">
    @foreach ($summary as $s)
    <tr>
        <td>{{ $s['label'] }}</td>
        <td align="right">{{ $s['units'] }}</td>
    </tr>
    @endforeach
    <tr>
        <td></td>
        <td align="right"><b>{{ $summaryTotal }}</b></td>
    </tr>
</table>
<p>&#160;</p>
@endif

@foreach ($signatories as $s)
<p>{{ $s['label'] }}</p>
<p style="font-weight:bold">{{ strtoupper($s['name']) ?: '________________________' }}</p>
<p style="font-style:italic">{{ $s['title'] }}</p>
<p>&#160;</p>
@endforeach