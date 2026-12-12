// Biên nhận (SCRUM-175, D033, D075): a receipt for a paid order, to print or save as PDF on
// A4. It is not a VAT invoice, and it says so. The print button opens the browser's print
// dialog; the print sheet hides the screen's shell and buttons (billing_receipt.css).
import { Icon } from "../../ui/Icon";

export interface ReceiptProps {
  orderId: string;
  /** A sandbox payment: it says it has no value. */
  test: boolean;
  amount: string;
  planName: string;
  runs: number;
  gatewayTitle: string;
  createdAt: string;
  settledAt: string;
  transactionCode: string | null;
  buyerName: string;
  supportEmail: string | null;
  admin: boolean;
  images: { total: string; student: string; studentPortrait: string };
}

export function ReceiptScreen({ props: p }: { props: ReceiptProps }) {
  const subject = encodeURIComponent(`Hỗ trợ đơn ${p.orderId}`);
  return (
    <div className="receipt-page">
      <div className="receipt-container">
        <header className="receipt-toolbar">
          <a className="receipt-back" href="/credits">
            <Icon name="chevron-left" />
            Lượt của tôi
          </a>
          <h1>
            <span className="receipt-title-icon">
              <Icon name="file-check" />
            </span>
            Biên nhận thanh toán
          </h1>
          <button type="button" id="print" className="receipt-cta" onClick={() => window.print()}>
            <Icon name="printer" />
            In hoặc lưu PDF
          </button>
        </header>

        <div className="receipt-grid">
          <article className="receipt-paper" aria-label="Biên nhận thanh toán">
            <header className="receipt-order">
              <div className="receipt-print-heading">
                <div>SpeakUp</div>
                <h2>Biên nhận thanh toán</h2>
              </div>
              <span className="receipt-order-icon receipt-tile" aria-hidden="true">
                <Icon name="file-check" />
              </span>
              <div className="receipt-order-id">
                <span>Mã đơn hàng</span>
                <strong id="order-code">{p.orderId}</strong>
              </div>
              <span className="receipt-paid">
                <Icon name="check" />
                Đã thanh toán
              </span>
            </header>
            {p.test && (
              <p className="receipt-sandbox" id="sandbox">
                Môi trường thử · Không có giá trị thanh toán
              </p>
            )}

            <div className="receipt-total">
              <div>
                <span>Tổng thanh toán</span>
                <strong>{p.amount}</strong>
              </div>
              <img src={p.images.total} alt="" width={331} height={146} loading="lazy" />
            </div>

            <section aria-labelledby="line-title" className="receipt-lines">
              <h2 id="line-title">
                <Icon name="layers" />
                Chi tiết đơn hàng
              </h2>
              <table aria-labelledby="line-title">
                <thead>
                  <tr>
                    <th scope="col">Nội dung</th>
                    <th scope="col" className="receipt-quantity">
                      Số lượt
                    </th>
                    <th scope="col">Thành tiền</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <span id="plan">{p.planName}</span>
                      <small className="receipt-qty-mobile">{p.runs} lượt</small>
                    </td>
                    <td className="receipt-quantity">{p.runs}</td>
                    <td>{p.amount}</td>
                  </tr>
                </tbody>
              </table>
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
                  <dd>{p.transactionCode ?? "—"}</dd>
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

          <section className="receipt-support" aria-labelledby="support-title">
            <div className="receipt-support-copy">
              <h2 id="support-title">
                <span className="receipt-tile">
                  <Icon name="headphones" />
                </span>
                Hỗ trợ giao dịch
              </h2>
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
              <div className="receipt-support-policy">
                <p>
                  Lượt đã mua không hoàn tiền.
                  <br />
                  Sự cố được bù lượt theo điều khoản.
                </p>
                <a href="/payment-terms">Điều khoản mua lượt</a>
              </div>
            </div>
            <picture className="receipt-student">
              <source media="(max-width: 900px)" srcSet={p.images.studentPortrait} />
              <img src={p.images.student} alt="" width={565} height={482} loading="lazy" />
            </picture>
          </section>
        </div>
      </div>
    </div>
  );
}
