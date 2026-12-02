<?php

namespace App\Support;

class NameFormatter
{
    public static function name(?string $value): string
    {
        $value = trim(preg_replace('/\s+/', ' ', (string) $value));

        if ($value === '') {
            return '';
        }

        return preg_replace_callback(
            '/(^|[\s\-\'’.])(\p{L})/u',
            fn ($m) => $m[1] . mb_strtoupper($m[2]),
            mb_strtolower($value)
        );
    }

    public static function initial(?string $value): string
    {
        $letters = preg_replace('/[^\p{L}]/u', '', (string) $value);

        if ($letters === '') {
            return '';
        }

        return mb_strtoupper(mb_substr($letters, 0, 1)) . '.';
    }

    public static function extension(?string $value): string
    {
        $raw = rtrim(trim((string) $value), '.');

        if ($raw === '') {
            return '';
        }

        if (preg_match('/^(i{1,3}|iv|v|vi{0,3}|ix|x)$/i', $raw)) {
            return mb_strtoupper($raw);
        }

        return mb_strtoupper(mb_substr($raw, 0, 1)) . mb_strtolower(mb_substr($raw, 1)) . '.';
    }

    public static function splitFacultyName(?string $value): array
    {
        $empty = ['given_name' => '', 'middle_initial' => '', 'last_name' => '', 'extension_name' => ''];

        $raw = trim(preg_replace('/\s+/', ' ', (string) $value));

        if ($raw === '' || ! str_contains($raw, ',')) {
            return $empty;
        }

        [$last, $rest] = explode(',', $raw, 2);

        $tokens = array_values(array_filter(explode(' ', trim(str_replace(',', ' ', $rest)))));

        $extension = '';
        $initial = '';

        if (count($tokens) > 1 && preg_match('/^(jr\.?|sr\.?|ii|iii|iv|vi|vii|viii|ix)$/i', end($tokens))) {
            $extension = array_pop($tokens);
        }

        if (count($tokens) > 1 && preg_match('/^\p{L}\.?$/u', end($tokens))) {
            $initial = array_pop($tokens);
        }

        return [
            'given_name' => self::name(implode(' ', $tokens)),
            'middle_initial' => self::initial($initial),
            'last_name' => self::name($last),
            'extension_name' => self::extension($extension),
        ];
    }

    public static function faculty(array $data): array
    {
        $out = array_merge($data, [
            'given_name' => self::name($data['given_name'] ?? ''),
            'middle_initial' => self::initial($data['middle_initial'] ?? ''),
            'last_name' => self::name($data['last_name'] ?? ''),
            'extension_name' => self::extension($data['extension_name'] ?? ''),
            'email' => strtolower(trim((string) ($data['email'] ?? ''))),
        ]);

        if (array_key_exists('faculty_id', $data)) {
            $out['faculty_id'] = trim((string) $data['faculty_id']);
        }

        return $out;
    }
}