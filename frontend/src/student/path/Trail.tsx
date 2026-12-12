// The learner's road: one part per band, each a winding trail of coins, with its
// companion and its scenery. A tick marks the lessons done; a golden flag marks the one
// to study next; a padlock marks what is not open. Opening a coin shows its card, which
// never changes the road.
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Icon } from "../../ui/Icon";
import { Glyph, VictoryEmblem } from "./Glyphs";
import { CAST } from "./mascots";
import { hop, placeCompanion, placeLessonCard } from "./placement";
import {
  chapters,
  geometry,
  isUnavailable,
  layout,
  LEVELS,
  type LessonRow,
  minutes,
  type Part,
  roadD,
  roadStars,
  type Point,
  type Geometry,
  STATUS_TEXT,
  THEMES,
  trailHeight,
} from "./model";

export function Trail({ parts, narrow }: { parts: Part[]; narrow: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const g = geometry(narrow);

  // The companions stand in the clearing of each part, and follow its width.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const paths = [...root.querySelectorAll<HTMLElement>(".rm-adventure-path")];
    paths.forEach(placeCompanion);
    const observer = new ResizeObserver((entries) => entries.forEach((entry) => placeCompanion(entry.target as HTMLElement)));
    paths.forEach((p) => observer.observe(p));
    return () => observer.disconnect();
  }, [parts, narrow]);

  // A companion says its tip once its part scrolls into view (decoration only).
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const mascot = entry.target as HTMLElement;
          observer.unobserve(mascot);
          mascot.classList.add("is-saying");
          window.setTimeout(() => mascot.classList.remove("is-saying"), 4200);
        }
      },
      { threshold: 0.7 },
    );
    root.querySelectorAll(".rm-mascot").forEach((m) => observer.observe(m));
    return () => observer.disconnect();
  }, [parts]);

  // The lesson card closes on a click elsewhere, on Escape (back to its coin), and on resize.
  useEffect(() => {
    if (!openId) return;
    const onClick = (e: MouseEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target && !target.closest("#node-card") && !target.closest(".node-coin")) setOpenId(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpenId(null);
      rootRef.current?.querySelector<HTMLElement>(`.node-coin[data-lesson="${CSS.escape(openId)}"]`)?.focus();
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [openId]);

  useEffect(() => {
    const close = () => setOpenId(null);
    window.addEventListener("resize", close);
    return () => window.removeEventListener("resize", close);
  }, []);

  const toggle = (id: string) => setOpenId((current) => (current === id ? null : id));

  return (
    <div className="rm-roadmap" id="path-units" aria-live="polite" ref={rootRef}>
      {parts.length === 0 ? (
        <p className="muted rm-empty">Lộ trình này chưa có bài học.</p>
      ) : (
        parts.map((part, k) => (
          <PartView key={`${part.band}-${k}`} part={part} k={k} isLast={k === parts.length - 1} g={g} openId={openId} onToggle={toggle} />
        ))
      )}
    </div>
  );
}

function PartView({
  part,
  k,
  isLast,
  g,
  openId,
  onToggle,
}: {
  part: Part;
  k: number;
  isLast: boolean;
  g: Geometry;
  openId: string | null;
  onToggle: (id: string) => void;
}) {
  const lessons = part.lessons;
  const nextId = lessons.find((l) => l.status === "new" || l.status === "started")?.lesson_id ?? null;
  const done = lessons.filter((l) => l.status === "completed").length;
  const total = lessons.length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const points = layout(lessons, nextId, g);
  const height = trailHeight(points, g);
  const band = part.band || "A1";
  const theme = THEMES[band] ?? THEMES.A1;
  const cast = CAST[band];
  const side = k % 2 ? "right" : "left";
  const signs = chapters(points);
  const d = roadD(points);
  const open = lessons.findIndex((l) => l.lesson_id === openId);
  const openLesson = open >= 0 ? lessons[open] : undefined;

  return (
    <section className={`path-part rm-level band-${band.toLowerCase()}`} aria-labelledby={`part-h-${k}`}>
      <header className="rm-level-head">
        <span className="rm-pill" aria-hidden="true">
          {band}
        </span>
        <h2 className="rm-level-name" id={`part-h-${k}`}>
          <span className="visually-hidden">{band}: </span>
          <span className="rm-adventure-title">{theme?.title}</span>
          <span className="rm-band-description">{LEVELS[band] ?? band}</span>
        </h2>
        <div className="rm-level-stat">
          <span>
            <b>
              {done}/{total}
            </b>{" "}
            bài
          </span>
          <span className="rm-bar" role="progressbar" aria-label={`Tiến độ ${band}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
            <span style={{ width: `${pct}%` }} />
          </span>
        </div>
      </header>
      <div className={`rm-path rm-adventure-path${isLast ? " is-last" : ""}`} style={{ "--h": `${height}px` } as CSSProperties}>
        <div className="rm-adventure-scenery" aria-hidden="true" />
        {signs.map((sign) => (
          <span key={sign.number} className="rm-chapter-label" style={{ top: sign.y }}>
            Chặng {sign.number}
            <span>
              {sign.start + 1}–{sign.end}
            </span>
          </span>
        ))}
        {cast && (
          <span
            className={`rm-deco rm-mascot rm-mascot-${side} rm-mascot-${cast.name}`}
            aria-hidden="true"
            onClick={(e) => hop(e.currentTarget)}
            onAnimationEnd={(e) => {
              if (e.animationName === "rm-hop") e.currentTarget.classList.remove("is-hopping");
            }}
          >
            <span className="rm-say">{cast.tip}</span>
            <span className="rm-mascot-art">
              <img src={cast.art} alt="" width={1254} height={1254} loading="lazy" decoding="async" />
            </span>
          </span>
        )}
        {points.length >= 2 && (
          <svg className="rm-road" width={2} height={height} viewBox={`-1 0 2 ${height}`} aria-hidden="true" focusable="false">
            <path className="rm-road-shadow" d={d} />
            <path className="rm-road-side" d={d} />
            <path className="rm-road-edge" d={d} />
            <path className="rm-road-fill" d={d} />
            <path className="rm-road-dash" d={d} />
            {roadStars(points).map((star, i) => (
              <path key={i} className="rm-road-star" d={star} />
            ))}
          </svg>
        )}
        <ol className="rm-nodes">
          {lessons.map((l, i) => (
            <LessonNode
              key={l.lesson_id}
              lesson={l}
              point={points[i] ?? { x: 0, y: 0 }}
              isNext={l.lesson_id === nextId}
              isFinish={i === lessons.length - 1}
              open={l.lesson_id === openId}
              onToggle={onToggle}
            />
          ))}
        </ol>
        {openLesson && <LessonCard lesson={openLesson} number={open + 1} />}
      </div>
    </section>
  );
}

function LessonNode({
  lesson: l,
  point,
  isNext,
  isFinish,
  open,
  onToggle,
}: {
  lesson: LessonRow;
  point: Point;
  isNext: boolean;
  isFinish: boolean;
  open: boolean;
  onToggle: (id: string) => void;
}) {
  const unavailable = isUnavailable(l.status);
  const next = isNext && !unavailable;
  const done = l.status === "completed";
  const state = unavailable ? "locked" : next ? "current next" : done ? "complete" : "available";
  const said = next ? (l.status === "started" ? "Đang học" : "Học tiếp theo") : (STATUS_TEXT[l.status ?? ""] ?? "Chưa học");
  return (
    <li
      className={`lesson-node ${state}${isFinish ? " rm-victory" : ""} ${l.status || "new"}`}
      style={{ "--dx": `${point.x}px`, "--y": `${point.y}px` } as CSSProperties}
    >
      <button
        type="button"
        className="node-coin rm-coin"
        data-lesson={l.lesson_id}
        aria-expanded={open}
        aria-label={`${l.title}${isFinish ? ", Bài cuối phần" : ""}, ${said}`}
        onClick={() => onToggle(l.lesson_id)}
      >
        {isFinish ? <VictoryEmblem /> : <Glyph name={unavailable ? "lock" : "book"} />}
      </button>
      <span className="visually-hidden lesson-state">{STATUS_TEXT[l.status ?? ""] ?? ""}</span>
      {next && (
        <span className="node-flag rm-flag" aria-hidden="true">
          {l.status === "started" ? "Học tiếp" : "Bắt đầu"}
        </span>
      )}
    </li>
  );
}

/** The card of an open coin: the lesson, its length, and the way in. */
function LessonCard({ lesson: l, number }: { lesson: LessonRow; number: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = l.lesson_id;

  // Placed once it is drawn: beside its coin, or floating when neither side fits.
  useEffect(() => {
    const card = ref.current;
    const box = card?.parentElement;
    const coin = box?.querySelector<HTMLElement>(`.node-coin[data-lesson="${CSS.escape(id)}"]`);
    if (!card || !box || !coin) return;
    placeLessonCard(box, coin, card);
    card.querySelector<HTMLElement>("a")?.focus({ preventScroll: true });
  }, [id]);

  const action = l.status === "completed" ? "Học lại" : l.status === "started" ? "Học tiếp" : "Học bài";
  const meta = `${minutes(l)} · ${Number(l.steps) || 0} bước`;
  return (
    <div id="node-card" className="rm-node-card" role="dialog" aria-label={l.title} ref={ref}>
      <small className="rm-node-card-eyebrow">
        Bài {number}
        {l.band ? ` · ${l.band}` : ""}
      </small>
      <strong className="rm-lesson-title">{l.title}</strong>
      {l.summary && <p className="rm-node-card-summary">{l.summary}</p>}
      <span className="rm-bubble-time">
        <Icon name="clock" />
        {meta}
      </span>
      {isUnavailable(l.status) ? (
        <p className="muted">{l.status === "locked" ? "Hoàn thành bài trước để mở khóa." : "Bài này không còn mở."}</p>
      ) : (
        <a className="rm-lesson-link" href={`/practice/lessons/${encodeURIComponent(id)}`}>
          <span className="rm-lesson-action">
            {action}
            <Icon name="arrow-right" />
          </span>
        </a>
      )}
    </div>
  );
}
