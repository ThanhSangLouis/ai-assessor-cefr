"""Every page of the product, drawn by the web service (D043).

A page is a template plus what the template must quote: who is signed in (from
the gateway), and the limits in force -- QC thresholds, upload size, the model's
band thresholds -- asked of the assessment service, so that a page never shows
one number while the machine applies another. The data on a page is fetched by
its script from the service that owns it.
"""

from __future__ import annotations

from dataclasses import dataclass
from urllib.parse import quote

from fastapi import APIRouter, Depends, Request
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse, Response

from aicefr.api.deps import ROLE_HOME, optional_account
from aicefr.api.web import STATIC_DIR, templates
from aicefr.auth import google, passwords
from aicefr.config import Settings
from aicefr.notify.email import sender_from
from aicefr.services import Peers
from aicefr.storage.auth_repository import (
    AVATAR_COLORS,
    AVATAR_ICONS,
    DAILY_GOALS,
    Account,
    Role,
)

router = APIRouter()


@dataclass
class Services:
    settings: Settings
    peers: Peers


_services: Services | None = None


def configure(services: Services) -> None:
    global _services
    _services = services


def svc() -> Services:
    if _services is None:  # pragma: no cover - configured when the service is built
        raise RuntimeError("web pages used before configure()")
    return _services


def _limits() -> dict:
    return svc().peers.assessment.page_limits()


def _page(request: Request, template: str, account: Account | None, nav: str, **extra):
    return templates.TemplateResponse(
        request, template, {"account": account, "nav_here": nav, **extra}
    )


def _login_gate(request: Request, account: Account | None) -> RedirectResponse | None:
    """Send a visitor to the login page, and back here once signed in.

    The data of these screens is refused by the API (401) anyway; without this
    a visitor saw the empty shell of a screen that could never fill.
    """
    if account is None:
        target = request.url.path + (f"?{request.url.query}" if request.url.query else "")
        return RedirectResponse(f"/login?next={quote(target)}", status_code=303)
    return None


def _admin_gate(request: Request, account: Account | None) -> RedirectResponse | None:
    """Keep the administrator's screens to administrators.

    Their data is already refused by the API (403), but the shell of the
    screen, its tabs and buttons, is nobody else's business either: a visitor
    goes to the login page and comes back here, another role goes to its own
    start page, and a temporary password is replaced first (D028).
    """
    if account is None:
        return RedirectResponse(f"/login?next={quote(request.url.path)}", status_code=303)
    if account.must_change_password:
        return RedirectResponse("/account?first=1", status_code=303)
    if account.role is not Role.ADMIN:
        return RedirectResponse(ROLE_HOME[account.role], status_code=303)
    return None


def _response_nav(account: Account | None) -> str:
    """Navigation item to mark on a page about one response.

    A student reaches it from their own list; a teacher from the review queue.
    """
    if account is not None and account.role in (Role.TEACHER, Role.ADMIN):
        return "queue"
    return "mine"


# ================================================================= everyone

# D088: SpeakUp installs on a phone or a computer as an app (PWA).
MANIFEST = {
    "name": "SpeakUp — Luyện nói tiếng Anh",
    "short_name": "SpeakUp",
    "description": "Luyện nói tiếng Anh theo CEFR, có kết quả và nhận xét cho từng bài nói.",
    "lang": "vi",
    "dir": "ltr",
    "start_url": "/",
    "scope": "/",
    "id": "/",
    "display": "standalone",
    "background_color": "#f5f6f8",
    "theme_color": "#1e3a5f",
    "icons": [
        {"src": "/static/icons/icon-192.png", "sizes": "192x192", "type": "image/png"},
        {"src": "/static/icons/icon-512.png", "sizes": "512x512", "type": "image/png"},
        {
            "src": "/static/icons/icon-maskable-512.png",
            "sizes": "512x512",
            "type": "image/png",
            "purpose": "maskable",
        },
    ],
}


@router.get("/manifest.webmanifest", include_in_schema=False)
def web_manifest() -> JSONResponse:
    return JSONResponse(
        MANIFEST,
        media_type="application/manifest+json",
        headers={"Cache-Control": "public, max-age=3600"},
    )


@router.get("/sw.js", include_in_schema=False)
def service_worker() -> Response:
    """The service worker, from the site's root so that it covers every page (D088).

    Never cached: a browser checks it for a new version on each visit anyway,
    and a stale worker is the one thing that can keep an old page alive.
    """
    return Response(
        (STATIC_DIR / "sw.js").read_text(encoding="utf-8"),
        media_type="text/javascript",
        headers={"Cache-Control": "no-cache", "Service-Worker-Allowed": "/"},
    )


@router.get("/", response_class=HTMLResponse, tags=["web"])
def page_home(request: Request, account: Account | None = Depends(optional_account)):
    """The submission screen; the product page for a visitor (D026).

    A teacher or an administrator, who has nothing to submit, goes to the start
    page of the role. The thresholds quoted are the ones in force.
    """
    lim = _limits()
    if account is None:
        return _page(
            request,
            "landing.html",
            None,
            "home",
            min_duration_s=lim["min_duration_s"],
            max_duration_s=lim["max_duration_s"],
            max_size_mib=lim["max_size_mib"],
        )
    if account.role in (Role.TEACHER, Role.ADMIN):
        return RedirectResponse(ROLE_HOME[account.role], status_code=303)
    return _page(
        request,
        "submit.html",
        account,
        "submit",
        prep_seconds=lim["prep_seconds"],
        min_duration_s=lim["min_duration_s"],
        max_duration_s=lim["max_duration_s"],
        sample_rate_hz=lim["sample_rate_hz"],
        max_size_mib=lim["max_size_mib"],
    )


@router.get("/login", response_class=HTMLResponse, tags=["web"])
def page_login(request: Request):
    """The login form, with Google next to it when this instance has it turned on (D029).

    `?google=<code>` says why a Google round trip came back here; only known
    codes are shown, as fixed sentences.
    """
    return templates.TemplateResponse(
        request,
        "login.html",
        {
            "nav_here": "login",
            "google_enabled": svc().settings.google_enabled,
            "google_signup": svc().settings.google_signup,
            # Outside production, say why the Google button is missing: a
            # teammate without the keys took it for a broken feature.
            "google_missing_hint": not svc().settings.is_production,
            "self_signup": svc().settings.self_signup,
            "google_error": google.MESSAGES.get(request.query_params.get("google", "")),
        },
    )


def _signed_out_page(request: Request, account: Account | None, template: str):
    """Sign-up and a forgotten password are for somebody signed out; a signed-in
    person goes to the start page of their role. Off with AICEFR_SELF_SIGNUP=0."""
    settings = svc().settings
    if not settings.self_signup:
        return RedirectResponse("/login", status_code=303)
    if account is not None:
        return RedirectResponse(ROLE_HOME.get(account.role, "/"), status_code=303)
    return templates.TemplateResponse(
        request,
        template,
        {
            "nav_here": "login",
            "min_length": passwords.MIN_LENGTH,
            "google_enabled": settings.google_enabled,
            "google_signup": settings.google_signup,
            "google_missing_hint": not settings.is_production,
            # D079: a forgotten password by a code sent to the email, when email is on.
            "email_on": sender_from(settings) is not None,
        },
    )


@router.get("/signup", response_class=HTMLResponse, tags=["web"])
def page_signup(request: Request, account: Account | None = Depends(optional_account)):
    """A student opens an account with a password (D065)."""
    return _signed_out_page(request, account, "signup.html")


@router.get("/forgot-password", response_class=HTMLResponse, tags=["web"])
def page_forgot(request: Request, account: Account | None = Depends(optional_account)):
    """A forgotten password: a code by email (D079); with email off, whom to ask."""
    return _signed_out_page(request, account, "forgot.html")


@router.get("/bands", response_class=HTMLResponse, tags=["web"])
def page_bands(request: Request, account: Account | None = Depends(optional_account)):
    """What A1 to C2 describe, and what the machine measures of each aspect (D028, D059).

    Open to visitors too: it explains a result, it does not show one. The five
    thresholds are those of the model in force, the same numbers `to_band` uses.
    """
    from aicefr.report.bands import page_rows
    from aicefr.scoring.band_map import band_spans

    lim = _limits()
    spans = [
        {"band": b.value, "low": None if lo == float("-inf") else lo,
         "high": None if hi == float("inf") else hi}
        for b, lo, hi in band_spans(lim["band_thresholds"])
    ]  # fmt: skip
    return _page(
        request,
        "bands.html",
        account,
        "bands",
        rows=page_rows(),
        spans=spans,
    )


@router.get("/payment-terms", response_class=HTMLResponse, tags=["web"])
def page_payment_terms(request: Request, account: Account | None = Depends(optional_account)):
    """What a run pack is and how it is paid; no refunds (D099, D102). Open to all."""
    from aicefr.billing.payments import PENDING_MINUTES
    from aicefr.config import get_settings

    return _page(
        request,
        "payment_terms.html",
        account,
        "credits",
        support_email=get_settings().support_email,
        pending_minutes=PENDING_MINUTES,
        passage_runs=f"{get_settings().price_passage_runs:g}",
    )


@router.get("/usability", response_class=HTMLResponse, tags=["web"])
def page_usability(
    request: Request,
    round: int = 1,
    account: Account | None = Depends(optional_account),
):
    """Where a participant of the usability test agrees and begins (SCRUM-209, TC2.7).

    Reached only from the link the team sends; no menu leads here. The tasks then
    show in a panel on every page while the browser takes part (base.html).
    """
    from aicefr.research.usability import STUDENT, tasks_of

    round_no = min(max(round, 1), 9)
    return _page(
        request,
        "usability.html",
        account,
        "usability",
        round_no=round_no,
        task_count=len(tasks_of(STUDENT)),
        minutes=15,
    )


@router.get("/terms", include_in_schema=False)
@router.get("/consent", include_in_schema=False)
def page_terms_gone() -> RedirectResponse:
    """The terms page and the consent screen before it are gone (D064); old links go home."""
    return RedirectResponse("/", status_code=301)


@router.get("/account", response_class=HTMLResponse, tags=["web"])
def page_account(request: Request, account: Account | None = Depends(optional_account)):
    """The signed-in person's own account: profile, security, history, data (D028, D029).

    `?google=<code>` reports how a Google round trip ended. Only known codes are
    shown, as fixed sentences: nothing typed into the URL reaches the page.
    """
    if account is None:
        return RedirectResponse("/login?next=/account", status_code=303)
    code = request.query_params.get("google", "")
    google_note = "Đã liên kết tài khoản Google." if code == "linked" else google.MESSAGES.get(code)
    return _page(
        request,
        "account.html",
        account,
        "account",
        min_length=passwords.MIN_LENGTH,
        home=ROLE_HOME.get(account.role, "/"),
        google_enabled=svc().settings.google_enabled,
        google_note=google_note,
        google_ok=code == "linked",
        avatar_icons=AVATAR_ICONS,
        avatar_colors=AVATAR_COLORS,
        daily_goals=DAILY_GOALS,
    )


# ================================================================= students


@router.get("/my-responses", response_class=HTMLResponse, tags=["web"])
def page_my_responses(request: Request, account: Account | None = Depends(optional_account)):
    """A student's own submission history. FR-04."""
    if (gate := _login_gate(request, account)) is not None:
        return gate
    return _page(request, "my_responses.html", account, "mine")


@router.get("/responses/{response_id}/progress", response_class=HTMLResponse, tags=["web"])
def page_progress(
    request: Request, response_id: str, account: Account | None = Depends(optional_account)
):
    """Processing progress screen. FR-05."""
    if (gate := _login_gate(request, account)) is not None:
        return gate
    return _page(request, "progress.html", account, _response_nav(account), response_id=response_id)


@router.get("/my-progress", response_class=HTMLResponse, tags=["web"])
def page_my_progress(request: Request, account: Account | None = Depends(optional_account)):
    """A student's own results over time. FR-27: "am I getting better", not "what happened"."""
    if (gate := _login_gate(request, account)) is not None:
        return gate
    return _page(request, "my_progress.html", account, "progress")


@router.get("/my-assignments", response_class=HTMLResponse, tags=["web"])
def page_my_assignments_gone():
    """Classes set no assessments any more (D075): the old address goes to the path."""
    return RedirectResponse("/practice", status_code=301)


@router.get("/my-classes", response_class=HTMLResponse, tags=["web"])
def page_my_classes(request: Request, account: Account | None = Depends(optional_account)):
    """A student's classes and invitations, and the join code box (D109)."""
    if (gate := _login_gate(request, account)) is not None:
        return gate
    if account.role is not Role.STUDENT:
        return RedirectResponse("/teach/classes", status_code=303)
    return _page(request, "my_classes.html", account, "my_classes")


@router.get("/teach/classes", response_class=HTMLResponse, tags=["web"])
def page_classes(request: Request, account: Account | None = Depends(optional_account)):
    """A teacher's classes and what each has been set (D054)."""
    if (gate := _login_gate(request, account)) is not None:
        return gate
    return _page(request, "classes.html", account, "classes", class_id="")


@router.get("/teach/classes/{class_id}", response_class=HTMLResponse, tags=["web"])
def page_class(
    request: Request, class_id: str, account: Account | None = Depends(optional_account)
):
    if (gate := _login_gate(request, account)) is not None:
        return gate
    return _page(request, "classes.html", account, "classes", class_id=class_id)


@router.get("/credits", response_class=HTMLResponse, tags=["web"])
def page_credits(request: Request, account: Account | None = Depends(optional_account)):
    """A learner's runs: what is left, what each recording cost, and the packs on sale (D053)."""
    if (gate := _login_gate(request, account)) is not None:
        return gate
    return _page(request, "credits.html", account, "credits")


@router.get("/practice", response_class=HTMLResponse, tags=["web"])
def page_practice(request: Request, account: Account | None = Depends(optional_account)):
    """The learner's lesson path: next lesson, today, reviews, units (D025, M13).

    The daily goal is chosen here, on the card that measures it (D068).
    """
    if (gate := _login_gate(request, account)) is not None:
        return gate
    return _page(request, "practice_path.html", account, "practice", daily_goals=DAILY_GOALS)


@router.get("/practice/review", response_class=HTMLResponse, tags=["web"])
def page_practice_review(request: Request, account: Account | None = Depends(optional_account)):
    """Today's spaced review (D025, M15). Declared before /practice/{task_id}."""
    if (gate := _login_gate(request, account)) is not None:
        return gate
    return _page(request, "lesson.html", account, "practice", mode="review", lesson_id="")


@router.get("/practice/lessons/{lesson_id}", response_class=HTMLResponse, tags=["web"])
def page_lesson(
    request: Request,
    lesson_id: str,
    account: Account | None = Depends(optional_account),
):
    """One lesson, step by step (D025, M14). A teacher always gets the draft as a preview.

    A teacher cannot record a learner's attempt, so the learner view would end
    in a refusal at the first step; the preview runs the same steps and stores
    nothing.
    """
    if (gate := _login_gate(request, account)) is not None:
        return gate
    lim = _limits()
    teacher_preview = account is not None and account.is_staff
    return _page(
        request,
        "lesson.html",
        account,
        "teach" if teacher_preview else "practice",
        mode="preview" if teacher_preview else "lesson",
        lesson_id=lesson_id,
        max_size_mib=lim["max_size_mib"],
        sample_rate_hz=lim["sample_rate_hz"],
        min_duration_s=lim["min_duration_s"],
    )


@router.get("/practice/phrases", response_class=HTMLResponse, tags=["web"])
def page_phrases(request: Request, account: Account | None = Depends(optional_account)):
    """The phrase book: phrases of the upgraded answers, a few due each day (D070)."""
    if account is None:
        return RedirectResponse("/login?next=/practice/phrases", status_code=303)
    return _page(request, "phrases.html", account, "practice")


@router.get("/responses/{response_id}/retell", response_class=HTMLResponse, tags=["web"])
def page_retell(
    request: Request, response_id: str, account: Account | None = Depends(optional_account)
):
    """Say the same task again, three times, shorter each time (D069)."""
    if account is None:
        return RedirectResponse(f"/login?next={quote(request.url.path)}", status_code=303)
    lim = _limits()
    return _page(
        request,
        "retell.html",
        account,
        "mine",
        response_id=response_id,
        min_duration_s=lim["min_duration_s"],
        max_size_mib=lim["max_size_mib"],
        sample_rate_hz=lim["sample_rate_hz"],
    )


@router.get("/responses/{response_id}/drill", response_class=HTMLResponse, tags=["web"])
def page_drill(
    request: Request, response_id: str, account: Account | None = Depends(optional_account)
):
    """Say again the words the machine heard unclearly in this recording (D089)."""
    if (gate := _login_gate(request, account)) is not None:
        return gate
    lim = _limits()
    return _page(
        request,
        "drill.html",
        account,
        "mine",
        response_id=response_id,
        max_size_mib=lim["max_size_mib"],
        sample_rate_hz=lim["sample_rate_hz"],
    )


@router.get("/practice/passage", response_class=HTMLResponse, tags=["web"])
def page_passage(request: Request, account: Account | None = Depends(optional_account)):
    """Read a passage written around the words still being said again (D090)."""
    if (gate := _login_gate(request, account)) is not None:
        return gate
    lim = _limits()
    return _page(
        request,
        "passage.html",
        account,
        "progress",
        max_size_mib=lim["max_size_mib"],
        sample_rate_hz=lim["sample_rate_hz"],
    )


# Declared after /practice/phrases and /practice/passage: the catch-all would
# otherwise send them to /practice.
@router.get("/practice/{task_id}", include_in_schema=False)
def page_practice_task_gone(task_id: str) -> RedirectResponse:
    """Practice tasks (D023) are folded into the lesson path (D068); old links go there."""
    return RedirectResponse("/practice", status_code=301)


@router.get("/responses/{response_id}", response_class=HTMLResponse, tags=["web"])
def page_report(
    request: Request, response_id: str, account: Account | None = Depends(optional_account)
):
    """Result report. The QC limits in force go to the page so that a rejection
    reason quotes the threshold actually applied, not a number copied into the
    script."""
    if (gate := _login_gate(request, account)) is not None:
        return gate
    lim = _limits()
    return _page(
        request,
        "report.html",
        account,
        _response_nav(account),
        response_id=response_id,
        min_duration_s=lim["min_duration_s"],
        max_duration_s=lim["max_duration_s"],
        max_size_mib=lim["max_size_mib"],
    )


# ================================================================= old addresses (SCRUM-165)
# Pages are named by what they are about (a response, the teaching area, practice),
# as Moodle and Canvas name theirs; who may open them is checked on every request,
# not read off the path. The addresses before the change still work: each answers
# 301 to its new place, keeping the query string, so links in emails sent, push
# notifications and bookmarks land where they used to.


def _moved(path: str, request: Request) -> RedirectResponse:
    query = request.url.query
    return RedirectResponse(f"{path}?{query}" if query else path, status_code=301)


@router.get("/report/{response_id}", include_in_schema=False)
def moved_report(response_id: str, request: Request) -> RedirectResponse:
    return _moved(f"/responses/{quote(response_id, safe='')}", request)


@router.get("/progress/{response_id}", include_in_schema=False)
def moved_progress(response_id: str, request: Request) -> RedirectResponse:
    return _moved(f"/responses/{quote(response_id, safe='')}/progress", request)


@router.get("/drill/{response_id}", include_in_schema=False)
def moved_drill(response_id: str, request: Request) -> RedirectResponse:
    return _moved(f"/responses/{quote(response_id, safe='')}/drill", request)


@router.get("/retell/{response_id}", include_in_schema=False)
def moved_retell(response_id: str, request: Request) -> RedirectResponse:
    return _moved(f"/responses/{quote(response_id, safe='')}/retell", request)


@router.get("/review", include_in_schema=False)
def moved_queue(request: Request) -> RedirectResponse:
    return _moved("/teach/review", request)


# Before /review/{response_id}, which would read "stats" as a response id.
@router.get("/review/stats", include_in_schema=False)
def moved_stats(request: Request) -> RedirectResponse:
    return _moved("/teach/stats", request)


@router.get("/review/{response_id}", include_in_schema=False)
def moved_review_one(response_id: str, request: Request) -> RedirectResponse:
    return _moved(f"/teach/review/{quote(response_id, safe='')}", request)


@router.get("/passage", include_in_schema=False)
def moved_passage(request: Request) -> RedirectResponse:
    return _moved("/practice/passage", request)


@router.get("/phrases", include_in_schema=False)
def moved_phrases(request: Request) -> RedirectResponse:
    return _moved("/practice/phrases", request)


@router.get("/forgot", include_in_schema=False)
def moved_forgot(request: Request) -> RedirectResponse:
    return _moved("/forgot-password", request)


# ================================================================= staff


# D115: each tab of the React admin screen has a path of its own, so a link, a
# bookmark and the back button land on that tab. Listed one by one rather than as
# "/admin/{tab}": a parameter would also catch /admin/study (the 301 below) and any
# made-up name; an unknown path stays a plain 404.
# SCRUM-165: /admin itself is the overview (health, figures, audit log), the way an
# admin console opens; the other six tabs follow in the order they are used.
ADMIN_TABS = ("accounts", "orders", "ai", "models", "config", "erasure", "usability")


@router.get("/admin", response_class=HTMLResponse, tags=["web"])
@router.get("/admin/accounts", response_class=HTMLResponse, include_in_schema=False)
@router.get("/admin/orders", response_class=HTMLResponse, include_in_schema=False)
@router.get("/admin/ai", response_class=HTMLResponse, include_in_schema=False)
@router.get("/admin/models", response_class=HTMLResponse, include_in_schema=False)
@router.get("/admin/config", response_class=HTMLResponse, include_in_schema=False)
@router.get("/admin/erasure", response_class=HTMLResponse, include_in_schema=False)
@router.get("/admin/usability", response_class=HTMLResponse, include_in_schema=False)
def page_admin(request: Request, account: Account | None = Depends(optional_account)):
    """Administration screen, one page for its tabs. FR-08, FR-35, FR-36; SCRUM-209."""
    return _admin_gate(request, account) or _page(request, "admin.html", account, "admin")


@router.get("/admin/ops", include_in_schema=False)
def moved_admin_ops(request: Request) -> RedirectResponse:
    """The operations tab became the overview at /admin (SCRUM-165)."""
    return _moved("/admin", request)


@router.get("/teach/stats", response_class=HTMLResponse, tags=["web"])
def page_cohort_stats(request: Request, account: Account | None = Depends(optional_account)):
    """Class-level statistics for teachers. FR-29."""
    if (gate := _login_gate(request, account)) is not None:
        return gate
    return _page(request, "cohort_stats.html", account, "stats")


@router.get("/teach/review/{response_id}", response_class=HTMLResponse, tags=["web"])
def page_review_one(
    request: Request, response_id: str, account: Account | None = Depends(optional_account)
):
    """Single-response review screen, two-column layout. FR-30, FR-31."""
    if (gate := _login_gate(request, account)) is not None:
        return gate
    return _page(request, "review_one.html", account, "queue", response_id=response_id)


@router.get("/teach/review", response_class=HTMLResponse, tags=["web"])
def page_queue(request: Request, account: Account | None = Depends(optional_account)):
    if (gate := _login_gate(request, account)) is not None:
        return gate
    return _page(request, "queue.html", account, "queue")


@router.get("/rate", include_in_schema=False)
@router.get("/rate/{assignment_id}", include_in_schema=False)
@router.get("/admin/study", include_in_schema=False)
def page_research_gone() -> RedirectResponse:
    """The blind rating (D030) and the feedback study (D040) are gone (D078)."""
    return RedirectResponse("/", status_code=301)


@router.get("/teach/tasks", response_class=HTMLResponse, tags=["web"])
def page_teach_tasks(request: Request, account: Account | None = Depends(optional_account)):
    """The assessment prompts by band: add, reword, retire (D076)."""
    if (gate := _login_gate(request, account)) is not None:
        return gate
    if account.role is Role.STUDENT:
        return RedirectResponse(ROLE_HOME[account.role], status_code=303)
    return _page(request, "teach_tasks.html", account, "tasks")


@router.get("/teach", response_class=HTMLResponse, tags=["web"])
def page_teach(request: Request, account: Account | None = Depends(optional_account)):
    """Teachers author paths, units and lessons (D025, M16)."""
    if (gate := _login_gate(request, account)) is not None:
        return gate
    return _page(request, "teach_paths.html", account, "teach")


@router.get("/teach/insights", include_in_schema=False)
def page_teach_insights_gone() -> RedirectResponse:
    """The path insights screen (D025, M18) was removed (SCRUM-182): its address opens the
    class statistics, which shared its sidebar entry. Its API went the same day (FR-49)."""
    return RedirectResponse("/teach/stats", status_code=301)


@router.get("/teach/lessons/{lesson_id}", response_class=HTMLResponse, tags=["web"])
def page_teach_lesson(
    request: Request, lesson_id: str, account: Account | None = Depends(optional_account)
):
    """The lesson builder (D025, M17)."""
    if (gate := _login_gate(request, account)) is not None:
        return gate
    return _page(
        request,
        "teach_lesson.html",
        account,
        "teach",
        lesson_id=lesson_id,
        max_size_mib=_limits()["max_size_mib"],
    )
