import { useEffect } from "react";
import type { Slip } from "../../api/types";
import { downloadText, toCsv } from "../../lib/format";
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

export function Slips({ slips, onHide }: SlipsProps) {
  const ask = useConfirm();
  const login = `${window.location.origin}/login`;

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
      <div className="notice notice-danger slips-warning">
        Mật khẩu tạm <b>chỉ hiện một lần</b>. In hoặc tải về trước khi ẩn.
      </div>
      <div className="slip-grid">
        {slips.map((s, i) => (
          <article className="slip" key={`${s.email}-${i}`}>
            <p className="slip-brand">SpeakUp · Phiếu tài khoản · {s.role ? ROLE_NAMES[s.role] : ""}</p>
            <div className="slip-codes">
              <div>
                <span className="slip-label">Email</span>
                <span className="slip-code">{s.email}</span>
              </div>
              <div>
                <span className="slip-label">Mật khẩu tạm</span>
                <span className="slip-code">{s.temporary_password}</span>
              </div>
            </div>
            <p className="slip-note">
              Đăng nhập tại <b>{login}</b>. Lần đầu, hệ thống yêu cầu đặt mật khẩu của riêng bạn; từ đó mật khẩu tạm hết hiệu lực.
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
