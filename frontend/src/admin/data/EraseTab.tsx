import { useEffect, useRef, useState } from "react";
import type { EraseCounts } from "../../api/types";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { ErrorBox, Panel, Stat } from "../../ui/Panel";
import { useNav } from "../nav";
import { useAccounts } from "../queries";
import { useErase, useErasePreview } from "./useErase";

/**
 * FR-34, FR-35: erasing one learner's data, in two steps. The delete call uses the
 * email the preview ran for, not the live field, so editing the first field after a
 * preview cannot erase someone else; the button wakes up only when that email is
 * typed again.
 */
export function EraseTab() {
  const nav = useNav();
  // An email handed over from an account's sheet starts the steps afresh with it.
  return <EraseSteps key={nav.eraseEmail} initialEmail={nav.eraseEmail} />;
}

function EraseSteps({ initialEmail }: { initialEmail: string }) {
  const accounts = useAccounts();
  const [email, setEmail] = useState(initialEmail);
  // The email the preview was asked for; "" until "Xem trước" is pressed.
  const [previewFor, setPreviewFor] = useState("");
  const [blank, setBlank] = useState(false);
  const [again, setAgain] = useState("");
  const [done, setDone] = useState<{ email: string; counts: EraseCounts } | null>(null);
  const againRef = useRef<HTMLInputElement>(null);
  const previewQuery = useErasePreview(previewFor);
  const erase = useErase();
  const busy = erase.isPending;

  const preview = previewFor && previewQuery.data ? { email: previewQuery.data.email ?? previewFor, counts: previewQuery.data } : null;
  const previewError = blank ? new Error("Hãy nhập email.") : previewFor ? previewQuery.error : null;

  const previewEmail = preview?.email;
  useEffect(() => {
    if (previewEmail) againRef.current?.focus();
  }, [previewEmail]);

  const learners = (accounts.data ?? []).filter((a) => a.role === "student" && a.email);

  function handlePreview() {
    const e = email.trim().toLowerCase();
    setAgain("");
    setDone(null);
    setBlank(!e);
    if (!e) return setPreviewFor("");
    if (e === previewFor) void previewQuery.refetch();
    else setPreviewFor(e);
  }

  async function handleErase() {
    if (!preview) return;
    try {
      const counts = await erase.mutateAsync({ email: preview.email, confirm_email: again.trim() });
      notify("Đã xoá dữ liệu cá nhân của người học.", "ok", true);
      setDone({ email: preview.email, counts });
      setPreviewFor("");
      setEmail("");
      setAgain("");
    } catch (err) {
      notify(err instanceof Error ? `${err.message} Chưa xoá gì cả.` : "Chưa xoá gì cả.", "error", true);
    }
  }

  const ready = !!preview && again.trim().toLowerCase() === preview.email;

  return (
    <>
      <div className="notice notice-danger">
        Xoá vĩnh viễn bài nói, bản ghi âm và các lần duyệt của một người học. <b>Không hoàn tác được.</b>
      </div>
      <Panel icon="trash" title="Xoá dữ liệu của một người học" titleId="erase-h" className="erase-sheet">
        <ol className="adm-steps">
          <li className="adm-step on">
            <span className="adm-step-n" aria-hidden="true">
              1
            </span>
            <div className="adm-step-body">
              <label htmlFor="erase-email">Email của người học</label>
              <div className="adm-inline">
                <input
                  id="erase-email"
                  type="email"
                  placeholder="an@truong.edu.vn"
                  autoComplete="off"
                  list="erase-emails"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setPreviewFor("");
                  }}
                  onKeyDown={(e) => e.key === "Enter" && handlePreview()}
                />
                <button id="preview-button" type="button" className="secondary" onClick={handlePreview}>
                  <Icon name="search" /> Xem trước
                </button>
              </div>
              <datalist id="erase-emails">
                {learners.map((a) => (
                  <option key={a.account_id} value={a.email}>
                    {a.full_name ?? ""}
                  </option>
                ))}
              </datalist>
              <div id="preview-body" aria-live="polite">
                {previewError != null && <ErrorBox error={previewError} />}
                {preview && (
                  <>
                    <div className="adm-stats adm-stats-3" aria-label="Sẽ xoá">
                      <Stat value={preview.counts.responses ?? 0} label="bài nói" />
                      <Stat value={preview.counts.audio_files ?? 0} label="tệp ghi âm" />
                      <Stat value={preview.counts.review_actions ?? 0} label="lần duyệt" />
                    </div>
                    {!(preview.counts.response_ids ?? []).length && <p className="muted">Tài khoản này chưa có bài nói nào.</p>}
                  </>
                )}
              </div>
            </div>
          </li>
          <li className={`adm-step${preview ? " on" : ""}`}>
            <span className="adm-step-n" aria-hidden="true">
              2
            </span>
            <div className="adm-step-body">
              <p className="adm-step-title">Xác nhận</p>
              {preview ? (
                <>
                  <label htmlFor="erase-email-again">Nhập lại email để xác nhận</label>
                  <div className="adm-inline">
                    <input
                      id="erase-email-again"
                      ref={againRef}
                      type="email"
                      placeholder="Nhập lại đúng email ở trên"
                      autoComplete="off"
                      value={again}
                      onChange={(e) => setAgain(e.target.value)}
                    />
                    <button id="erase-button" type="button" className="danger" disabled={!ready || busy} onClick={handleErase}>
                      {busy ? "Đang xoá…" : "Xác nhận xoá"}
                    </button>
                  </div>
                </>
              ) : (
                <p className="muted">Xem trước để biết sẽ xoá những gì.</p>
              )}
            </div>
          </li>
        </ol>
        <div id="erase-message" aria-live="polite">
          {done && (
            <div className="notice notice-ok">
              <p>
                Đã xoá dữ liệu của <code>{done.email}</code>: {done.counts.responses ?? 0} bài nói, {done.counts.audio_files ?? 0} tệp ghi âm,{" "}
                {done.counts.review_actions ?? 0} lần duyệt.
              </p>
              {/* AC-35.4: erasing stored data cannot pull it back out of models already released. */}
              <p className="muted">{done.counts.cutoff_note || "Dữ liệu đã dùng huấn luyện các mô hình phát hành trước đó không bị gỡ khỏi mô hình."}</p>
            </div>
          )}
        </div>
      </Panel>
    </>
  );
}
