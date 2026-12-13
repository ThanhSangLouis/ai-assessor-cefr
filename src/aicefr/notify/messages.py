"""What the emails say (D079, D096, D109): a one-time code, the daily study
reminder, the result of a run-pack payment, an invitation to a class and word
to a class's teachers that a student joined.

Short, in Vietnamese: a plain-text part, and an HTML part drawn as one branded
card (owner, 07/11/2026: "make every email look good"). A code email says what
the code is for, how long it lasts and what to do if the reader did not ask
for it. A reminder says why it came and carries a one-click link to stop the
reminders, also as a List-Unsubscribe header. A payment email says what was
bought, for how much, through which gateway.
"""

from __future__ import annotations

import hashlib
import hmac
from html import escape
from urllib.parse import urlsplit

from aicefr.notify.email import Email

BRAND = "SpeakUp"
PURPOSE = {
    "reset": ("Mã đặt lại mật khẩu", "đặt lại mật khẩu"),
    "verify": ("Mã xác minh email", "xác minh email của tài khoản"),
}

# ---------------------------------------------------------------- the card
# Mail clients ignore <style> blocks, classes and most layout CSS, so every
# email is the same table with inline styles: a hidden preheader (the line the
# inbox shows), the coral band, the logo, a round mark, a title, a body, an
# optional table of facts, an optional button, a footer. The logo is the site's
# own PNG, so nothing is attached. Line breaks inside the markup are whitespace
# to a mail client, never layout.
INK, MUTED, LINE, SOFT, CORAL = "#1f2d28", "#56655e", "#e1e9df", "#f5f8f3", "#d9580b"
GREEN, RED = "#1f8a4c", "#c2362c"
MONO = "font-family:Menlo,Consolas,monospace"
COLOURS = {"ink": INK, "muted": MUTED, "line": LINE, "soft": SOFT, "coral": CORAL}

CARD_HTML = """\
<div style="display:none;max-height:0;overflow:hidden;opacity:0">{preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"
 style="background:{soft};font-family:Helvetica,Arial,sans-serif">
<tr><td align="center" style="padding:20px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"
 style="max-width:480px;background:#ffffff;border:1px solid {line};
 border-radius:14px;overflow:hidden">
<tr><td style="height:4px;background:{coral};line-height:4px;font-size:0">&nbsp;</td></tr>
<tr><td style="padding:14px 24px;border-bottom:1px solid {line}">{logo}<span
 style="vertical-align:middle;font-size:16px;font-weight:800;color:{ink};
 margin-left:8px">Speak<span style="color:{coral}">Up</span></span>
</td></tr>
<tr><td align="center" style="padding:20px 24px 4px">
<div style="width:40px;height:40px;line-height:40px;border-radius:20px;background:{mark_bg};
 color:#ffffff;font-size:15px;font-weight:800;text-align:center;margin:0 auto">{mark}</div>
<div style="font-size:19px;font-weight:800;color:{ink};margin-top:10px">{title}</div>
{greeting}{body}
</td></tr>
{rows}
<tr><td align="center" style="padding:2px 24px 22px">{actions}</td></tr>
<tr><td style="padding:12px 24px;background:{soft};color:{muted};font-size:12px;
 line-height:1.5;text-align:center">{note}<br>{footer}</td></tr>
</table>
</td></tr>
</table>"""

ROWS_HTML = """\
<tr><td style="padding:14px 24px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">{rows}</table>
</td></tr>"""

ROW_HTML = """\
<tr><td style="padding:7px 0;color:{muted};font-size:13px;border-top:1px solid {line};
 width:34%;vertical-align:top">{label}</td><td style="padding:7px 0;color:{ink};font-size:14px;
 line-height:1.45;border-top:1px solid {line};text-align:right">{value}</td></tr>"""

BUTTON_HTML = """\
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:18px auto 0">
<tr><td style="border-radius:10px;background:{coral}"><a href="{href}"
 style="display:inline-block;padding:11px 24px;color:#ffffff;font-weight:700;font-size:14px;
 text-decoration:none;border-radius:10px">{label}</a></td></tr></table>"""

# A mail client fetches the logo from the site. It cannot reach a machine's own
# address, so a local run draws this tile in place of a broken picture.
TILE_HTML = (
    '<span style="display:inline-block;width:28px;height:28px;line-height:28px;'
    "border-radius:8px;background:{coral};color:#ffffff;font-size:16px;font-weight:800;"
    'text-align:center;vertical-align:middle">S</span>'
)
LOCAL_HOSTS = ("localhost", "127.0.0.1", "::1", "0.0.0.0")  # noqa: S104 - a list to match, not a bind


def _logo(site: str) -> str:
    """The picture beside the name. Its alt text is empty: the name is written
    next to it, so a client that blocks pictures does not show the name twice."""
    if not site:
        return ""
    host = (urlsplit(site).hostname or "").lower()
    if host in LOCAL_HOSTS or host.endswith(".localhost"):
        return TILE_HTML.format(coral=CORAL)
    return (
        f'<img src="{escape(site)}/static/favicon.png" width="28" height="28" alt="" '
        'style="vertical-align:middle;border:0;border-radius:6px">'
    )


def _card(
    *,
    preheader: str,
    site: str,
    mark: str,
    mark_bg: str,
    title: str,
    name: str = "",
    body: str = "",
    rows: list[tuple[str, str]] | None = None,
    actions: str = "",
    note: str = "",
) -> str:
    """The HTML part of any email. `body`, `rows` values and `actions` are markup."""
    logo = _logo(site)
    greeting = '<div style="height:10px;line-height:10px;font-size:0">&nbsp;</div>'
    if name:
        style = f"font-size:14px;color:{MUTED};margin:4px 0 12px"
        greeting = f'<div style="{style}">Chào {escape(name)},</div>'
    table = ""
    if rows:
        lines = "".join(ROW_HTML.format(label=k, value=v, **COLOURS) for k, v in rows)
        table = ROWS_HTML.format(rows=lines)
    return CARD_HTML.format(
        preheader=escape(preheader),
        logo=logo,
        mark=mark,
        mark_bg=mark_bg,
        title=escape(title),
        greeting=greeting,
        body=body,
        rows=table,
        actions=actions,
        note=note,
        footer=BRAND + (f" · {escape(site.split('//')[-1])}" if site else ""),
        **COLOURS,
    )


def _button(label: str, href: str) -> str:
    return BUTTON_HTML.format(href=escape(href), label=escape(label), coral=CORAL)


def _muted(text: str) -> str:
    return f'<div style="font-size:15px;color:{MUTED};line-height:1.5">{escape(text)}</div>'


# ---------------------------------------------------------------- one-time codes


def code_email(
    to: str, purpose: str, code: str, minutes: int, site: str = "", name: str = ""
) -> Email:
    """A code to verify the address (sign-up) or to set a new password."""
    subject, what = PURPOSE[purpose]
    lines = [
        f"Mã để {what} của bạn là {code}.",
        f"Mã dùng được một lần, trong {minutes} phút.",
        "Nếu bạn không yêu cầu, hãy bỏ qua email này: tài khoản của bạn không thay đổi gì.",
    ]
    text = "\n\n".join(lines) + f"\n\n{BRAND}"
    box = (
        f'<div style="display:inline-block;margin:6px 0 10px;padding:14px 22px;border-radius:14px;'
        f"background:{SOFT};border:1px dashed {CORAL};{MONO};font-size:32px;font-weight:800;"
        f'letter-spacing:8px;color:{INK}">{escape(code)}</div>'
    )
    html = _card(
        preheader=f"Mã của bạn: {code} · dùng trong {minutes} phút",
        site=site,
        mark="&#128273;" if purpose == "reset" else "&#9993;",
        mark_bg=CORAL,
        title="Đặt lại mật khẩu" if purpose == "reset" else "Xác minh email",
        name=name,
        body=_muted(f"Nhập mã này để {what}:") + box + _muted(lines[1]),
        note=escape(lines[2]),
    )
    return Email(to=to, subject=f"{subject}: {code}", text=text, html=html)


def unsubscribe_token(secret: bytes, account_id: str) -> str:
    """Who to stop reminding, signed so no one can stop someone else's reminders."""
    mac = hmac.new(secret, account_id.encode(), hashlib.sha256).hexdigest()[:32]
    return f"{account_id}.{mac}"


def read_unsubscribe_token(secret: bytes, token: str) -> str | None:
    account_id, _, mac = (token or "").rpartition(".")
    if not account_id or not hmac.compare_digest(unsubscribe_token(secret, account_id), token):
        return None
    return account_id


def reminder_email(to: str, name: str, reasons: list[str], site: str, stop_url: str) -> Email:
    lines = [f"Chào {name},", *reasons, "Một bài ngắn hôm nay là đủ."]
    stop = "Không muốn nhận nhắc học qua email nữa? Tắt tại đây"
    text = "\n\n".join(lines) + f"\n\nVào học: {site}/practice\n\n{stop}: {stop_url}\n\n{BRAND}"
    reasons_html = "".join(
        f'<div style="margin:8px 0;padding:12px 14px;border-radius:12px;background:{SOFT};'
        f'color:{INK};font-size:14px;text-align:left">{escape(r)}</div>'
        for r in reasons
    )
    html = _card(
        preheader=reasons[0] if reasons else "Một bài ngắn hôm nay là đủ.",
        site=site,
        mark="&#127908;",
        mark_bg=CORAL,
        title="Hôm nay bạn chưa luyện nói",
        name=name,
        body=reasons_html + _muted("Một bài ngắn hôm nay là đủ."),
        actions=_button("Vào học", f"{site}/practice"),
        note=f'<a href="{escape(stop_url)}" style="color:{MUTED}">{escape(stop)}</a>',
    )
    return Email(
        to=to,
        subject="Hôm nay bạn chưa luyện nói",
        text=text,
        html=html,
        headers={
            "List-Unsubscribe": f"<{stop_url}>",
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
    )


def _dong(amount: int) -> str:
    return f"{amount:,}".replace(",", ".") + " đ"


def payment_email(to: str, name: str, order: dict, site: str) -> Email:
    """A paid order's receipt, or word that a payment did not go through (D096).

    Says what was bought, for how much, through which gateway and under which
    transaction number: what the buyer needs to recognise it, or to dispute it.
    Never a card, an account number or a password (BR-32).
    """
    order_id = order["order_id"]
    amount, gateway = _dong(int(order["amount_vnd"])), order["gateway_title"]
    paid = order["status"] == "paid"
    what = _bought(order)
    if paid:
        subject = f"Đã thanh toán {what} · {order_id}"
        lines = [
            f"Chào {name},",
            f"SpeakUp đã nhận {amount} cho {what} qua {gateway}.",
            _gained(order),
            f"Mã đơn: {order_id}"
            + (
                f" · Mã giao dịch: {order['bank_transaction_code']}"
                if order.get("bank_transaction_code")
                else ""
            ),
        ]
        link = ("Xem biên nhận", f"{site}/billing/orders/{order_id}/receipt") if site else None
    else:
        subject = f"Thanh toán chưa thành công · {order_id}"
        lines = [
            f"Chào {name},",
            f"Thanh toán {amount} cho {what} qua {gateway} chưa thành công.",
            "Không có lượt nào bị trừ hay được cộng. Bạn có thể đặt lại gói ở trang Lượt của tôi.",
            f"Mã đơn: {order_id}",
        ]
        link = ("Mở trang Lượt của tôi", f"{site}/credits") if site else None
    if not order.get("live"):
        lines.append("Đây là môi trường thử: không có tiền thật nào được chuyển.")
    lines.append("Nếu bạn không thực hiện giao dịch này, hãy báo ngay cho quản trị viên.")
    text = "\n\n".join(lines) + (f"\n\n{link[0]}: {link[1]}" if link else "") + f"\n\n{BRAND}"
    return Email(to=to, subject=subject, text=text, html=_payment_html(name, order, site, link))


def _bought(order: dict) -> str:
    """What an order bought, in a sentence: a run pack or (D114) a monthly plan."""
    runs = int(order["runs"])
    kind = order.get("order_type") or "pack"
    if kind in ("plan", "plan_upgrade") and order.get("plan_name"):
        return str(order["plan_name"]).replace("Gói", "gói", 1).replace("Nâng", "nâng", 1)
    return f"gói {runs} lượt"


def _gained(order: dict) -> str:
    """What reached the buyer once paid."""
    runs = int(order["runs"])
    kind = order.get("order_type") or "pack"
    if kind == "plan":
        days = order.get("days") or 30
        return f"Gói có {runs} lượt chấm bài nói trong {days} ngày, dùng ngay được."
    if kind == "plan_upgrade":
        return f"Gói tháng của bạn có thêm {runs} lượt, ngày hết hạn giữ nguyên."
    return f"{runs} lượt đã được cộng vào ví của bạn, dùng ngay được."


def _when(stamp: str | None) -> str:
    """An ISO time as Vietnam reads it: 07/11/2026 17:40."""
    from datetime import datetime

    from aicefr.practice.streak import LOCAL_TZ

    try:
        return datetime.fromisoformat(str(stamp)).astimezone(LOCAL_TZ).strftime("%d/%m/%Y %H:%M")
    except ValueError:
        return ""


def _payment_html(name: str, order: dict, site: str, link: tuple[str, str] | None) -> str:
    paid = order["status"] == "paid"
    runs, amount = int(order["runs"]), _dong(int(order["amount_vnd"]))
    plan = (order.get("order_type") or "pack") != "pack"
    unit = "bài" if plan else "lượt"
    if paid:
        body = (
            f'<div style="font-size:44px;line-height:1.1;font-weight:800;color:{CORAL}">+{runs}'
            f'<span style="font-size:20px;font-weight:700"> {unit}</span></div>'
            f'<div style="font-size:15px;color:{MUTED};margin-top:4px">'
            f"{escape(_gained(order)) if plan else 'đã vào ví của bạn'}</div>"
        )
    else:
        body = _muted("Không có lượt nào bị trừ hay được cộng.") + _muted(
            "Bạn có thể đặt lại gói bất cứ lúc nào."
        )
    if not order.get("live"):
        body += (
            '<div style="margin-top:16px;padding:8px 12px;border-radius:999px;'
            'background:#fff1d6;color:#b26a00;font-size:12px;font-weight:600;display:inline-block">'
            "Môi trường thử: không có tiền thật nào được chuyển</div>"
        )
    rows = [
        ("Số tiền", f"<b>{escape(amount)}</b>"),
        ("Gói", escape(str(order.get("plan_name") or f"{runs} lượt"))),
        ("Cổng", escape(str(order["gateway_title"]))),
    ]
    if when := _when(order.get("settled_at")):
        rows.append(("Thời gian", escape(when)))
    rows.append(("Mã đơn", f'<span style="{MONO}">{escape(order["order_id"])}</span>'))
    if order.get("bank_transaction_code"):
        reference = escape(str(order["bank_transaction_code"]))
        style = f"{MONO};font-size:12px;word-break:break-all"
        rows.append(("Mã giao dịch", f'<span style="{style}">{reference}</span>'))
    actions = _button(*link) if link else ""
    if link and paid and site:
        actions += (
            f'<div style="margin-top:14px"><a href="{escape(site)}/practice" '
            f'style="color:{CORAL};font-size:14px;font-weight:600;text-decoration:none">'
            "Luyện nói ngay &rarr;</a></div>"
        )
    return _card(
        preheader=f"Đã nhận {amount} · +{runs} {unit}" + ("" if plan else " vào ví")
        if paid
        else f"Đơn {amount} chưa thanh toán",
        site=site,
        mark="&#10003;" if paid else "!",
        mark_bg=GREEN if paid else RED,
        title="Thanh toán thành công" if paid else "Thanh toán chưa thành công",
        name=name,
        body=body,
        rows=rows,
        actions=actions,
        note="Nếu bạn không thực hiện giao dịch này, hãy báo ngay cho quản trị viên.",
    )


# ---------------------------------------------------------------- classes (D109)


def _pill(text: str, bg: str, fg: str) -> str:
    return (
        f'<span style="display:inline-block;padding:4px 12px;border-radius:999px;background:{bg};'
        f'color:{fg};font-size:12px;font-weight:700">{escape(text)}</span>'
    )


def _class_name(name: str) -> str:
    return (
        f'<div style="margin:10px auto 4px;padding:14px 18px;border-radius:14px;background:{SOFT};'
        f'border:1px solid {LINE};font-size:20px;font-weight:800;color:{INK}">{escape(name)}</div>'
    )


def class_invite_email(to: str, name: str, class_name: str, teacher: str, site: str) -> Email:
    """A teacher invited this student to a class; the student answers on /my-classes.

    Says who invites, to which class, what joining gives the class's teachers
    and that nothing happens until the student says yes.
    """
    link = f"{site}/my-classes" if site else ""
    lines = [
        f"Chào {name},",
        f"{teacher} mời bạn vào lớp \u201c{class_name}\u201d trên SpeakUp.",
        "Vào lớp thì giảng viên của lớp xem và duyệt được bài nói của bạn. "
        "Bạn rời lớp được bất cứ lúc nào.",
        "Bạn chỉ vào lớp khi tự bấm Vào lớp; không biết giảng viên này thì bỏ qua email.",
    ]
    text = "\n\n".join(lines) + (f"\n\nXem lời mời: {link}" if link else "") + f"\n\n{BRAND}"
    body = (
        _muted(f"{teacher} mời bạn vào lớp")
        + _class_name(class_name)
        + '<div style="height:10px;line-height:10px;font-size:0">&nbsp;</div>'
        + _pill("Chờ bạn trả lời", "#fff1d6", "#b26a00")
    )
    rows = [
        ("Giảng viên", f"<b>{escape(teacher)}</b>"),
        ("Khi vào lớp", "Giảng viên xem và duyệt bài nói của bạn"),
        ("Rời lớp", "Bất cứ lúc nào, ở trang Lớp của tôi"),
    ]
    html = _card(
        preheader=f"{teacher} mời bạn vào lớp {class_name}",
        site=site,
        mark="&#9993;",
        mark_bg=CORAL,
        title="Lời mời vào lớp",
        name=name,
        body=body,
        rows=rows,
        actions=_button("Xem lời mời", link) if link else "",
        note=escape(lines[3]),
    )
    return Email(to=to, subject=f"{teacher} mời bạn vào lớp {class_name}", text=text, html=html)


def class_joined_email(
    to: str,
    name: str,
    student: str,
    student_email: str,
    class_name: str,
    class_id: str,
    via: str,
    members: int,
    site: str,
) -> Email:
    """A student joined a class this teacher teaches, by its code or an invitation."""
    how = "Nhập mã lớp" if via == "code" else "Nhận lời mời"
    link = f"{site}/teach/classes/{class_id}" if site else ""
    lines = [
        f"Chào {name},",
        f"{student} ({student_email}) đã vào lớp \u201c{class_name}\u201d ({how.lower()}).",
        f"Lớp có {members} sinh viên. Từ giờ bạn xem và duyệt được bài nói của sinh viên này.",
        "Bạn nhận email này vì là giảng viên của lớp.",
    ]
    text = "\n\n".join(lines) + (f"\n\nMở lớp: {link}" if link else "") + f"\n\n{BRAND}"
    body = (
        f'<div style="font-size:20px;font-weight:800;color:{INK};margin-top:4px">'
        f"{escape(student)}</div>" + _muted("vừa vào lớp") + _class_name(class_name)
    )
    rows = [
        ("Email", f'<span style="{MONO};font-size:12px">{escape(student_email)}</span>'),
        ("Cách vào", _pill(how, "#e3f4ea", GREEN)),
        ("Sĩ số", f"<b>{members}</b> sinh viên"),
    ]
    html = _card(
        preheader=f"{student} vừa vào lớp {class_name} · sĩ số {members}",
        site=site,
        mark="+1",
        mark_bg=GREEN,
        title="Học viên mới vào lớp",
        name=name,
        body=body,
        rows=rows,
        actions=_button("Mở lớp", link) if link else "",
        note=escape(lines[3]),
    )
    return Email(to=to, subject=f"{student} vừa vào lớp {class_name}", text=text, html=html)


# ---------------------------------------------------------------- AI caps (SCRUM-172)

VN_ZONE = "Asia/Ho_Chi_Minh"
AMBER = "#b7791f"
ASK_BUDGET = "Đặt ngân sách trả phí ở trang Quản trị để chạy tiếp."
RAISE_BUDGET = "Nâng ngân sách ở trang Quản trị nếu cần."


def _vn_time(stamp: str | None) -> str:
    """A UTC stamp as Vietnam reads it: 15:00 ngày 06/12."""
    from datetime import datetime
    from zoneinfo import ZoneInfo

    if not stamp:
        return ""
    at = datetime.fromisoformat(stamp).astimezone(ZoneInfo(VN_ZONE))
    return f"{at:%H:%M} ngày {at:%d/%m}"


def _amount(value: float, unit: str) -> str:
    return (
        f"{value:,.2f} USD".replace(",", " ")
        if unit == "usd"
        else f"{int(value):,}".replace(",", ".")
    )


def coach_quota_email(to: str, name: str, notice: dict, site: str) -> Email:
    """A daily cap of the AI rewrite is near (80%) or reached (100%): what happens next."""
    level = str(notice.get("level", ""))
    unit = str(notice.get("unit", "requests"))
    used, cap = (
        _amount(float(notice.get("used", 0)), unit),
        _amount(float(notice.get("cap", 0)), unit),
    )
    reset = _vn_time(notice.get("resets_at"))
    budget = _amount(float(notice.get("budget_usd") or 0), "usd")
    free, full = level.startswith("free"), level.endswith("100")
    what = "lượt AI miễn phí" if free else "ngân sách AI trả phí"
    if free and full:
        title = "Đã hết lượt AI miễn phí hôm nay"
        then = (
            f"Các yêu cầu tiếp theo đang chạy bằng khoá trả phí, tối đa {budget} tới {reset}."
            if notice.get("overflow")
            else f"Học viên đang không tạo được bản viết lại tới {reset}. {ASK_BUDGET}"
        )
    elif free:
        title = "Sắp hết lượt AI miễn phí hôm nay"
        then = (
            f"Khi hết, hệ thống tự chạy tiếp bằng khoá trả phí, tối đa {budget} trong ngày."
            if notice.get("overflow")
            else f"Khi hết, học viên sẽ không tạo được bản viết lại. {ASK_BUDGET}"
        )
    elif full:
        title = "Đã hết ngân sách AI trả phí hôm nay"
        then = f"Học viên đang không tạo được bản viết lại tới {reset}. {RAISE_BUDGET}"
    else:
        title = "Sắp hết ngân sách AI trả phí hôm nay"
        then = f"Khi hết, học viên sẽ không tạo được bản viết lại tới ngày mai. {RAISE_BUDGET}"
    link = f"{site}/admin/ai" if site else ""
    lines = [
        f"Chào {name},",
        f"Hôm nay đã dùng {used} / {cap} {what}.",
        then,
        f"Hạn mức đặt lại lúc {reset}." if reset else "",
        "Bạn nhận email này vì là quản trị viên SpeakUp.",
    ]
    text = (
        "\n\n".join(x for x in lines if x)
        + (f"\n\nMở trang AI viết lại: {link}" if link else "")
        + f"\n\n{BRAND}"
    )
    body = (
        f'<div style="font-size:26px;font-weight:800;color:{INK};margin-top:4px">{escape(used)}'
        f'<span style="font-size:16px;color:{MUTED};font-weight:600"> / {escape(cap)}</span></div>'
        + _muted(what + " đã dùng hôm nay")
    )
    rows = [("Tiếp theo", escape(then))]
    if reset:
        rows.append(("Đặt lại lúc", f"<b>{escape(reset)}</b>"))
    html = _card(
        preheader=f"{title}: {used} / {cap}",
        site=site,
        mark="!" if full else "80%",
        mark_bg=RED if full else AMBER,
        title=title,
        name=name,
        body=body,
        rows=rows,
        actions=_button("Mở trang AI viết lại", link) if link else "",
        note=escape(lines[-1]),
    )
    return Email(to=to, subject=f"{title} ({used} / {cap})", text=text, html=html)
