"""Every HTML page of the product: one document, drawn by React (D136).

No server-side templates any more. A page is the same short document for every
address: the stylesheets, a JSON block the shell reads (who is signed in, which
navigation item is "here", what the deployment offers), the screen's own root
element and props, and the scripts. The shell (frontend/src/shell) draws the
sidebar, the top bar, the footer, the notices and the toasts around the screen;
the screen's entry (student, teacher, admin, public) draws the screen.

Everything placed in the document is escaped here: attribute values with
`html.escape`, JSON with the characters that could end a <script> block
replaced, as Jinja's `tojson` once did.
"""

from __future__ import annotations

import json
from collections.abc import Iterable, Mapping
from html import escape

from fastapi import Request
from fastapi.responses import HTMLResponse

from aicefr.api.web import asset
from aicefr.storage.auth_repository import Account

# The cookie /usability sets while a browser takes part in the usability test (SCRUM-209).
USABILITY_COOKIE = "aicefr_usability"


def json_block(data: object) -> str:
    """JSON safe inside a <script> element, with the characters that could end it escaped."""
    text = json.dumps(data, sort_keys=True, ensure_ascii=False)  # the page is UTF-8
    for ch, code in (("<", "\\u003c"), (">", "\\u003e"), ("&", "\\u0026"), ("'", "\\u0027")):
        text = text.replace(ch, code)
    return text


def _attrs(values: Mapping[str, object]) -> str:
    out = []
    for name, value in values.items():
        if value is None or value is False:
            continue
        out.append(f" {name}" if value is True else f' {name}="{escape(str(value))}"')
    return "".join(out)


def _metered() -> bool:
    from aicefr.config import get_settings

    return get_settings().metering_enabled


def tour_of(account: Account | None) -> str | None:
    """The account the first-visit tour is remembered under, when it is shown (SCRUM-211)."""
    if account is None or account.role.value != "student" or account.must_change_password:
        return None
    return account.account_id


def shell_boot(
    request: Request, account: Account | None, nav: str, metering_notice: bool = True
) -> dict:
    """What the shell needs to draw the frame of the page (sidebar, header, notices)."""
    role = account.role.value if account else "guest"
    metered = _metered()
    data: dict = {
        "role": role,
        "nav": nav,
        "metered": metered,
        # SCRUM-221: the metering banner stays off the account, submit, lesson and receipt pages.
        "meteringNotice": metered
        and role == "student"
        and metering_notice
        and nav not in ("account", "submit"),
        # SCRUM-211: the first-visit tour, for a student who may use the app.
        "tour": tour_of(account) is not None,
        # SCRUM-209: the task panel follows a student or a visitor, never staff.
        "usability": bool(request.cookies.get(USABILITY_COOKIE))
        and nav != "usability"
        and role in ("guest", "student"),
        "account": None,
    }
    if account is not None:
        fresh = not account.must_change_password
        data["account"] = {
            "id": account.account_id,
            "displayName": account.display_name,
            "email": account.email or None,
            "avatarColor": account.avatar_color or None,
            "avatarIcon": account.avatar_icon or None,
            # On a temporary password the photo's address is refused (D028).
            "avatarImage": account.avatar_image if fresh else None,
            "mustChangePassword": account.must_change_password,
        }
    return data


def page(
    request: Request,
    *,
    title: str,
    account: Account | None,
    nav: str,
    entry: str,
    root: tuple[str, Mapping[str, object]] | None = None,
    props: Mapping[str, object] | None = None,
    styles: Iterable[str] = (),
    scripts: Iterable[str] = (),
    after: str = "",
    status_code: int = 200,
    metering_notice: bool = True,
) -> HTMLResponse:
    """The document of one page.

    `entry` is the Vite bundle that draws the screen (static/app/<entry>.js); `root`
    the id and data attributes of the element it draws into; `props` the JSON blocks
    the screen reads, by element id; `styles` the page's own stylesheets, `scripts`
    the classic scripts it shares (recorder.js, shadow.js), loaded before the module.
    """
    role = account.role.value if account else "guest"
    staff = role in ("teacher", "admin")
    boot = shell_boot(request, account, nav, metering_notice)
    tour = tour_of(account)

    head = [
        '<meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
        '<meta name="color-scheme" content="light dark">',
        f"<title>{escape(title)}</title>",
        # D031: the two Roboto subsets every Vietnamese page needs, asked for early.
        '<link rel="preload" href="/static/fonts/roboto-latin-wght-normal.woff2" as="font" '
        'type="font/woff2" crossorigin>',
        '<link rel="preload" href="/static/fonts/roboto-vietnamese-wght-normal.woff2" as="font" '
        'type="font/woff2" crossorigin>',
    ]
    if nav == "login":
        for weight in ("400", "600"):
            head.append(
                f'<link rel="preload" href="/static/fonts/poppins-latin-{weight}.woff2" as="font" '
                'type="font/woff2" crossorigin>'
            )
    sheets = ["style.css", *(["staff.css"] if staff else []), *styles]
    if tour:
        sheets.append("tour.css")
    if boot["usability"] or nav == "usability":
        sheets.append("usability.css")
    links = [f'<link rel="stylesheet" href="{escape(asset(s))}">' for s in dict.fromkeys(sheets)]
    if role == "student":  # SCRUM-221: the student layout, after style.css, on screens only
        links.insert(
            1,
            f'<link rel="stylesheet" href="{escape(asset("student_layout.css"))}" media="screen">',
        )
    head += links
    head += [
        f'<link rel="icon" href="{escape(asset("favicon.svg"))}" type="image/svg+xml">',
        # D088: installable as an app; the colour of the browser's bar on a phone.
        '<link rel="manifest" href="/manifest.webmanifest">',
        '<link rel="apple-touch-icon" href="/static/icons/apple-touch-icon.png">',
        '<meta name="theme-color" content="#1e3a5f">',
    ]
    # D028: an account on a temporary password can only choose a new one.
    if account is not None and account.must_change_password and nav != "account":
        head.append('<meta http-equiv="refresh" content="0;url=/account?first=1">')

    body_class = f"role-{role}" + (" has-sidebar" if account else "") + (" staff" if staff else "")
    body_attrs = {
        "class": body_class,
        "data-icons": asset("icons.svg"),
        # SCRUM-211: the first-visit tour, once per account per browser.
        "data-tour": tour,
    }

    screen = ""
    if root is not None:
        root_id, data = root
        screen = (
            f'<div id="{escape(root_id)}"{_attrs(data)}>'
            '<noscript><p class="notice notice-danger">Trang này cần bật JavaScript.</p>'
            "</noscript></div>"
        )
    blocks = [
        f'<script type="application/json" id="{escape(name)}">{json_block(value)}</script>'
        for name, value in {"shell-boot": boot, **(props or {})}.items()
    ]
    tail = [f'<script src="{escape(asset(s))}"></script>' for s in scripts]
    tail += [
        f'<script type="module" src="{escape(asset("app/shell.js"))}"></script>',
        f'<script type="module" src="{escape(asset(f"app/{entry}.js"))}"></script>',
    ]
    document = "\n".join(
        [
            "<!doctype html>",
            '<html lang="vi">',
            "<head>",
            *head,
            "</head>",
            f"<body{_attrs(body_attrs)}>",
            '<div id="shell-top"></div>',
            '<main id="main" tabindex="-1">',
            '<div id="shell-notices"></div>',
            screen + after,
            "</main>",
            '<div id="shell-bottom"></div>',
            *blocks,
            *tail,
            "</body>",
            "</html>",
        ]
    )
    return HTMLResponse(document, status_code=status_code)


def student_root(screen: str, busy: bool = True, **data: object) -> tuple[str, dict]:
    """The root of a student screen: `data` become data-* attributes (snake_case to kebab)."""
    return _root("student-root", screen, busy, data)


def teacher_root(screen: str, **data: object) -> tuple[str, dict]:
    return _root("teacher-root", screen, True, data)


def public_root(screen: str, **data: object) -> tuple[str, dict]:
    return _root("public-root", screen, True, data)


def _root(root_id: str, screen: str, busy: bool, data: Mapping[str, object]) -> tuple[str, dict]:
    attrs: dict[str, object] = {"data-screen": screen}
    attrs |= {f"data-{k.replace('_', '-')}": v for k, v in data.items()}
    if busy:
        attrs["aria-busy"] = "true"
    return root_id, attrs
