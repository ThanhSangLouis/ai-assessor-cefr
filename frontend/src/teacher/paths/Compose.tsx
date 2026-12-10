// Paths composed by the path model (D046), on the teacher's path list: a proposal to
// review, trim and save as a draft path. A learner's own path is composed from the bands
// they choose (D074). The model only picks and orders lessons teachers wrote; nothing
// here shows a sentence it made up, because it makes none.
import { useState, type FormEvent } from "react";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { BANDS, CRITERIA, PATTERNS, TOPICS, practiceName } from "../catalog";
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
    patterns: data.getAll("patterns").map(String),
    length: Number(data.get("length")),
  };
  const from = String(data.get("band_from") ?? "");
  const to = String(data.get("band_to") ?? "");
  if (from) goal.band_from = from;
  if (to) goal.band_to = to;
  return goal;
}

function itemMeta(item: PlanItem): string {
  const parts = [item.band, `${Number(item.steps)} bước`];
  const topic = item.topic ? TOPICS[item.topic] : undefined;
  if (topic) parts.push(topic[0]);
  if (item.criterion) parts.push(practiceName(item.criterion));
  return parts.join(" · ");
}

/** The model's own account of its order: learned from the paths, or the fixed rule. */
function orderNote(m: NonNullable<Proposal["order_model"]>): string {
  const how = m.learned ? `Thứ tự học từ ${Number(m.pairs)} cặp bài liền nhau trong các lộ trình hiện có` : "Thứ tự theo trình độ rồi độ khó";
  const fit = m.agreement == null ? "" : ` (khớp ${Math.round(m.agreement * 100)}% thứ tự đang có)`;
  return `${how}${fit}.`;
}

export function ComposeDialog({ open, bands, onClose }: ComposeProps) {
  return (
    <Dialog id="compose-dialog" open={open} onClose={onClose} titleId="compose-h" wide>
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
      <form id="compose-form" onSubmit={handlePropose} hidden={proposal !== null}>
        <h2 id="compose-h">Ghép lộ trình từ bài có sẵn</h2>
        <p className="muted">
          Model chọn trong các bài đã xuất bản của mọi lộ trình, xếp thứ tự theo cách các lộ trình hiện có đang xếp, và nói lý do chọn từng bài. Bạn
          bỏ bớt bài, đặt tên, rồi lưu thành một lộ trình <b>nháp</b> gồm bản sao các bài; sinh viên chỉ thấy khi bạn xuất bản.
        </p>
        <GoalFields bands={bands} />
        <div className="button-row">
          <button type="submit" disabled={propose.isPending}>
            <Icon name="sparkle" />
            <span>Xem đề xuất</span>
          </button>
          <button type="button" className="secondary" onClick={onClose}>
            Đóng
          </button>
        </div>
      </form>
      {proposal && <SaveForm key={proposal.plan_id} proposal={proposal} onBack={() => setProposal(null)} onSaved={onClose} save={save} />}
    </>
  );
}

function SaveForm({
  proposal,
  onBack,
  onSaved,
  save,
}: {
  proposal: Proposal;
  onBack: () => void;
  onSaved: () => void;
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
    <form id="compose-save" onSubmit={handleSave}>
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
                      <b>{item.title}</b> <span className="muted">· từ “{item.from_path}”</span>
                    </span>
                  </label>
                  <p className="muted plan-meta">
                    {itemMeta(item)} · độ phù hợp {Math.round(Number(item.relevance) * 100)}%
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
        <p className="muted">
          Bỏ chọn những bài không muốn giữ. Lộ trình lưu ra là bản nháp gồm bản sao các bài; sửa bản sao không ảnh hưởng bài gốc.
        </p>
      </div>
      <label htmlFor="compose-title">Tên lộ trình</label>
      <input
        id="compose-title"
        name="title"
        required
        maxLength={160}
        autoComplete="off"
        defaultValue={wish ? `Lộ trình: ${wish}`.slice(0, 160) : ""}
      />
      <div className="button-row">
        <button type="submit" disabled={save.isPending}>
          Lưu thành lộ trình nháp
        </button>
        <button type="button" className="secondary" id="compose-back" onClick={onBack}>
          Sửa mục tiêu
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
  return (
    <>
      <label htmlFor="tc-wish">Muốn luyện gì?</label>
      <input
        id="tc-wish"
        name="wish"
        maxLength={300}
        autoComplete="off"
        placeholder="Ví dụ: kể chuyện du lịch, tập trung trôi chảy và âm cuối"
        data-autofocus
      />
      <p className="field-hint">
        Viết tiếng Việt hoặc tiếng Anh. Hệ thống đọc ra chủ đề, tiêu chí, âm cần luyện và band trong câu; từ tiếng Anh còn được so với nội dung bài.
      </p>
      <fieldset className="goal-fieldset">
        <legend>Chủ đề</legend>
        <div className="goal-chips">
          {chips(
            "topics",
            Object.entries(TOPICS).map(([value, [name]]) => [value, name]),
          )}
        </div>
      </fieldset>
      <fieldset className="goal-fieldset">
        <legend>Tiêu chí</legend>
        <div className="goal-chips">
          {chips(
            "criteria",
            CRITERIA.map(([value]) => [value, practiceName(value)]),
          )}
        </div>
      </fieldset>
      <fieldset className="goal-fieldset">
        <legend>Âm cần luyện</legend>
        <div className="goal-chips">{chips("patterns", PATTERNS)}</div>
      </fieldset>
      <div className="field-row three">
        <div>
          <label htmlFor="tc-band-from">Từ band</label>
          <select id="tc-band-from" name="band_from" defaultValue={bands.from}>
            {bandOptions}
          </select>
        </div>
        <div>
          <label htmlFor="tc-band-to">Đến band</label>
          <select id="tc-band-to" name="band_to" defaultValue={bands.to}>
            {bandOptions}
          </select>
        </div>
        <div>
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
