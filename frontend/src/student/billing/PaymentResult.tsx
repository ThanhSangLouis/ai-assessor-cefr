// Where the gateway sends the browser back (SCRUM-174, D033, D035). The server has already
// applied the result the gateway vouched for; this page shows the order's state as the
// approved design draws it. The art is placed by the bounds of resultLayout.ts, for the
// viewport and theme on screen; the words come from result.ts.
import { type CSSProperties, useSyncExternalStore } from "react";
import { Icon } from "../../ui/Icon";
import { canRetry, creditNote, glyphOf, groupDots, isPlain, resultKey, summaryOf, titleOf, unitOf, withFacts } from "./result";
import { illustrationLayouts, resultLayouts, type Box } from "./resultLayout";

/** What the server hands the page as one JSON block (billing/payment_result props). */
export interface ResultProps {
  state: string;
  test: boolean;
  gateway: string;
  signedIn: boolean;
  supportEmail: string | null;
  order: null | {
    orderId: string;
    amount: string;
    runs: number;
    credited: boolean;
    orderType: string | null;
    gatewayTitle: string;
    settledAt: string;
  };
}

const ART = "/static/billing/payment-result/";
const WAVES = ["swell", "crown", "glint", "side", "foot", "hem", "accent"];

const boundsOf = (c: Box | undefined): CSSProperties | undefined =>
  c ? ({ "--x": c[0], "--y": c[1], "--w": c[2], "--h": c[3] } as CSSProperties) : undefined;

const subscribeMedia = (query: string) => (onChange: () => void) => {
  const list = window.matchMedia(query);
  list.addEventListener("change", onChange);
  return () => list.removeEventListener("change", onChange);
};
const mediaNow = (query: string) => () => window.matchMedia(query).matches;

/** The viewport, as the art is cut for it: a phone under 900 CSS pixels. */
function useMedia(query: string): boolean {
  return useSyncExternalStore(subscribeMedia(query), mediaNow(query), () => false);
}

const subscribeTheme = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
};
const isDark = () => document.documentElement.getAttribute("data-theme") === "dark";

/** The theme the page is shown in, which the art is cut for too. */
function useDark(): boolean {
  return useSyncExternalStore(subscribeTheme, isDark, () => false);
}

export function PaymentResult({ props }: { props: ResultProps }) {
  const dark = useDark();
  const mobile = useMedia("(max-width: 900px)");
  const key = resultKey(props.state);
  const paid = key === "paid";
  const env = `${mobile ? "mobile" : "desktop"}-${dark ? "dark" : "light"}`;
  const layout = resultLayouts[env]?.[key];
  const art = illustrationLayouts[env]?.[key];
  const plain = isPlain(key, dark, mobile);
  const { first, second } = titleOf(key, props.gateway);
  const order = props.order;
  const orderId = order?.orderId ?? "";
  const unit = unitOf(order?.orderType);
  const credited = !!order?.credited;
  const crop = (part: string) => `${ART}crops/${env}-${key}-${part}.webp`;

  return (
    <div className={`pr-page${props.signedIn ? "" : " pr-guest"}`} data-state={key}>
      <div className="pr-background" aria-hidden="true">
        {WAVES.map((wave) => (
          <span key={wave} className={`pr-wave pr-wave--${wave}`} />
        ))}
      </div>
      <div className="pr-stage" id="stage">
        <figure className="pr-illustrations" aria-hidden="true">
          <img className="pr-illustration" id="character-art" alt="" loading="lazy" src={crop("character")} style={boundsOf(art?.character)} />
          <img className="pr-illustration" id="badge-art" alt="" loading="lazy" src={crop("badge")} style={boundsOf(art?.badge)} />
          <svg className="pr-illustration pr-sparks" id="badge-sparks" viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false" style={boundsOf(art?.badge)}>
            <path d="M3 35l-9-8M0 47l-11-4M92 29l8-10M97 40l10-5" />
            <path className="pr-spark-star" d="M99 8q3-1 4-6q1 5 4 6q-3 1-4 6q-1-5-4-6Z" />
          </svg>
        </figure>

        <a className="pr-back" href="/credits" id="wallet-back">
          <Icon name="chevron-left" />
          <span>Lượt dùng của tôi</span>
        </a>

        {props.test ? (
          <p className="pr-notice" id="notice">
            Môi trường thử{props.gateway ? ` · ${props.gateway}` : ""} · Không có tiền thật
          </p>
        ) : paid && !props.signedIn ? (
          <p className="pr-notice" id="notice">
            Phiên đã hết · Đăng nhập để xem biên nhận
          </p>
        ) : null}

        <h1
          className={`pr-title${plain ? " pr-title-simple" : ""}`}
          id="result-title"
          tabIndex={-1}
          aria-label={second ? `${first} ${second}` : first}
          style={boundsOf(layout?.title)}
        >
          {first}
          {second && (
            <>
              {" "}
              <span>{second}</span>
            </>
          )}
        </h1>

        {paid && (
          <div className="pr-gain pr-panel" id="gain" style={boundsOf(layout?.gain)}>
            <strong id="credit-value">
              +{groupDots(order?.runs ?? 0)} {unit}
            </strong>
            <span id="credit-note">
              {credited && <Icon name="wallet" />}
              <span>{creditNote(unit, credited)}</span>
            </span>
            <img id="coins" alt="" src={`${ART}${env}-coins.webp`} />
          </div>
        )}

        <section className="pr-card pr-panel" id="result-card" aria-labelledby={paid ? "details-title" : "result-title"} style={boundsOf(layout?.card)}>
          {paid ? (
            <h2 id="details-title">
              <span className="pr-tile">
                <Icon name="list" />
              </span>
              Chi tiết giao dịch
            </h2>
          ) : (
            <p id="state-summary">
              <span className="pr-tile">
                <Icon name={glyphOf(key)} />
              </span>
              <span>
                {key === "pending" ? (
                  <>
                    Đơn <strong>{orderId}</strong> sẽ tự cập nhật khi cổng báo về.
                  </>
                ) : (
                  summaryOf(key, props.gateway, orderId)
                )}
              </span>
            </p>
          )}

          {(paid || withFacts(key)) && (
            <dl className="pr-facts" id="facts">
              <div className="pr-fact">
                <dt>
                  <span className="pr-tile">
                    <Icon name="coins" />
                  </span>
                  <span className="pr-fact-label">Số tiền</span>
                </dt>
                <dd>{order?.amount ?? ""}</dd>
              </div>
              {paid ? (
                <>
                  <div className="pr-fact">
                    <dt>
                      <span className="pr-tile">
                        <Icon name="wallet" />
                      </span>
                      <span className="pr-fact-label">Cổng thanh toán</span>
                    </dt>
                    <dd>{order?.gatewayTitle ?? ""}</dd>
                  </div>
                  <div className="pr-fact">
                    <dt>
                      <span className="pr-tile">
                        <Icon name="barcode" />
                      </span>
                      <span className="pr-fact-label">Mã đơn</span>
                    </dt>
                    <dd>{orderId}</dd>
                  </div>
                  <div className="pr-fact">
                    <dt>
                      <span className="pr-tile">
                        <Icon name="calendar" />
                      </span>
                      <span className="pr-fact-label">Thời gian thanh toán</span>
                    </dt>
                    <dd>{order?.settledAt ?? ""}</dd>
                  </div>
                </>
              ) : (
                <div className="pr-fact">
                  <dt>
                    <span className="pr-tile">
                      <Icon name="list" />
                    </span>
                    <span className="pr-fact-label">Mã đơn</span>
                  </dt>
                  <dd>{orderId}</dd>
                </div>
              )}
            </dl>
          )}

          <div className="pr-actions" id="actions">
            {paid ? (
              <>
                <a className="pr-button pr-primary" href="/practice">
                  <Icon name="mic" />
                  <span>Luyện nói ngay</span>
                  <Icon name="arrow-right" />
                </a>
                <a className="pr-button pr-receipt" href={`/billing/orders/${encodeURIComponent(orderId)}/receipt`}>
                  <Icon name="printer" />
                  <span>Xem biên nhận</span>
                </a>
              </>
            ) : (
              <a className={`pr-button ${plain ? "pr-plain" : "pr-primary"}`} href="/credits" data-dark-plain={key === "failed" ? "" : undefined}>
                <span>{canRetry(key) ? "Đặt lại gói" : "Lượt dùng của tôi"}</span>
                {key === "pending" && <Icon name="arrow-right" />}
              </a>
            )}
          </div>
        </section>

        {paid && (
          <section className="pr-support pr-panel" id="support" aria-labelledby="support-title" style={boundsOf(layout?.support)}>
            <h2 id="support-title">
              <span className="pr-tile">
                <Icon name="headphones" />
              </span>
              Hỗ trợ thanh toán
            </h2>
            <p>Lượt đã mua không hoàn tiền. Sự cố thanh toán được xử lý bằng cách bù lượt.</p>
            <p className="pr-support-links">
              {props.supportEmail && (
                <a href={`mailto:${props.supportEmail}?subject=${encodeURIComponent(`Hỗ trợ đơn ${orderId}`)}`}>
                  Gửi email hỗ trợ
                  <Icon name="chevron-right" />
                </a>
              )}
              <a href="/payment-terms">
                Xem điều khoản và cách liên hệ
                <Icon name="chevron-right" />
              </a>
            </p>
            <img id="support-art" alt="" src={`${ART}${env}-support.webp`} />
          </section>
        )}
      </div>
    </div>
  );
}
