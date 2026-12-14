// Biên nhận (SCRUM-175, D033, D075): a receipt for a paid order, to print or save as PDF on
// A4. It is not a VAT invoice, and it says so. The print button opens the browser's print
// dialog; the print sheet hides the screen's shell and buttons (billing_receipt.css).
import { useState } from "react";
import { CAST } from "../path/mascots";
import { vnd } from "./model";
import { Icon } from "../../ui/Icon";

export interface ReceiptProps {
  orderId: string;
  /** A sandbox payment: it says it has no value. */
  test: boolean;
  amount: string;
  amountVnd: number;
  orderType: string;
  tier: string | null;
  planName: string;
  runs: number;
  gatewayTitle: string;
  createdAt: string;
  settledAt: string;
  transactionCode: string | null;
  buyerName: string;
  supportEmail: string | null;
  admin: boolean;
}

function CopyCode({ value, label, full = false }: { value: string; label: string; full?: boolean }) {
  const [error, setError] = useState(false);
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setError(false);
    } catch {
      setError(true);
    }
  }
  return (
    <span className="receipt-copy-wrap">
      <button type="button" className={full ? "receipt-cta" : "receipt-copy"} aria-label={label}
        title={label} onClick={copy} onBlur={() => setCopied(false)}>
        {copied ? <Icon name="check" /> : (
          <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <rect x="8" y="8" width="13" height="13" rx="3" />
            <path d="M15 5V4a2 2 0 0 0-2-2H5a3 3 0 0 0-3 3v8a2 2 0 0 0 2 2h1" />
          </svg>
        )}
        {full && (copied ? "Đã sao chép" : label)}
      </button>
      <span role="status" className={error ? "receipt-error" : "visually-hidden"}>
        {error ? "Hãy chọn mã và sao chép thủ công." : copied ? "Đã sao chép" : ""}
      </span>
    </span>
  );
}

export function ReceiptScreen({ props: p }: { props: ReceiptProps }) {
  const subject = encodeURIComponent(`Hỗ trợ đơn ${p.orderId}`);
  const art = p.orderType === "pack" ? (p.runs >= 30 ? "coins-4" : "coins-1")
    : p.tier === "pro" ? "chest-pro" : "chest-plus";
  return (
    <div className="receipt-page">
      <div className="receipt-container">
        <header className="receipt-toolbar">
          <img src={CAST.B1?.art} width={92} height={92} alt="" />
          <div className="receipt-heading">
            <h1><span>Biên nhận</span> thanh toán</h1>
            <p>Thông tin chi tiết giao dịch của bạn</p>
          </div>
          <a className="receipt-back" href="/credits"><Icon name="chevron-left" /> Lượt dùng của tôi</a>
        </header>
        <div className="receipt-grid">
          <article className="receipt-paper" aria-label="Biên nhận thanh toán">
            <div className="receipt-print-heading">SpeakUp<h2>Biên nhận thanh toán</h2></div>
            <div className="receipt-total">
              <div>
                <span>Tổng thanh toán</span>
                <strong>{p.amount}</strong>
              </div>
              <span className="receipt-paid"><Icon name="check" /> Đã thanh toán</span>
            </div>
            <div className="receipt-order">
              <span>Mã đơn hàng</span>
              <strong id="order-code">{p.orderId}</strong>
              <CopyCode value={p.orderId} label="Sao chép mã đơn hàng" />
            </div>
            {p.test && <p className="receipt-sandbox" id="sandbox">Môi trường thử · Không có giá trị thanh toán</p>}
            <section aria-labelledby="line-title" className="receipt-lines">
              <h2 id="line-title"><Icon name="layers" /> Chi tiết đơn hàng</h2>
              <div className="receipt-product">
                <img src={`/static/billing/credits/${art}.webp`} alt="" width={56} height={56} />
                <div>
                  <strong id="plan">{p.planName}</strong>
                  <p>{p.runs} lượt{p.runs > 0 && p.orderType !== "plan_upgrade" && ` · ${vnd(Math.round(p.amountVnd / p.runs))} / lượt`}</p>
                </div>
                <strong>{p.amount}</strong>
              </div>
            </section>
            <section className="receipt-info" aria-labelledby="transaction-title">
              <h2 id="transaction-title">
                <Icon name="shield" />
                Thông tin giao dịch
              </h2>
              <dl>
                <div className="receipt-fact">
                  <dt>
                    <Icon name="user" />
                    <span>Bên mua</span>
                  </dt>
                  <dd>{p.buyerName}</dd>
                </div>
                <div className="receipt-fact">
                  <dt>
                    <Icon name="home" />
                    <span>Bên bán</span>
                  </dt>
                  <dd>SpeakUp</dd>
                </div>
                <div className="receipt-fact">
                  <dt>
                    <Icon name="shield" />
                    <span>Cổng thanh toán</span>
                  </dt>
                  <dd>
                    {p.gatewayTitle}
                    {p.test && " · thử"}
                  </dd>
                </div>
                <div className="receipt-fact">
                  <dt>
                    <Icon name="clock" />
                    <span>Đặt lúc</span>
                  </dt>
                  <dd>{p.createdAt}</dd>
                </div>
                <div className="receipt-fact">
                  <dt>
                    <Icon name="check" />
                    <span>Thanh toán lúc</span>
                  </dt>
                  <dd>{p.settledAt}</dd>
                </div>
                <div className="receipt-fact">
                  <dt>
                    <Icon name="file-check" />
                    <span>Mã giao dịch</span>
                  </dt>
                  <dd>{p.transactionCode ?? "—"}
                    {p.transactionCode && <CopyCode value={p.transactionCode} label="Sao chép mã giao dịch" />}
                  </dd>
                </div>
              </dl>
            </section>

            <div className="receipt-note">
              <p>
                <Icon name="info" />
                Biên nhận điện tử, không phải hoá đơn giá trị gia tăng.
              </p>
              {p.test && <p id="print-sandbox">Thanh toán ở môi trường thử, không có giá trị thanh toán.</p>}
            </div>
          </article>

          <aside className="receipt-side">
          <section className="receipt-support" aria-labelledby="support-title">
            <div className="receipt-support-copy">
              <div className="receipt-help">
                <img src={CAST.B2?.art} alt="" width={76} height={76} />
                <h2 id="support-title">Hỗ trợ giao dịch</h2>
              </div>
              {p.supportEmail ? (
                <>
                  <p id="support-message">Gặp sự cố thanh toán? Hãy gửi mã đơn hàng qua email hỗ trợ.</p>
                  <a id="support-email" href={`mailto:${p.supportEmail}?subject=${subject}`}>
                    Gửi email hỗ trợ <span aria-hidden="true">→</span>
                  </a>
                </>
              ) : (
                <>
                  <p id="support-message">Gửi mã đơn cho quản trị viên.</p>
                  {p.admin && <p className="receipt-admin-hint">Chưa có email hỗ trợ. Đặt AICEFR_SUPPORT_EMAIL trên máy chủ để hiển thị địa chỉ này.</p>}
                </>
              )}
              <CopyCode full value={p.orderId} label="Sao chép mã đơn" />
              <div className="receipt-support-policy">
                <p>
                  Lượt đã mua không hoàn tiền.
                  <br />
                  Sự cố được bù lượt theo điều khoản.
                </p>
                <a href="/payment-terms">Điều khoản mua lượt</a>
              </div>
            </div>
          </section>
          <button type="button" id="print" className="receipt-cta" onClick={() => window.print()}>
            <Icon name="printer" /> In hoặc lưu PDF
          </button>
          </aside>
        </div>
      </div>
    </div>
  );
}
