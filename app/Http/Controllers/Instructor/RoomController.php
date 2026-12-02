<?php

namespace App\Http\Controllers\Instructor;

use App\Http\Controllers\Controller;
use App\Models\AcademicTerm;
use App\Models\ClassRecord;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;

class RoomController extends Controller
{
    private const OPEN_MINUTES = 420;

    private const CLOSE_MINUTES = 1200;

    private function normalize(string $room): string
    {
        return str_replace(' ', '-', strtoupper(trim($room)));
    }

    private function ordinal(int $n): string
    {
        $suffix = ($n % 100 >= 11 && $n % 100 <= 13) ? 'th' : (['th', 'st', 'nd', 'rd', 'th', 'th', 'th', 'th', 'th', 'th'][$n % 10]);

        return $n . $suffix;
    }

    private function roomData(object $room): array
    {
        return [
            'code' => $this->normalize($room->name),
            'name' => $room->name,
            'type' => $room->type === 'laboratory' ? 'lab' : 'lecture',
            'is_active' => (bool) $room->is_active,
        ];
    }

    private function buildings($rooms): array
    {
        return $rooms
            ->groupBy(fn ($room) => $room->building ?: 'Unassigned')
            ->map(function ($group, $name) {
                $floors = $group
                    ->groupBy(fn ($room) => (int) ($room->floor ?? 0))
                    ->sortKeysDesc()
                    ->map(fn ($floorRooms, $level) => [
                        'level' => (int) $level,
                        'label' => (int) $level > 0 ? $this->ordinal((int) $level) . ' Floor' : 'No floor set',
                        'rooms' => $floorRooms
                            ->sortBy('name', SORT_NATURAL | SORT_FLAG_CASE)
                            ->values()
                            ->map(fn ($room) => $this->roomData($room))
                            ->all(),
                    ])
                    ->values()
                    ->all();

                return [
                    'key' => Str::slug($name) ?: 'unassigned',
                    'name' => $name,
                    'floors' => $floors,
                ];
            })
            ->sortBy('name')
            ->values()
            ->all();
    }

    private function parseTime(string $value): ?int
    {
        if (! preg_match('/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i', trim($value), $m)) {
            return null;
        }

        $hour = (int) $m[1];
        $meridiem = strtoupper($m[3]);

        if ($meridiem === 'PM' && $hour !== 12) {
            $hour += 12;
        }
        if ($meridiem === 'AM' && $hour === 12) {
            $hour = 0;
        }

        return $hour * 60 + (int) $m[2];
    }

    private function parseRange(string $range): ?array
    {
        $parts = array_map('trim', explode('-', $range));

        if (count($parts) !== 2) {
            return null;
        }

        $start = $this->parseTime($parts[0]);
        $end = $this->parseTime($parts[1]);

        if ($start === null || $end === null || $end <= $start) {
            return null;
        }

        return ['start' => $start, 'end' => $end];
    }

    private function dayCodes(string $days): array
    {
        preg_match_all('/su|th|m|t|w|f|s/i', $days, $matches);

        return array_values(array_unique(array_map('strtoupper', $matches[0])));
    }

    private function sessions(int $userId, ?string $onlyRoom = null): array
    {
        $term = AcademicTerm::where('is_active', true)->first();

        if (! $term) {
            return [];
        }

        $records = ClassRecord::with(['subject', 'program', 'instructor'])
            ->where('academic_term_id', $term->id)
            ->get();

        $sessions = [];

        foreach ($records as $cr) {
            foreach ([['lecture', 'Lecture'], ['lab', 'Laboratory']] as [$prefix, $label]) {
                $room = $cr->{$prefix.'_room'};
                $days = $cr->{$prefix.'_days'};
                $time = $cr->{$prefix.'_time'};

                if (! $room || ! $days || ! $time) {
                    continue;
                }

                $code = $this->normalize($room);

                if ($code === 'TBA' || ($onlyRoom !== null && $code !== $onlyRoom)) {
                    continue;
                }

                $range = $this->parseRange($time);

                if (! $range) {
                    continue;
                }

                foreach ($this->dayCodes($days) as $day) {
                    $sessions[] = [
                        'room' => $code,
                        'day' => $day,
                        'start' => $range['start'],
                        'end' => $range['end'],
                        'timeLabel' => $time,
                        'type' => $label,
                        'classCode' => $cr->{$prefix.'_code'},
                        'subjectCode' => $cr->subject->code,
                        'subject' => $cr->subject->title,
                        'section' => trim("{$cr->program?->code} {$cr->year}-{$cr->block}"),
                        'instructor' => $cr->instructor?->name,
                        'mine' => $cr->instructor_id === $userId,
                    ];
                }
            }
        }

        return $sessions;
    }

    public function index(Request $request)
    {
        $rooms = DB::table('rooms')->orderBy('building')->orderByDesc('floor')->orderBy('name')->get();

        return Inertia::render('Instructor/Rooms/index', [
            'buildings' => $this->buildings($rooms),
            'sessions' => $this->sessions($request->user()->id),
            'openMinutes' => self::OPEN_MINUTES,
            'closeMinutes' => self::CLOSE_MINUTES,
            'hasTerm' => AcademicTerm::where('is_active', true)->exists(),
        ]);
    }

    public function show(Request $request, string $room)
    {
        $code = $this->normalize($room);

        $found = DB::table('rooms')->get()->first(fn ($r) => $this->normalize($r->name) === $code);

        abort_unless($found !== null, 404);

        $data = $this->roomData($found);
        $level = (int) ($found->floor ?? 0);

        return Inertia::render('Instructor/Rooms/show', [
            'room' => $data + [
                'building' => $found->building ?: 'Unassigned',
                'floor' => $level > 0 ? $this->ordinal($level) . ' Floor' : null,
            ],
            'sessions' => $this->sessions($request->user()->id, $code),
            'openMinutes' => self::OPEN_MINUTES,
            'closeMinutes' => self::CLOSE_MINUTES,
        ]);
    }
}