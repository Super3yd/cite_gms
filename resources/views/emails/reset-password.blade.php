@php
    $embedLogo = function (string $file) use ($message) {
        $path = resource_path('js/assets/' . $file);

        return file_exists($path) ? $message->embed($path) : null;
    };

    $ucuLogo = $embedLogo('ucu-logo.png');
    $citeLogo = $embedLogo('cite-logo.png');
@endphp
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <meta name="supported-color-schemes" content="light">
    <title>Reset your password</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f4f6;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
        Use this link to choose a new password. It expires in {{ $minutes }} minutes.
    </div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f3f4f6;">
        <tr>
            <td align="center" style="padding:32px 16px;">

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
                       style="max-width:520px;background-color:#ffffff;border-top:4px solid #2563eb;border-radius:12px;">
                    <tr>
                        <td align="center" style="padding:32px 32px 8px 32px;">
                            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                                <tr>
                                    @if ($ucuLogo)
                                        <td valign="middle" style="padding-right:14px;">
                                            <img src="{{ $ucuLogo }}" alt="UCU" height="56" style="display:block;height:56px;width:auto;border:0;">
                                        </td>
                                    @endif
                                    @if ($ucuLogo && $citeLogo)
                                        <td valign="middle" style="width:1px;background-color:#e5e7eb;font-size:0;line-height:0;">&nbsp;</td>
                                    @endif
                                    @if ($citeLogo)
                                        <td valign="middle" style="padding-left:14px;">
                                            <img src="{{ $citeLogo }}" alt="CITE" height="46" style="display:block;height:46px;width:auto;border:0;">
                                        </td>
                                    @endif
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <tr>
                        <td align="center" style="padding:20px 32px 0 32px;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;">
                            <h1 style="margin:0;font-size:22px;line-height:28px;font-weight:700;color:#111827;">Reset your password</h1>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding:16px 32px 0 32px;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;font-size:15px;line-height:24px;color:#374151;">
                            <p style="margin:0 0 12px 0;">{{ !empty($name) ? 'Hi ' . $name . ',' : 'Hello,' }}</p>
                            <p style="margin:0;">
                                We received a request to reset the password for your {{ $accountLabel }} account.
                                Choose a new one with the button below.
                            </p>
                        </td>
                    </tr>

                    <tr>
                        <td align="center" style="padding:28px 32px 8px 32px;">
                            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                                <tr>
                                    <td align="center" bgcolor="#2563eb" style="border-radius:8px;">
                                        <a href="{{ $url }}" target="_blank"
                                           style="display:inline-block;padding:13px 32px;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
                                            Reset password
                                        </a>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding:16px 32px 0 32px;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;font-size:14px;line-height:22px;color:#6b7280;">
                            <p style="margin:0;">
                                This link works for {{ $minutes }} minutes. If you didn't ask for this, you can ignore
                                this email and your password will stay the same.
                            </p>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding:24px 32px 32px 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                                <tr>
                                    <td style="border-top:1px solid #e5e7eb;padding-top:16px;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;font-size:12px;line-height:18px;color:#6b7280;">
                                        Button not working? Copy this link into your browser:<br>
                                        <a href="{{ $url }}" style="color:#2563eb;word-break:break-all;">{{ $url }}</a>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                </table>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
                    <tr>
                        <td align="center" style="padding:20px 16px 0 16px;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;font-size:12px;line-height:18px;color:#9ca3af;">
                            © 2026 College of Information Technology Education<br>
                            CITE Grade Management System
                        </td>
                    </tr>
                </table>

            </td>
        </tr>
    </table>
</body>
</html>