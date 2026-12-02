<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Room;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class RoomController extends Controller
{
    private const OPEN_MINUTES = 420;

    private const CLOSE_MINUTES = 1200;

    public function index()
    {
        $rooms = Room::orderBy('building')->orderByDesc('floor')->orderBy('name')->get();

        return Inertia::render('Admin/Rooms/Index', [
            'buildings' => $this->buildings($rooms),
            'buildingNames' => $rooms->pluck('building')->filter()->unique()->values(),
            'sessions' => $this->sessions(),
            'openMinutes' => self::OPEN_MINUTES,
            'closeMinutes' => self::CLOSE_MINUTES,
            'hasTerm' => DB::table('academic_terms')->where('is_active', true)->exists(),
        ]);
    }

    public function show(Room $room)
    {
        $data = $this->roomData($room);
        $data['floorLabel'] = $room->floor ? $this->ordinal((int) $room->floor) . ' Floor' : null;

        return Inertia::render('Admin/Rooms/Show', [
            'room' => $data,
            'buildingNames' => Room::whereNotNull('building')->distinct()->orderBy('building')->pluck('building'),
            'sessions' => $this->sessions($data['code']),
            'openMinutes' => self::OPEN_MINUTES,
            'closeMinutes' => self::CLOSE_MINUTES,
        ]);
    }

    public function store(Request $request)
    {
        $room = new Room();
        $room->forceFill($this->validated($request))->save();

        return back()->with('success', 'Room added.');
    }

    public function update(Request $request, Room $room)
    {
        $room->forceFill($this->validated($request, $room->id))->save();

        return back()->with('success', 'Room updated.');
    }

    public function toggleAvailability(Room $room)
    {
        $room->forceFill(['is_active' => ! $room->is_active])->save();

        return back()->with('success', $room->is_active ? 'Room is available for scheduling.' : 'Room marked unavailable.');
    }

    public function destroy(Room $room)
    {
        try {
            $room->delete();
        } catch (\Throwable $e) {
            return back()->with('error', 'This room is used in a class schedule. Mark it unavailable instead.');
        }

        return redirect()->route('admin.rooms.index')->with('success', 'Room deleted.');
    }

    private function validated(Request $request, ?int $ignoreId = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:100', Rule::unique('rooms', 'name')->ignore($ignoreId)],
            'building' => ['nullable', 'string', 'max:100'],
            'floor' => ['nullable', 'integer', 'between:1,20'],
            'type' => ['required', Rule::in(['lecture', 'laboratory'])],
            'capacity' => ['required', 'integer', 'between:1,500'],
            'is_active' => ['required', 'boolean'],
        ]);
    }

    private function roomData(Room $room): array
    {
        return [
            'id' => $room->id,
            'code' => $this->normalize($room->name),
            'name' => $room->name,
            'type' => $room->type === 'laboratory' ? 'lab' : 'lecture',
            'capacity' => (int) $room->capacity,
            'is_active' => (bool) $room->is_active,
            'building' => $room->building,
            'floor' => $room->floor !== null ? (int) $room->floor : null,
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

    private function ordinal(int $n): string
    {
        $suffix = ($n % 100 >= 11 && $n % 100 <= 13) ? 'th' : (['th', 'st', 'nd', 'rd', 'th', 'th', 'th', 'th', 'th', 'th'][$n % 10]);

        return $n . $suffix;
    }

    private function normalize(string $room): string
    {
        return str_replace(' ', '-', strtoupper(trim($room)));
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

    private function sessions(?string $onlyRoom = null): array
    {
        $termId = DB::table('academic_terms')->where('is_active', true)->value('id');

        if (! $termId) {
            return [];
        }

        $records = DB::table('class_records as cr')
            ->join('subjects as s', 's.id', '=', 'cr.subject_id')
            ->leftJoin('programs as p', 'p.id', '=', 'cr.program_id')
            ->leftJoin('instructors as u', 'u.id', '=', 'cr.instructor_id')
            ->where('cr.academic_term_id', $termId)
            ->select('cr.*', 's.code as subject_code', 's.title as subject_title', 'p.code as program_code', 'u.name as instructor_name')
            ->get();

        $sessions = [];

        foreach ($records as $cr) {
            foreach ([['lecture', 'Lecture'], ['lab', 'Laboratory']] as [$prefix, $label]) {
                $room = $cr->{$prefix . '_room'};
                $days = $cr->{$prefix . '_days'};
                $time = $cr->{$prefix . '_time'};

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
                        'classCode' => $cr->{$prefix . '_code'},
                        'subjectCode' => $cr->subject_code,
                        'subject' => $cr->subject_title,
                        'section' => trim("{$cr->program_code} {$cr->year}-{$cr->block}"),
                        'instructor' => $cr->instructor_name,
                        'mine' => false,
                    ];
                }
            }
        }

        return $sessions;
    }
}