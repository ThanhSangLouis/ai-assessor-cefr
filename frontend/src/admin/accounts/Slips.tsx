import { useEffect } from "react";
import type { Slip } from "../../api/types";
import { downloadText, toCsv } from "../../lib/format";
import { notify } from "../../lib/shell";
import { useConfirm } from "../../ui/Confirm";
import { Icon } from "../../ui/Icon";
import { ROLE_NAMES } from "./rules";

/**
 * One-time passwords on printable slips (D028). The server keeps only the hash:
 * once the slips are hidden, or the page is left, the passwords are gone, so
 * hiding asks first and leaving the page warns.
 */
interface SlipsProps {
  slips: Slip[];
  onHide: () => void;
}

/** Copies one value of a slip; never shown on paper. */
function CopyButton({ value, what }: { value: string; what: string }) {
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      notify(`Đã chép ${what}.`, "ok");
    } catch {
      notify("Trình duyệt không cho chép. Hãy bôi đen rồi chép tay.", "error");
    }
  };
  return (
    <button type="button" className="slip-copy" aria-label={`Chép ${what}`} title={`Chép ${what}`} onClick={handleCopy}>
      <Icon name="copy" />
    </button>
  );
}

export function Slips({ slips, onHide }: SlipsProps) {
  const ask = useConfirm();
  const login = `${window.location.origin}/login`;
  // On paper and on the card the address reads without its scheme; the CSV keeps the whole URL.
  const loginShown = login.replace(/^https?:\/\//, "");

  useEffect(() => {
    if (!slips.length) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [slips.length]);

  useEffect(() => {
    const after = () => document.body.classList.remove("printing-slips");
    window.addEventListener("afterprint", after);
    return () => window.removeEventListener("afterprint", after);
  }, []);

  if (!slips.length) return <div id="slips" hidden />;

  const handlePrint = () => {
    document.body.classList.add("printing-slips");
    window.print();
  };
  const handleDownload = () =>
    downloadText(
      "phieu-tai-khoan.csv",
      toCsv([["email", "vai_tro", "mat_khau_tam", "dia_chi_dang_nhap"], ...slips.map((s) => [s.email, s.role ?? "", s.temporary_password, login])]),
    );
  const handleHide = async () => {
    const sure = await ask({
      title: "Ẩn phiếu?",
      message: "Mật khẩu tạm sẽ không xem lại được nữa. In hoặc tải CSV trước khi ẩn.",
      ok: "Ẩn phiếu",
      danger: true,
    });
    if (sure) onHide();
  };

  return (
    <section id="slips" className="adm-card slips-card" aria-labelledby="slips-h">
      <div className="card-head adm-card-head slips-head">
        <h2 id="slips-h" className="adm-card-title">
          <span className="adm-tile">
            <Icon name="printer" />
          </span>
          <span>Phiếu tài khoản</span>
          <span className="adm-seg-n">{slips.length}</span>
        </h2>
        <div className="adm-card-actions">
          <button type="button" onClick={handlePrint}>
            <Icon name="printer" /> In phiếu
          </button>
          <button type="button" className="secondary" onClick={handleDownload}>
            <Icon name="download" /> Tải CSV
          </button>
          <button type="button" className="secondary" onClick={handleHide}>
            <Icon name="x" /> Ẩn phiếu
          </button>
        </div>
      </div>
      <p className="slips-warning">
        <Icon name="alert" />
        <span>
          Mật khẩu tạm <b>chỉ hiện một lần</b>. In hoặc tải về trước khi ẩn.
        </span>
      </p>
      <div className="slip-grid">
        {slips.map((s, i) => (
          <article className="slip" key={`${s.email}-${i}`}>
            <header className="slip-top">
              <span className="slip-brand">SpeakUp</span>
              {s.role && (
                <span className="role-tag" data-role={s.role}>
                  {ROLE_NAMES[s.role]}
                </span>
              )}
            </header>
            <dl className="slip-codes">
              <div>
                <dt className="slip-label">Email</dt>
                <dd>
                  <span className="slip-code slip-email">{s.email}</span>
                  <CopyButton value={s.email} what="email" />
                </dd>
              </div>
              <div>
                <dt className="slip-label">Mật khẩu tạm</dt>
                <dd className="slip-secret">
                  <span className="slip-code">{s.temporary_password}</span>
                  <CopyButton value={s.temporary_password} what="mật khẩu tạm" />
                </dd>
              </div>
            </dl>
            <p className="slip-note">
              Đăng nhập tại <b>{loginShown}</b>, rồi đặt mật khẩu của riêng bạn.
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
