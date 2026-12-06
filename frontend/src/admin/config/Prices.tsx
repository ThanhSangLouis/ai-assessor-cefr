import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api, type BodyOf } from "../../api/client";
import type { Pack, Plan, Prices as PriceData } from "../../api/types";
import { int, localTime } from "../../lib/format";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { Badge, ErrorBox, Facts, Loading, Panel } from "../../ui/Panel";
import { SubmitButton } from "../../ui/SubmitButton";
import { keys } from "../queries";
import { useSavePrices } from "./useConfigMutations";

type NumberKey = Exclude<keyof BodyOf<"/api/v1/admin/prices", "put">, "packs" | "plans">;

// D078, D094, D106: every price is a whole number of runs (0 = free), in three groups.
const GROUPS: [title: string, icon: string, fields: [NumberKey, string, string, number][]][] = [
  [
    "Chấm bài",
    "mic",
    [
      ["first_minute_runs", "Một bài nói", "lượt", 1],
      ["extra_minute_runs", "Mỗi phút thêm", "lượt", 1],
      ["upgrade_runs", "AI viết lại / soạn bài", "lượt", 1],
      ["passage_runs", "Đoạn đọc AI viết", "lượt", 1],
    ],
  ],
  [
    "Bài học",
    "book-open",
    [
      ["lesson_minute_runs", "Mỗi phút nói", "lượt", 1],
      ["lesson_free_per_day", "Miễn phí mỗi ngày", "bản ghi", 1],
      ["lesson_daily_cap", "Tối đa mỗi ngày", "bản ghi", 1],
    ],
  ],
  [
    "Ví",
    "star",
    [
      ["free_runs", "Miễn phí mỗi tháng", "lượt", 1],
      ["idpoint_per_run", "Một lượt bằng", "IDPoint", 100],
    ],
  ],
];
const KEYS = GROUPS.flatMap(([, , f]) => f.map(([k]) => k));

interface Draft {
  numbers: Record<NumberKey, string>;
  packs: { id: number; runs: string; price: string }[];
  plans: { tier: string; name: string; runs: string; price: string; days: string }[];
}

let nextId = 1;
const draftOf = (d: PriceData): Draft => ({
  numbers: Object.fromEntries(KEYS.map((k) => [k, String(d[k] ?? 0)])) as Record<NumberKey, string>,
  packs: d.packs.map((p: Pack) => ({ id: nextId++, runs: String(p.runs), price: String(p.price_vnd) })),
  plans: (d.plans ?? []).map((p: Plan) => ({ tier: p.tier, name: p.name, runs: String(p.runs), price: String(p.price_vnd), days: String(p.days || 30) })),
});

/** The prices of the runs, the monthly plans and the run packs. Saving makes a new version. */
/** What one run costs at this row's price: the figure column of both price sheets. */
function PerRun({ runs, price }: { runs: string; price: string }) {
  const each = Number(runs) > 0 && Number(price) > 0 ? Number(price) / Number(runs) : 0;
  return <span className="adm-per">{each ? <><b>{int(each)}</b> VNĐ/lượt</> : "—"}</span>;
}

export function Prices() {
  const q = useQuery({ queryKey: keys.prices, queryFn: () => api.get("/api/v1/admin/prices") });
  const d = q.data;
  return (
    <Panel
      id="prices"
      icon="star"
      title="Giá lượt"
      titleId="prices-h"
      actions={
        d &&
        (d.from_settings ? (
          <Badge>Mặc định</Badge>
        ) : (
          <Badge tone="COMPLETED">Đang áp dụng</Badge>
        ))
      }
    >
      {q.isPending && <Loading rows={4} />}
      {q.isError && <ErrorBox error={q.error} retry={() => q.refetch()} />}
      {/* Each saved version starts the form afresh from what is in force. */}
      {d && <PriceForm key={d.changed_at ?? "defaults"} data={d} />}
    </Panel>
  );
}

/** The draft without its row ids, to tell whether anything differs from what is in force. */
const shape = (d: Draft) => JSON.stringify({ n: d.numbers, p: d.packs.map(({ runs, price }) => [runs, price]), l: d.plans });

function PriceForm({ data }: { data: PriceData }) {
  const savePrices = useSavePrices();
  const [draft, setDraft] = useState<Draft>(() => draftOf(data));
  const [saved] = useState(() => shape(draftOf(data)));
  const dirty = shape(draft) !== saved;

  const setNumber = (k: NumberKey, v: string) => setDraft((x) => ({ ...x, numbers: { ...x.numbers, [k]: v } }));
  const setPack = (id: number, patch: Partial<Draft["packs"][number]>) =>
    setDraft((x) => ({ ...x, packs: x.packs.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
  const setPlan = (i: number, patch: Partial<Draft["plans"][number]>) =>
    setDraft((x) => ({ ...x, plans: x.plans.map((p, j) => (j === i ? { ...p, ...patch } : p)) }));

  // React 19 Action: <form action={handleSave}>; SubmitButton stays disabled while it runs.
  async function handleSave() {
    const plans = draft.plans.map((p) => ({ tier: p.tier, name: p.name.trim(), runs: Number(p.runs), price_vnd: Number(p.price), days: Number(p.days) }));
    if (plans.some((p) => !p.name || !p.runs || !p.price_vnd || !p.days)) {
      notify("Mỗi gói tháng cần tên, số lượt, giá và số ngày.", "error");
      return;
    }
    const packs = draft.packs.map((p) => ({ runs: Number(p.runs), price_vnd: Number(p.price) })).filter((p) => p.runs && p.price_vnd);
    if (!packs.length) {
      notify("Cần ít nhất một gói lượt.", "error");
      return;
    }
    const numbers = Object.fromEntries(KEYS.map((k) => [k, Number(draft.numbers[k])])) as Record<NumberKey, number>;
    try {
      // The new version remounts this form (key in Prices) from what is now in force.
      await savePrices.mutateAsync({ ...numbers, packs, plans });
      notify("Đã lưu giá mới.", "ok");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Không lưu được giá.", "error", true);
    }
  }

  return (
    <form className="adm-prices" action={handleSave} noValidate>
      {!data.metering && <p className="notice">Chưa bật tính lượt.</p>}
      <div className="adm-price-groups">
        {GROUPS.map(([title, icon, fields]) => (
          <fieldset className="adm-price-group" key={title}>
            <legend>
              <Icon name={icon} /> {title}
            </legend>
            <div className="adm-price-fields">
              {fields.map(([k, label, unit, step]) => (
                <div className="adm-price-field" key={k}>
                  <label htmlFor={`price-${k}`}>{label}</label>
                  <span className="unit-input">
                    <input id={`price-${k}`} type="number" min={0} step={step} required value={draft.numbers[k]} onChange={(e) => setNumber(k, e.target.value)} />
                    <span>{unit}</span>
                  </span>
                </div>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      <div className="adm-price-sale">
        {draft.plans.length > 0 && (
          <fieldset className="adm-price-group adm-plans">
            <legend>
              <Icon name="star" /> Gói tháng
            </legend>
            <div className="adm-ptable">
              <div className="adm-pack-head adm-plan-grid" aria-hidden="true">
                <span>Tên gói</span>
                <span>Số lượt</span>
                <span>Giá</span>
                <span>Chu kỳ</span>
                <span className="adm-per">Đơn giá</span>
              </div>
              <ul className="adm-pack-list">
                {draft.plans.map((p, i) => (
                  <li key={p.tier} className="adm-pack-row adm-plan-row adm-plan-grid">
                    <label className="unit-input">
                      <input type="text" maxLength={30} aria-label="Tên gói" value={p.name} onChange={(e) => setPlan(i, { name: e.target.value })} />
                    </label>
                    <label className="unit-input">
                      <input type="number" min={1} step={1} aria-label="Số lượt" value={p.runs} onChange={(e) => setPlan(i, { runs: e.target.value })} />
                      <span>lượt</span>
                    </label>
                    <label className="unit-input">
                      <input type="number" min={1000} step={1000} aria-label="Giá (VNĐ)" value={p.price} onChange={(e) => setPlan(i, { price: e.target.value })} />
                      <span>VNĐ</span>
                    </label>
                    <label className="unit-input">
                      <input type="number" min={1} max={366} step={1} aria-label="Số ngày" value={p.days} onChange={(e) => setPlan(i, { days: e.target.value })} />
                      <span>ngày</span>
                    </label>
                    <PerRun runs={p.runs} price={p.price} />
                  </li>
                ))}
              </ul>
            </div>
          </fieldset>
        )}

        <fieldset className="adm-price-group adm-packs">
          <legend>
            <Icon name="plus" /> Gói lượt đang bán
          </legend>
          <div className="adm-ptable">
            <div className="adm-pack-head adm-pack-grid" aria-hidden="true">
              <span>Số lượt</span>
              <span>Giá</span>
              <span className="adm-per">Đơn giá</span>
              <span />
            </div>
            <ul className="adm-pack-list">
              {draft.packs.map((p) => (
                <li key={p.id} className="adm-pack-row adm-pack-grid">
                  <label className="unit-input">
                    <input type="number" min={1} step={1} aria-label="Số lượt" value={p.runs} onChange={(e) => setPack(p.id, { runs: e.target.value })} />
                    <span>lượt</span>
                  </label>
                  <label className="unit-input">
                    <input type="number" min={1} step={1000} aria-label="Giá (VNĐ)" value={p.price} onChange={(e) => setPack(p.id, { price: e.target.value })} />
                    <span>VNĐ</span>
                  </label>
                  <PerRun runs={p.runs} price={p.price} />
                  <button
                    type="button"
                    className="icon-only adm-row-remove"
                    aria-label="Bỏ gói này"
                    onClick={() => setDraft((x) => ({ ...x, packs: x.packs.filter((y) => y.id !== p.id) }))}
                  >
                    <Icon name="trash" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <button type="button" className="secondary small" onClick={() => setDraft((x) => ({ ...x, packs: [...x.packs, { id: nextId++, runs: "", price: "" }] }))}>
            <Icon name="plus" /> Thêm gói
          </button>
        </fieldset>
      </div>

      <div className="adm-form-foot">
        <span className="muted">{dirty ? "Có thay đổi chưa lưu" : "Chưa có thay đổi"}</span>
        <button type="button" className="secondary" disabled={!dirty} onClick={() => setDraft(draftOf(data))}>
          Hoàn tác
        </button>
        <SubmitButton disabled={!dirty}>Lưu giá mới</SubmitButton>
      </div>
      {(data.history ?? []).length > 0 && (
        <details className="adm-history">
          <summary>{data.history!.length} phiên bản trước</summary>
          <ul>
            {data.history!.map((h, i) => (
              <li key={i}>
                <Facts>
                  {h.version && <span>{h.version}</span>}
                  <span>{localTime(h.changed_at)}</span>
                </Facts>
              </li>
            ))}
          </ul>
        </details>
      )}
    </form>
  );
}
