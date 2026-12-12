// Paths composed by the path model (D046), on the teacher's path list: a proposal to
// review, trim and save as a draft path. A learner's own path is composed from the bands
// they choose (D074). The model only picks and orders lessons teachers wrote; nothing
// here shows a sentence it made up, because it makes none.
import { useState, type FormEvent } from "react";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { Facts } from "../../ui/Panel";
import { BANDS, CRITERIA, TOPICS, practiceName } from "../catalog";
import { Dialog } from "../Dialog";
import { say } from "../support";
import type { Goal, PlanItem, Proposal } from "../types";
import { useCompose } from "./usePathMutations";

interface ComposeProps {
  open: boolean;
  /** D074: "Soạn lộ trình cho nhóm" on a class opens this with the group's bands. */
  bands: { from: string; to: string };
  onClose: () => void;
}

/** The goal as the API takes it; empty fields stay out. */
export function readGoal(data: FormData): Goal {
  const goal: Goal = {
    wish: String(data.get("wish") ?? "").trim(),
    topics: data.getAll("topics").map(String),
    criteria: data.getAll("criteria").map(String),
    length: Number(data.get("length")),
  };
  const from = String(data.get("band_from") ?? "");
  const to = String(data.get("band_to") ?? "");
  if (from) goal.band_from = from;
  if (to) goal.band_to = to;
  return goal;
}

function itemMeta(item: PlanItem): string[] {
  const parts = [item.band, `${Number(item.steps)} bước`];
  const topic = item.topic ? TOPICS[item.topic] : undefined;
  if (topic) parts.push(topic[0]);
  if (item.criterion) parts.push(practiceName(item.criterion));
  return parts;
}

/** The model's own account of its order: learned from the paths, or the fixed rule. */
function orderNote(m: NonNullable<Proposal["order_model"]>): string {
  const how = m.learned ? `Thứ tự học từ ${Number(m.pairs)} cặp bài liền nhau trong các lộ trình hiện có` : "Thứ tự theo trình độ rồi độ khó";
  const fit = m.agreement == null ? "" : ` (khớp ${Math.round(m.agreement * 100)}% thứ tự đang có)`;
  return `${how}${fit}.`;
}

export function ComposeDialog({ open, bands, onClose }: ComposeProps) {
  return (
    <Dialog id="compose-dialog" open={open} onClose={onClose} titleId="compose-h" wide form>
      <ComposeBody bands={bands} onClose={onClose} />
    </Dialog>
  );
}

function ComposeBody({ bands, onClose }: { bands: { from: string; to: string }; onClose: () => void }) {
  const { propose, save } = useCompose();
  const [proposal, setProposal] = useState<Proposal | null>(null);

  async function handlePropose(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      setProposal(await propose.mutateAsync(readGoal(new FormData(e.currentTarget))));
    } catch (error) {
      say(error);
    }
  }

  return (
    <>
      {/* Kept mounted (only hidden) under a proposal, so "Sửa mục tiêu" finds the goal as typed. */}
      <form id="compose-form" className="sheet-form" onSubmit={handlePropose} hidden={proposal !== null}>
        <div className="sheet-top">
          <div>
            <h2 id="compose-h">Ghép lộ trình từ bài có sẵn</h2>
            <p>Hệ thống chọn và xếp các bài đã xuất bản theo mục tiêu. Bạn bỏ bớt rồi lưu thành lộ trình nháp.</p>
          </div>
          <button type="button" className="icon-only sheet-close" aria-label="Đóng" onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>
        <div className="sheet-body">
          <GoalFields bands={bands} />
        </div>
        <div className="sheet-foot">
          <button type="button" className="secondary" onClick={onClose}>
            Huỷ
          </button>
          <button type="submit" disabled={propose.isPending}>
            <Icon name="sparkle" />
            <span>Xem đề xuất</span>
          </button>
        </div>
      </form>
      {proposal && <SaveForm key={proposal.plan_id} proposal={proposal} onBack={() => setProposal(null)} onSaved={onClose} onClose={onClose} save={save} />}
    </>
  );
}

function SaveForm({
  proposal,
  onBack,
  onSaved,
  onClose,
  save,
}: {
  proposal: Proposal;
  onBack: () => void;
  onSaved: () => void;
  onClose: () => void;
  save: ReturnType<typeof useCompose>["save"];
}) {
  const count = proposal.units.reduce((n, u) => n + u.lessons.length, 0);
  const wish = proposal.goal?.wish;

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const keep = data.getAll("keep").map(String);
    if (!keep.length) return notify("Giữ lại ít nhất một bài.", "error");
    try {
      const d = await save.mutateAsync({ planId: proposal.plan_id, title: String(data.get("title")).trim(), lessonIds: keep });
      onSaved();
      notify(`Đã lưu lộ trình nháp gồm ${Number(d.lessons)} bài. Sửa rồi xuất bản như mọi lộ trình.`, "ok");
    } catch (error) {
      say(error);
    }
  }

  return (
    <form id="compose-save" className="sheet-form" onSubmit={handleSave}>
      <div className="sheet-top">
        <div>
          <h2>Đề xuất lộ trình</h2>
          <p>Bỏ chọn bài không muốn giữ. Lộ trình lưu ra là bản nháp gồm bản sao các bài.</p>
        </div>
        <button type="button" className="icon-only sheet-close" aria-label="Đóng" onClick={onClose}>
          <Icon name="x" />
        </button>
      </div>
      <div className="sheet-body">
        <div id="compose-result" aria-live="polite">
          <h3>
            Đề xuất: {count} bài từ {Number(proposal.candidates)} bài đã xuất bản
          </h3>
          {!!proposal.warnings?.length && (
            <div className="notice notice-warn plan-warnings">
              {proposal.warnings.map((w) => (
                <p key={w}>{w}</p>
              ))}
            </div>
          )}
          {proposal.units.map((u, i) => (
            <div key={`${u.title}-${i}`}>
              <h4 className="plan-unit">{u.title}</h4>
              <ol className="plan-list">
                {u.lessons.map((item) => (
                  <li className="plan-item" key={item.lesson_id}>
                    <label className="plan-keep">
                      <input type="checkbox" name="keep" value={item.lesson_id} defaultChecked />
                      <span>
                        <b>{item.title}</b> <span className="muted">từ “{item.from_path}”</span>
                      </span>
                    </label>
                    <p className="muted plan-meta">
                      <Facts>
                        {[...itemMeta(item), `độ phù hợp ${Math.round(Number(item.relevance) * 100)}%`].map((x) => (
                          <span key={x}>{x}</span>
                        ))}
                      </Facts>
                    </p>
                    <ul className="plan-reasons">
                      {(item.reasons ?? []).map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            </div>
          ))}
          {proposal.order_model && (
            <p className="muted plan-model">
              <Icon name="info" />
              {orderNote(proposal.order_model)}
            </p>
          )}
        </div>
        <div className="f">
          <label htmlFor="compose-title">Tên lộ trình</label>
          <input id="compose-title" name="title" required maxLength={160} autoComplete="off" defaultValue={wish ? `Lộ trình: ${wish}`.slice(0, 160) : ""} />
        </div>
      </div>
      <div className="sheet-foot">
        <button type="button" className="secondary" id="compose-back" onClick={onBack}>
          Sửa mục tiêu
        </button>
        <button type="submit" disabled={save.isPending}>
          Lưu thành lộ trình nháp
        </button>
      </div>
    </form>
  );
}

/** The goal of a composed path (D046), as lessons/composer.py reads it. */
function GoalFields({ bands }: { bands: { from: string; to: string } }) {
  const chips = (name: string, list: [string, string][]) =>
    list.map(([value, label]) => (
      <label className="chip-radio" key={value}>
        <input type="checkbox" name={name} value={value} />
        <span>{label}</span>
      </label>
    ));
  const bandOptions = (
    <>
      <option value="">Không giới hạn</option>
      {BANDS.map((b) => (
        <option key={b} value={b}>
          {b}
        </option>
      ))}
    </>
  );
  // SCRUM-182: the "Âm cần luyện" chips are gone from the form. A sound named in the wish
  // ("âm cuối", "đuôi -ed") is still read by lessons/composer.py.
  return (
    <>
      <div className="f">
        <label htmlFor="tc-wish">Muốn luyện gì?</label>
        <input id="tc-wish" name="wish" maxLength={300} autoComplete="off" placeholder="Ví dụ: kể chuyện du lịch, tập trung trôi chảy và âm cuối" data-autofocus />
        <p className="f-hint">Viết tiếng Việt hoặc tiếng Anh. Có thể chọn thêm bên dưới.</p>
      </div>
      <fieldset className="f">
        <legend>Chủ đề</legend>
        <div className="goal-chips">
          {chips(
            "topics",
            Object.entries(TOPICS).map(([value, [name]]) => [value, name]),
          )}
        </div>
      </fieldset>
      <fieldset className="f">
        <legend>Tiêu chí</legend>
        <div className="goal-chips">
          {chips(
            "criteria",
            CRITERIA.map(([value]) => [value, practiceName(value)]),
          )}
        </div>
      </fieldset>
      <div className="f-row three">
        <div className="f">
          <label htmlFor="tc-band-from">Từ band</label>
          <select id="tc-band-from" name="band_from" defaultValue={bands.from}>
            {bandOptions}
          </select>
        </div>
        <div className="f">
          <label htmlFor="tc-band-to">Đến band</label>
          <select id="tc-band-to" name="band_to" defaultValue={bands.to}>
            {bandOptions}
          </select>
        </div>
        <div className="f">
          <label htmlFor="tc-length">Số bài</label>
          <select id="tc-length" name="length" defaultValue="6">
            {Array.from({ length: 28 }, (_, i) => i + 3).map((n) => (
              <option key={n} value={n}>
                {n} bài
              </option>
            ))}
          </select>
        </div>
      </div>
    </>
  );
}
