<?php

namespace App\Console\Commands;

use App\Services\CurriculumSync;
use Illuminate\Console\Command;

class SyncCurriculum extends Command
{
    protected $signature = 'curriculum:sync {--apply : Write the changes. Without this option only a preview is shown.}';

    protected $description = 'Sync the admin curriculum into the subjects the instructor side uses';

    public function handle(CurriculumSync $sync): int
    {
        $apply = (bool) $this->option('apply');
        $report = $sync->run($apply);

        $titles = [
            'created' => 'New subjects',
            'updated' => 'Subjects whose details change (also affects existing classes)',
            'moved' => 'Subjects moved to another year or semester',
            'unlinked' => 'Removed from the instructor list (existing classes keep them)',
        ];

        foreach ($titles as $key => $title) {
            $this->newLine();
            $this->info($title . ': ' . count($report[$key]));

            foreach ($report[$key] as $line) {
                $this->line('  ' . $line);
            }
        }

        $this->newLine();
        $this->comment($apply ? 'Applied.' : 'Preview only. Run again with --apply to write these changes.');

        return self::SUCCESS;
    }
}