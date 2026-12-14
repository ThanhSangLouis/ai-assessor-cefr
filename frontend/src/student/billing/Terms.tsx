// Điều khoản mua lượt (SCRUM-176, D099, D102, D107, D114): what a run pack is and how it is
// paid. No refunds; a payment gone wrong is put right in runs. Open to visitors, who read
// it before paying. The numbers come from the server as props.
import { Fragment, type ReactNode, useState } from "react";
import { Icon } from "../../ui/Icon";

export interface TermsProps {
  /** The signed-in person's role; null for a visitor. */
  role: string | null;
  supportEmail: string | null;
  pendingMinutes: number;
  passageRuns: string;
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

function Topic({ icon, title, children }: { icon: string; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = `terms-${icon}`;
  return (
    <div className="terms-topic">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <Icon name={icon} />
        {title}
        <Icon name="chevron-down" />
      </button>
      <div id={id}>{children}</div>
    </div>
  );
}

export function TermsScreen({ props }: { props: TermsProps }) {
  const cls = `terms-page${!props.role ? " terms-guest" : props.role === "student" ? " terms-student" : ""}`;
  const incidents: [string, string, string][] = [
    ["mic", "Bài nói không có kết quả", "Bạn được trả lại toàn bộ lượt đã giữ cho bài nói."],
    ["clock", `Đã thanh toán nhưng sau ${props.pendingMinutes} phút vẫn chưa nhận lượt`, "Bạn được cộng đủ số lượt của gói đã mua."],
    ["coins", "Thanh toán hai lần cho cùng một gói", "Khoản thanh toán thừa được quy đổi thành lượt và cộng vào ví."],
  ];
  return (
    <div className={cls}>
      <div className="terms-container">
        <header className="terms-header">
          <img src="/static/billing/credits/otter-receipt.webp" alt="" width={92} height={92} />
          <div>
            <h1><span>Điều khoản</span> mua lượt</h1>
            <p>Những điều cần biết trước khi thanh toán</p>
          </div>
          <a className="terms-back" href="/credits">
            <Icon name="arrow-right" /> {props.role ? "Về Lượt dùng của tôi" : "Đăng nhập để xem lượt"}
          </a>
        </header>
        <section className="terms-rules" aria-label="Ba điều cần nhớ">
          <div className="terms-rule">
            <Icon name="mic" />
            <div>
              <h2>1 bài nói = 1 lượt</h2>
              <p>Đã gồm AI viết lại bài nói và một đoạn đọc AI. Mỗi đoạn đọc thêm tính <span id="passage-runs">{props.passageRuns}</span> lượt.</p>
            </div>
          </div>
          <div className="terms-rule">
            <Icon name="wallet" />
            <div>
              <h2>Lượt mua lẻ không hết hạn</h2>
              <p>Lượt mua lẻ được giữ trong ví cho đến khi bạn sử dụng.</p>
            </div>
          </div>
          <div className="terms-rule">
            <Icon name="ban" />
            <div>
              <h2>Không hoàn tiền</h2>
              <p>Lượt đã mua không đổi lại thành tiền. Hãy kiểm tra kỹ gói trước khi thanh toán.</p>
            </div>
          </div>
        </section>
        <section className="terms-card terms-section terms-incidents" aria-labelledby="terms-incidents-heading">
          <h2 id="terms-incidents-heading"><Icon name="refresh" /> Xử lý sự cố thanh toán</h2>
          <ul className="terms-list">
            {incidents.map(([icon, title, text]) => (
              <li key={icon}>
                <Icon name={icon} />
                <div><strong>{title}</strong><p>{text}</p></div>
              </li>
            ))}
          </ul>
          <div className="terms-help">
            {props.supportEmail ? (
              <p id="contact-email">
                Gửi mã đơn trong mục Đơn mua lượt tới{" "}
                <a id="support-email" href={`mailto:${props.supportEmail}`}>
                  <SupportAddress address={props.supportEmail} />
                </a>
              </p>
            ) : (
              <p id="contact-admin">
                Gửi mã đơn trong mục Đơn mua lượt cho quản trị viên.
                {props.admin && " Chưa có email hỗ trợ: đặt AICEFR_SUPPORT_EMAIL trên máy chủ để hiển thị địa chỉ này."}
              </p>
            )}
            {props.role === "student" && (
              <a href="/credits?tab=orders">Xem đơn mua lượt <Icon name="arrow-right" /></a>
            )}
          </div>
        </section>
        <section className="terms-card terms-section terms-fine" aria-labelledby="terms-fine-heading">
          <h2 id="terms-fine-heading"><Icon name="info" /> Thông tin chi tiết</h2>
          <Topic icon="clock" title="Phương thức và thời hạn thanh toán">
            <p>Chuyển khoản bằng VietQR qua payOS. SpeakUp không lưu số thẻ hay số tài khoản của bạn.</p>
            <p>Liên kết thanh toán có hiệu lực trong <span id="pending-minutes">{props.pendingMinutes}</span> phút. Nếu quá hạn, hãy đặt lại đơn.</p>
          </Topic>
          <Topic icon="gift" title="Lượt miễn phí và luyện tập">
            <p>Lượt miễn phí được làm mới mỗi tháng. Bạn được ghi âm miễn phí trong lộ trình theo giới hạn hằng ngày.</p>
          </Topic>
          <Topic icon="calendar" title="Gói tháng và gia hạn">
            <p>Mỗi gói dùng trong 30 ngày. Bạn chỉ được dùng một gói tại một thời điểm. Lượt chưa dùng hết không chuyển sang tháng sau.</p>
            <p>Bạn có thể mua thêm lượt lẻ khi hết lượt và gia hạn trong 3 ngày cuối. Gói mới bắt đầu khi gói cũ hết hạn. SpeakUp không tự trừ tiền.</p>
          </Topic>
          <Topic icon="printer" title="Biên nhận và hóa đơn">
            <p>Biên nhận là giấy xác nhận thanh toán, không phải hoá đơn VAT.</p>
          </Topic>
          <Topic icon="shield" title="Quyền sở hữu và bảo mật giao dịch">
            <p>Lượt thuộc tài khoản đã mua, không thể chuyển nhượng hay đổi thành tiền.</p>
            <p>Nếu thấy giao dịch lạ, hãy báo ngay cho quản trị viên để khóa và kiểm tra.</p>
          </Topic>
        </section>
      </div>
    </div>
  );
}
