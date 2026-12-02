<?php

namespace Database\Seeders;

use App\Models\Room;
use Illuminate\Database\Seeder;

class RoomLayoutSeeder extends Seeder
{
    public function run(): void
    {
        $rooms = [
            ['TEC 401', 'TEC Building', 4, 'lecture'],
            ['TEC 402', 'TEC Building', 4, 'lecture'],
            ['TEC 403', 'TEC Building', 4, 'lecture'],
            ['TEC 404', 'TEC Building', 4, 'lecture'],
            ['TEC 405', 'TEC Building', 4, 'lecture'],
            ['TEC 301', 'TEC Building', 3, 'laboratory'],
            ['TEC 302', 'TEC Building', 3, 'laboratory'],
            ['TEC 303', 'TEC Building', 3, 'laboratory'],
            ['TEC 304', 'TEC Building', 3, 'laboratory'],
            ['TEC 201', 'TEC Building', 2, 'lecture'],
            ['TEC 202', 'TEC Building', 2, 'lecture'],
            ['RW 305', 'RW Building', 3, 'laboratory'],
            ['RW 306', 'RW Building', 3, 'laboratory'],
        ];

        foreach ($rooms as [$name, $building, $floor, $type]) {
            $room = Room::firstOrNew(['name' => $name]);

            if (! $room->exists) {
                $room->forceFill([
                    'building' => $building,
                    'floor' => $floor,
                    'type' => $type,
                    'capacity' => 40,
                    'is_active' => true,
                ])->save();

                continue;
            }

            $fill = [];

            if (blank($room->building)) {
                $fill['building'] = $building;
            }

            if (blank($room->floor)) {
                $fill['floor'] = $floor;
            }

            if ($fill) {
                $room->forceFill($fill)->save();
            }
        }
    }
}