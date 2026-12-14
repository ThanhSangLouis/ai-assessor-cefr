// The learner's roadmap (D025, D027, D092): one part per band, A1 to C2, each a trail of
// lessons; beside it, what to study next, today's speaking time and the course's progress.
// No score and no ranking on this page. Since D074 the learner chooses the bands they
// study, and the roadmap then follows that plan. A path picked by hand is drawn whole.
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "../../ui/Icon";
import { api } from "../../api/client";
import { AppSelect } from "../account/AppSelect";
import { Spark } from "./Glyphs";
import { BandPlan } from "./BandPlan";
import { Nudges } from "./Nudges";
import { Side } from "./Side";
import { Trail } from "./Trail";
import { buildParts } from "./model";
import { BANDS_KEY, learnKey } from "./queries";
import type { BandsView, LearnView, PathView } from "./types";

const MOBILE = "(max-width: 700px)";

/** Phones draw the road tighter: the trail is drawn again when the width crosses that line. */
function useNarrow(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(MOBILE);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(MOBILE).matches,
    () => false,
  );
}

/** The learner's name from the header, or "bạn" when it is an address rather than a name. */
function greetingName(): string {
  const name = document.querySelector(".who-name")?.textContent?.trim() ?? "";
  return !name || name.includes("@") ? "bạn" : name;
}

export function PathScreen({ goals }: { goals: number[] }) {
  const chosen = new URLSearchParams(location.search).get("path");
  const narrow = useNarrow();
  const sideRef = useRef<HTMLElement>(null);
  const topButton = useRef<HTMLButtonElement>(null);
  const [showTop, setShowTop] = useState(false);

  // The plan of D074 comes first: the trail is drawn from it, so it waits for the answer.
  const bands = useQuery({
    queryKey: BANDS_KEY,
    queryFn: () => api.get("/api/v1/learn/bands") as Promise<BandsView>,
    retry: false,
  });
  const planReady = chosen !== null || bands.isSuccess || bands.isError;
  const plan = chosen ? null : (bands.data?.plan ?? null);

  const learn = useQuery({
    queryKey: learnKey(chosen),
    queryFn: () => api.get("/api/v1/learn", chosen ? { query: { path_id: chosen } } : undefined) as Promise<LearnView>,
  });
  const data = learn.data;
  const ready = !!data && planReady;
  const parts = ready ? buildParts(data.path, plan) : [];

  // The side column follows the page down while it fits in the window; taller than the
  // window it scrolls with the page, or its last cards stay hidden.
  useEffect(() => {
    const side = sideRef.current;
    if (!side) return;
    const fit = () => {
      side.classList.remove("is-tall");
      const style = getComputedStyle(side);
      if (style.position !== "sticky") return;
      const top = parseFloat(style.top) || 0;
      const limit = topButton.current?.getBoundingClientRect().top ?? window.innerHeight;
      side.classList.toggle("is-tall", side.offsetHeight + top > limit);
    };
    fit();
    let timer = 0;
    const onResize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(fit, 150);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.clearTimeout(timer);
    };
  }, [data, ready]);

  useEffect(() => {
    const side = sideRef.current;
    const button = topButton.current;
    if (!side || !button) return;
    const update = () => {
      // Wait for the entire sidebar, including the optional review card, to clear the button.
      const bottom = side.getBoundingClientRect().bottom;
      setShowTop(window.scrollY > 0 && bottom <= button.getBoundingClientRect().top);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(side);
    observer.observe(button);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update);
    };
  }, [data, ready]);

  return (
    <div id="path-page" className="roadmap-page">
      <header className="rm-hero" id="path-head">
        {data?.path ? (
          <Hero path={data.path} paths={data.paths} />
        ) : data ? (
          <h1>Lộ trình học</h1>
        ) : learn.isError ? null : (
          <>
            <div className="skeleton skeleton-title" />
            <div className="skeleton skeleton-line" />
          </>
        )}
      </header>

      <BandPlan />
      <Nudges lessonId={data?.next?.lesson_id} />

      {learn.isError ? (
        <p className="error">Không tải được lộ trình. Hãy tải lại trang.</p>
      ) : !ready ? (
        <div className="rm-content" aria-busy="true">
          <div className="rm-roadmap">
            <div className="skeleton skeleton-block" />
          </div>
        </div>
      ) : !data.path ? (
        <div className="rm-card">
          <div className="empty-state">
            <div className="empty-mark" aria-hidden="true">
              ◇
            </div>
            <h2>Chưa có lộ trình nào được xuất bản</h2>
            <p>Giảng viên của bạn sẽ xuất bản lộ trình học. Trong lúc chờ, bạn vẫn làm được bài đánh giá ở trang Nộp bài.</p>
          </div>
        </div>
      ) : (
        <div className="rm-content">
          <Trail parts={parts} narrow={narrow} />
          <aside className="rm-side" id="path-side" aria-label="Hôm nay" ref={sideRef}>
            <Side data={data} parts={parts} chosen={chosen} goals={goals} />
          </aside>
          <button
            ref={topButton}
            style={{ visibility: showTop ? "visible" : "hidden" }}
            type="button"
            className="rm-back-top"
            aria-label="Lên đầu trang"
            title="Lên đầu trang"
            onClick={() =>
              window.scrollTo({
                top: 0,
                behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
              })
            }
          >
            <Icon name="arrow-up" />
          </button>
        </div>
      )}
    </div>
  );
}

function Hero({ path, paths }: { path: PathView; paths: LearnView["paths"] }): ReactNode {
  return (
    <>
      <div className="rm-hero-text">
        <h1>
          Chào <span className="rm-name">{greetingName()}</span>, cùng luyện nói nhé! <Spark />
          <span className="visually-hidden"> - {path.title}</span>
        </h1>
        <p>Luyện nói mỗi ngày, tiến bộ từng bước.</p>
        {paths.length > 1 && (
          <div className="rm-path-switch">
            <label htmlFor="path-select">Lộ trình</label>
            <AppSelect
              id="path-select"
              value={path.path_id}
              onChange={(e) => {
                location.search = `?path=${encodeURIComponent(e.target.value)}`;
              }}
            >
              {paths.map((x) => (
                <option key={x.path_id} value={x.path_id}>
                  {x.title}
                </option>
              ))}
            </AppSelect>
          </div>
        )}
      </div>
      <span className="rm-girl" aria-hidden="true">
        <img src="/static/art/mascot_girl.png" alt="" width={224} height={150} />
      </span>
    </>
  );
}
