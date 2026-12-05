// The results pages (SCRUM-156): the banner shows the world of the band the
// learner studies, as the submission screen does -- their band path, else
// where their latest assessment put them, else A1. results_stage.css picks the
// day or night painting from the theme. Shared helpers for the two pages'
// states live here too, so my_progress.js and my_responses.js draw the same
// empty, error and session panels.
(() => {
  "use strict";

  const page = document.getElementById("rs-page");
  // The band path is a learner's (STUDENT_ONLY): /account also loads this file for
  // teachers and administrators, who would only get a 403 and keep the A1 world.
  const learner = document.body.classList.contains("role-student");
  if (page && learner && window.studentStage) {
    fetch("/api/v1/learn/bands")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const band = d && ((d.plan && d.plan.goal && d.plan.goal.band_from) || d.suggested_from);
        if (band) window.studentStage.setWorld(page, band);
      })
      .catch(() => {});
  }

  const esc = (t) => window.escapeHtml(t);
  const icon = (name) => window.ui.icon(name);

  // A centred panel: an icon, a title, one sentence, optional actions (HTML).
  function state({ kind = "empty", title, body = "", actions = "", compact = false }) {
    const symbol = { empty: "inbox", error: "alert", success: "check-circle", sample: "chart" }[kind] || "info";
    return (
      `<div class="rs-state ${kind}${compact ? " compact" : ""}"${kind === "error" ? ' role="alert"' : ""}>` +
      `<div class="rs-state-art" aria-hidden="true">${icon(symbol)}</div>` +
      `<h3>${esc(title)}</h3>${body ? `<p>${esc(body)}</p>` : ""}` +
      `${actions ? `<div class="rs-state-actions">${actions}</div>` : ""}</div>`
    );
  }

  // The heading every card keeps once its body is replaced.
  function title(name, text, id) {
    return `<h2${id ? ` id="${id}"` : ""} class="rs-title">${icon(name)}<span>${esc(text)}</span></h2>`;
  }

  // "3,62": the way a Vietnamese reader writes a score.
  const score = (v) => Number(v).toFixed(2).replace(".", ",");

  // Statuses with no score yet, so the row links to the progress screen; and
  // AC-09.2: for a rejected or failed response no number is shown in any form.
  const PENDING = ["QUEUED", "RUNNING"];
  const NO_SCORE = ["REJECTED", "FAILED"];

  // One response as a row: the task, its status, its result, the way on.
  // `r` is a row of /me/responses or /me/progress; `when` is the line under the
  // title; `bandText` the band as the page writes it ("B1" or "B1 cuối").
  function row(r, { title: taskTitle, when, bandText }) {
    const id = encodeURIComponent(r.response_id);
    const pending = PENDING.includes(r.status);
    const failed = NO_SCORE.includes(r.status);
    const pill = failed ? "bad" : r.status === "COMPLETED" ? "good" : "wait";
    const hasScore = !failed && r.overall_0_6 != null;
    // A teacher may grade with a band alone (no score): it still shows, with
    // the same verified/estimate label (FR-21).
    const hasResult = hasScore || (!failed && r.overall_band != null);
    const label = r.teacher_verified
      ? `<small class="verified">${icon("check-circle")}Đã xác nhận</small>`
      : `<small>${icon("info")}Máy ước lượng</small>`;
    let result = '<span class="rs-no-score" aria-label="Chưa có điểm">—</span>';
    if (hasScore) {
      result =
        `<strong>${score(r.overall_0_6)} <span>/ 6${bandText ? ` · ${esc(bandText)}` : ""}</span></strong>` + label;
    } else if (hasResult) {
      result = `<strong>${esc(r.overall_band)}</strong>${label}`;
    }
    const href = pending ? `/responses/${id}/progress` : `/responses/${id}`;
    const action = pending ? "Tiến trình" : failed ? "Xem lý do" : "Báo cáo";
    return (
      `<article class="rs-row${hasResult ? "" : " no-score"}">` +
      `<div class="rs-task"><span class="rs-row-icon" aria-hidden="true">${icon(failed ? "alert" : pending ? "hourglass" : "file-check")}</span>` +
      `<div class="rs-task-copy"><b>${esc(taskTitle)}</b><small>${esc(when)}</small></div></div>` +
      `<div class="rs-row-status"><span class="rs-pill ${pill}">${esc(window.ui.statusName(r.status))}</span></div>` +
      `<div class="rs-result">${result}</div>` +
      `<a class="rs-row-action" href="${href}">${action}${icon("chevron-right")}</a></article>`
    );
  }

  const tableHead = () =>
    '<div class="rs-table-head" aria-hidden="true"><span>Bài nói</span><span>Trạng thái</span><span>Kết quả</span><span></span></div>';

  // The charts are drawn in their own units and scale with the card; their
  // labels keep the same size on the screen (12px) at any width.
  function sizeChartLabels() {
    document.querySelectorAll(".rs-page svg.trend-chart").forEach((svg) => {
      const scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
      if (scale > 0) svg.querySelectorAll("text").forEach((t) => (t.style.fontSize = `${12 / scale}px`));
    });
  }
  if (page) {
    new MutationObserver(() => requestAnimationFrame(sizeChartLabels)).observe(page, {
      childList: true,
      subtree: true,
    });
    window.addEventListener("resize", sizeChartLabels);
  }

  window.resultsStage = { state, title, score, row, tableHead };
})();
