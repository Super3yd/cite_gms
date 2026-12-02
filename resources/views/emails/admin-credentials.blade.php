@php
    $ucuLogo = public_path('images/mail/ucu-logo.png');
    $citeLogo = public_path('images/mail/cite-logo.png');
    $firstName = $user->name;
@endphp
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Your CITE Admin Console account</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:32px 16px;">
        <tr>
            <td align="center">
                <table role="presentation" width="580" cellpadding="0" cellspacing="0" style="max-width:580px;width:100%;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
                    <tr>
                        <td style="padding:24px 32px;background:#ffffff;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                                <tr>
                                    <td width="90" align="left" valign="middle">
                                        @if (file_exists($ucuLogo))
                                            <img src="{{ $message->embed($ucuLogo) }}" alt="UCU" height="64" style="display:block;height:64px;width:auto;border:0;">
                                        @endif
                                    </td>
                                    <td align="center" valign="middle">
                                        <div style="font-size:15px;font-weight:bold;letter-spacing:0.05em;color:#0f172a;">URDANETA CITY UNIVERSITY</div>
                                        <div style="font-size:12px;color:#475569;margin-top:4px;">College of Information and Technology Education</div>
                                    </td>
                                    <td width="90" align="right" valign="middle">
                                        @if (file_exists($citeLogo))
                                            <img src="{{ $message->embed($citeLogo) }}" alt="CITE" height="64" style="display:block;height:64px;width:auto;border:0;margin-left:auto;">
                                        @endif
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    <tr>
                        <td style="background:#0f1b33;padding:16px 32px;">
                            <div style="font-size:16px;font-weight:bold;color:#ffffff;">CITE Admin Console</div>
                            <div style="font-size:12px;color:#cbd5e1;margin-top:2px;">Admin account</div>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:32px;">
                            <p style="margin:0 0 16px;font-size:16px;">Hello {{ $firstName }},</p>
                            <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#334155;">
                                An account has been created for you on the CITE Admin Console. Use the details below to sign in.
                            </p>
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;border-radius:8px;margin-bottom:24px;">
                                <tr>
                                    <td style="padding:16px 20px;font-size:14px;">
                                        <div style="color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:0.05em;">Role</div>
                                        <div style="font-weight:bold;margin:2px 0 14px;color:#0f172a;">{{ $roleLabel }}</div>
                                        @if ($program)
                                            <div style="color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:0.05em;">Assigned program</div>
                                            <div style="font-weight:bold;margin:2px 0 14px;color:#0f172a;">{{ $program }}</div>
                                        @endif
                                        <div style="color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:0.05em;">Login email</div>
                                        <div style="font-weight:bold;margin:2px 0 14px;color:#0f172a;">{{ $email }}</div>
                                        <div style="color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:0.05em;">Temporary password</div>
                                        <div style="font-weight:bold;margin-top:2px;font-family:Consolas,monospace;font-size:16px;color:#0f172a;">{{ $password }}</div>
                                    </td>
                                </tr>
                            </table>
                            <p style="margin:0 0 24px;">
                                <a href="{{ $loginUrl }}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-size:14px;font-weight:bold;padding:12px 28px;border-radius:8px;">Sign in</a>
                            </p>
                            <p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:#64748b;">
                                On the sign in page, choose <strong>{{ $roleLabel }}</strong> under "Sign in as" before you log in.
                            </p>
                            <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;">
                                You will be asked to change this password the first time you sign in. Do not share it with anyone.
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:16px 32px;border-top:1px solid #e2e8f0;background:#f8fafc;font-size:12px;color:#94a3b8;text-align:center;">
                            UCU - College of Information and Technology Education
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>