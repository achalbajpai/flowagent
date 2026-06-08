"""Builds and sends the approval email with signed approve/deny links."""

from __future__ import annotations

from html import escape

from app.db import repo
from app.hitl.sign import make_token
from app.nodes.email import send_email
from app.settings import get_settings

_FONT = "Satoshi,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
_BG = "#FCFCF9"
_SURFACE = "#FFFFFF"
_SURFACE_2 = "#F8F7F3"
_FG = "#1E1A16"
_FG_MUTED = "#76706C"
_BORDER = "#E3E1DD"
_BORDER_STRONG = "#D0CDC8"
_ACCENT = "#EC7C0E"
_ACCENT_FG = "#FEFCF4"


def _link(run_id: str, decision: str, ttl_seconds: int) -> str:
    token = make_token(run_id, decision, ttl_seconds)
    base = get_settings().api_base_url
    return f"{base}/approve/{token}"


def _button(url: str, label: str, bg: str, fg: str, border: str) -> str:
    return (
        f'<td bgcolor="{bg}" style="background-color:{bg};border:1px solid {border};'
        f'border-radius:8px;"><a href="{escape(url)}" target="_blank" '
        f'style="display:inline-block;padding:14px 32px;font-family:{_FONT};font-size:16px;'
        f'font-weight:700;line-height:20px;color:{fg};text-decoration:none;border-radius:8px;">'
        f"{label}</a></td>"
    )


def _html(
    workflow: str, message: str, approve_url: str, deny_url: str, expiry: str
) -> str:
    name = escape(workflow)
    panel = ""
    if message.strip():
        body = "<br>".join(escape(message).splitlines())
        panel = (
            f'<tr><td style="padding-top:24px;"><table role="presentation" width="100%" '
            f'cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="{_SURFACE_2}" '
            f'style="background-color:{_SURFACE_2};border:1px solid {_BORDER};border-radius:8px;'
            f"padding:18px 20px;font-family:{_FONT};font-size:16px;line-height:25px;"
            f'color:{_FG};">{body}</td></tr></table></td></tr>'
        )
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>Approval needed</title>
</head>
<body style="margin:0;padding:0;background-color:{_BG};">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">{name} is waiting for your decision.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="{_BG}" style="background-color:{_BG};">
<tr><td align="center" style="padding:40px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
<tr><td style="padding-bottom:20px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="28" height="28" align="center" valign="middle" bgcolor="{_ACCENT}" style="width:28px;height:28px;background-color:{_ACCENT};border-radius:8px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="10" height="10" bgcolor="{_ACCENT_FG}" style="width:10px;height:10px;background-color:{_ACCENT_FG};border-radius:3px;font-size:0;line-height:0;">&nbsp;</td></tr></table>
</td>
<td style="padding-left:10px;font-family:{_FONT};font-size:19px;font-weight:700;letter-spacing:-0.02em;color:{_FG};">flowagent</td>
</tr></table>
</td></tr>
<tr><td bgcolor="{_SURFACE}" style="background-color:{_SURFACE};border:1px solid {_BORDER};border-radius:12px;padding:36px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td style="font-family:{_FONT};font-size:12px;line-height:16px;font-weight:500;letter-spacing:0.16em;text-transform:uppercase;color:{_FG_MUTED};"><span style="display:inline-block;width:20px;height:1px;margin-right:8px;vertical-align:middle;background-color:{_ACCENT};"></span>Human approve</td></tr>
<tr><td style="padding-top:14px;font-family:{_FONT};font-size:30px;line-height:36px;font-weight:700;letter-spacing:-0.02em;color:{_FG};">Approval needed</td></tr>
<tr><td style="padding-top:8px;font-family:{_FONT};font-size:17px;line-height:26px;color:{_FG_MUTED};"><strong style="font-weight:700;color:{_FG};">{name}</strong> is waiting for your decision.</td></tr>
{panel}
<tr><td style="padding:28px 0;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
{_button(approve_url, "Approve", _ACCENT, _ACCENT_FG, _ACCENT)}
<td width="12" style="width:12px;">&nbsp;</td>
{_button(deny_url, "Deny", _SURFACE, _FG, _BORDER_STRONG)}
</tr></table>
</td></tr>
<tr><td style="padding-top:16px;border-top:1px solid {_BORDER};font-family:{_FONT};font-size:13px;line-height:20px;color:{_FG_MUTED};">These links expire in {expiry}, and each one works once.</td></tr>
</table>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>"""


async def send_approval_request(
    run_id: str, approver_email: str, message: str, timeout_hours: int
) -> None:
    ttl = timeout_hours * 3600
    approve_url = _link(run_id, "approved", ttl)
    deny_url = _link(run_id, "denied", ttl)
    run = await repo.get_run_graph(run_id)
    workflow = run["name"] if run else "Your workflow"
    expiry = f"{timeout_hours} hour" if timeout_hours == 1 else f"{timeout_hours} hours"

    html = _html(workflow, message, approve_url, deny_url, expiry)
    await send_email(approver_email, f"Approval needed: {workflow}", html)
