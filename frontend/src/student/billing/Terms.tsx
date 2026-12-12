// Điều khoản mua lượt (SCRUM-176, D099, D102, D107, D114): what a run pack is and how it is
// paid. No refunds; a payment gone wrong is put right in runs. Open to visitors, who read
// it before paying. The numbers come from the server as props.
import { Fragment } from "react";
import { Icon } from "../../ui/Icon";

export interface TermsProps {
  /** The signed-in person's role; null for a visitor. */
  role: string | null;
  supportEmail: string | null;
  pendingMinutes: number;
  passageRuns: number;
  /** An administrator is told how to set the support address. */
  admin: boolean;
}

/**
 * A long address may break after "-" or "@" so it stays on screen; the mailto link keeps
 * the whole address (billing_terms.js).
 */
export function SupportAddress({ address }: { address: string }) {
  const parts = address.split(/(?<=[-@])/);
  return (
    <>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {i > 0 && <wbr />}
          {part}
        </Fragment>
      ))}
    </>
  );
}

export function TermsScreen({ props }: { props: TermsProps }) {
  const cls = `terms-page${!props.role ? " terms-guest" : props.role === "student" ? " terms-student" : ""}`;
  return (
    <div className={cls}>
      <div className="terms-container">
        <header className="terms-header">
          <a className="terms-back" href="/credits">
            <Icon name="arrow-right" />
            Về Lượt của tôi
          </a>
          <h1>Điều khoản mua lượt</h1>
        </header>

        <section className="terms-card terms-rules" aria-label="Ba điều cần nhớ">
          <div className="terms-rule">
            <Icon name="mic" />
            <div>
              <h2>1 bài nói = 1 lượt</h2>
              <p>
                <span className="terms-break">Đã gồm AI viết lại bài đó và một</span> đoạn đọc AI. Đoạn đọc thêm tính{" "}
                <span id="passage-runs">{props.passageRuns}</span> lượt.
              </p>
            </div>
          </div>
          <div className="terms-rule">
            <Icon name="coins" />
            <div>
              <h2>Lượt mua lẻ không hết hạn</h2>
              <p>Lượt mua nằm trong ví đến khi bạn dùng.</p>
            </div>
          </div>
          <div className="terms-rule terms-firm">
            <Icon name="ban" />
            <div>
              <h2>Không hoàn tiền</h2>
              <p>Lượt đã mua không đổi lại thành tiền. Xem kỹ gói trước khi trả.</p>
            </div>
          </div>
        </section>

        <section className="terms-card terms-section terms-incidents" aria-labelledby="terms-incidents-heading">
          <h2 id="terms-incidents-heading">
            <Icon name="refresh" />
            <span>
              <span>Khi có sự cố,</span> bạn được trả lượt
            </span>
          </h2>
          <ul className="terms-list">
            <li>
              <span className="terms-check">
                <Icon name="check" />
              </span>
              <span>Bài không ra kết quả: lượt đã giữ được trả lại hết.</span>
            </li>
            <li>
              <span className="terms-check">
                <Icon name="check" />
              </span>
              <span>Đã trả nhưng lượt chưa vào ví sau {props.pendingMinutes} phút: cộng đủ lượt của gói.</span>
            </li>
            <li>
              <span className="terms-check">
                <Icon name="check" />
              </span>
              <span>Trả hai lần cho cùng một gói: lần trả thừa được cộng thành lượt.</span>
            </li>
          </ul>
          {props.supportEmail ? (
            <p className="terms-contact" id="contact-email">
              <Icon name="mail" />
              <span>
                Gửi mã đơn trên biên nhận tới{" "}
                <a id="support-email" href={`mailto:${props.supportEmail}`}>
                  <SupportAddress address={props.supportEmail} />
                </a>
              </span>
            </p>
          ) : (
            <p className="terms-contact" id="contact-admin">
              <Icon name="info" />
              <span>
                Gửi mã đơn trên biên nhận cho quản trị viên.
                {props.admin && " Chưa có email hỗ trợ: đặt AICEFR_SUPPORT_EMAIL trên máy chủ để hiển thị địa chỉ này."}
              </span>
            </p>
          )}
        </section>

        <section className="terms-card terms-section terms-fine" aria-labelledby="terms-fine-heading">
          <h2 id="terms-fine-heading">
            <Icon name="info" />
            Cần biết
          </h2>
          <ul className="terms-list">
            <li>
              <Icon name="lock" />
              <span>Trả bằng chuyển khoản VietQR qua payOS. SpeakUp không giữ số thẻ hay số tài khoản của bạn.</span>
            </li>
            <li>
              <Icon name="clock" />
              <span>
                Link thanh toán mở trong <span id="pending-minutes">{props.pendingMinutes}</span> phút. Quá hạn thì đặt lại.
              </span>
            </li>
            <li>
              <Icon name="gift" />
              <span>Lượt miễn phí làm mới mỗi tháng. Bản ghi trong lộ trình miễn phí trong giới hạn mỗi ngày.</span>
            </li>
            <li>
              <Icon name="calendar" />
              <span>
                <span className="terms-plan-line">Gói tháng dùng trong 30 ngày, mỗi lúc một gói. Bài dư khi hết hạn không cộng sang tháng sau.</span>{" "}
                <span className="terms-plan-line">
                  Hết bài thì mua thêm lượt lẻ. Gia hạn được trong 3 ngày cuối, gói mới chạy tiếp khi gói cũ hết.
                </span>{" "}
                Không tự trừ tiền.
              </span>
            </li>
            <li>
              <Icon name="printer" />
              <span>Biên nhận xác nhận đã trả, không phải hoá đơn VAT.</span>
            </li>
            <li>
              <Icon name="user" />
              <span>Lượt thuộc tài khoản đã mua, không chuyển nhượng, không đổi ra tiền.</span>
            </li>
            <li>
              <Icon name="shield" />
              <span>Thấy giao dịch lạ? Báo ngay để khoá và kiểm tra.</span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
