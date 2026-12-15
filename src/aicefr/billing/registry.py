"""Which payment gateways a deployment offers, built from its settings (D035, D075).

`AICEFR_PAYMENT_GATEWAYS` lists them in the order the buyer sees them. payOS
(D095, a bank transfer by VietQR) is the only one: D075 removed VNPay and MoMo,
D097 Stripe, D135 the in-app sandbox. Each one is built from its own settings;
one that cannot be built is left out, and why goes into a list of problems
written to the log, so a missing key reads as a sentence rather than as a
payment button that does nothing.

A gateway that moves real money (payOS, which has no test environment) runs
only when `AICEFR_PAYMENTS_LIVE` is on: selling for real is a decision, not a
default.
"""

from __future__ import annotations

from aicefr.billing.payos_gateway import API as PAYOS_API
from aicefr.billing.payos_gateway import PayosGateway
from aicefr.ports import PaymentGateway

KNOWN = ("payos",)


def build_gateways(settings) -> tuple[dict[str, PaymentGateway], list[str]]:
    """The gateways to offer, in order, and a sentence for each one left out or limited.

    `settings` is an `aicefr.config.Settings`.
    """
    gateways: dict[str, PaymentGateway] = {}
    problems: list[str] = []
    seen: set[str] = set()
    for name in settings.payment_gateways:
        if name in seen:
            continue
        seen.add(name)
        if name not in KNOWN:
            problems.append(f"Không có cổng thanh toán tên “{name}” (có: {', '.join(KNOWN)}).")
            continue
        try:
            gateway = _build(name, settings)
        except ValueError as e:
            problems.append(f"{_TITLES[name]} chưa bật: {e}.")
            continue
        if gateway.live and not settings.payments_live:
            problems.append(
                f"{gateway.title} chưa bật: cấu hình này thu tiền thật, cần đặt "
                "AICEFR_PAYMENTS_LIVE=on nếu thật sự muốn bán."
            )
            continue
        gateways[name] = gateway
    return gateways, problems


_TITLES = {"payos": "payOS"}


def _build(name: str, settings) -> PaymentGateway:
    if name == "payos":
        return PayosGateway(
            settings.payos_client_id,
            settings.payos_api_key,
            settings.payos_checksum_key,
            api=settings.payos_api_url or PAYOS_API,
        )
    raise ValueError(f"không có cổng thanh toán tên {name}")  # pragma: no cover - KNOWN
