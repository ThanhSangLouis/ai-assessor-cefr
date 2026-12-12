// Result report screen. See docs/sdd/SPEC_WEB.md section M4.
//
// HONESTY NOTE, and the reason this screen is shaped the way it is
// --------------------------------------------------------------------------
// The scorer is trained on ONE overall label per response: the Speak & Improve
// corpus carries no per-criterion labels. `RidgeScorer.score` therefore writes
// `round(overall, 2)` into all five CriterionScore rows -- they are the same
// number five times, not five independent judgements. The old screen printed
// them as a five-row table with a "Do tin cay" column, which read as five
// separate assessments each backed by its own certainty. That was untrue in
// two ways at once:
//
//   1. there is only one estimate, and
//   2. `confidence` is not a confidence. It is the fraction of that
//      criterion's features the pipeline managed to compute. 19 of 19 features
//      present gives 100% even when the prediction is completely wrong.
//
// So: one overall score is the headline, the per-criterion numbers are not
// printed at all, and what used to be called "Do tin cay" is now labelled
// "Day du du lieu" with a sentence saying what it actually measures. What is
// kept is the part that is genuinely measured and genuinely useful to a
// learner -- pauses, fillers, words the recogniser could not hear, vocabulary
// range -- shown as evidence with a timestamp.
const reportEl = document.getElementById("evidence");
const ID = reportEl.dataset.responseId;

// D086: a teacher decided this very response while it is open. Say so here
// rather than link to the page already on screen; reloading is the reader's
// choice, since they may be listening to the recording.
document.addEventListener("live:review.done", (e) => {
  if (e.detail.response_id !== ID) return;
  e.preventDefault();
  window.toast("Giảng viên vừa duyệt bài này.", "ok", {
    sticky: true,
    link: { href: location.pathname, label: "Tải lại để xem" },
  });
});
// The QC limits in force, rendered by the server from active_qc().
const LIMITS = {
  minSeconds: Number(reportEl.dataset.minSeconds) || 20,
  maxSeconds: Number(reportEl.dataset.maxSeconds) || 300,
  maxMib: Number(reportEl.dataset.maxMib) || 25,
};
const escapeHtml = window.escapeHtml;
const mmss = window.ui.mmss;
const CRITERION_NAMES = window.ui.CRITERION_NAMES;
const isStudent = document.body.classList.contains("role-student");

// What the pipeline actually measures for each aspect. Mirrors
// CRITERION_FEATURES in aicefr/scoring/scorer.py. Written out in plain words so
// the reader can judge for themselves how much weight the evidence deserves.
const ASPECT_MEASURES = {
  range: "Số từ khác nhau, độ đa dạng từ vựng, độ dài trung bình của từ.",
  accuracy: "Mức độ máy nghe rõ từng từ.",
  fluency: "Tốc độ nói, số lần và độ dài các quãng ngừng.",
  coherence:
    "Số kiểu từ nối khác nhau trong bản chép lời. Mức đủ dữ liệu tính theo tổng số từ, " +
    "độ dài các đoạn nói liền mạch và tổng thời lượng.",
  phonology: "Mức độ máy nghe rõ và tỷ lệ im lặng trong bản ghi.",
};

// Aspects whose measurements are only an indirect proxy. Saying so beats
// letting the reader assume the machine judged their grammar or their accent.
const ASPECT_CAVEATS = {
  accuracy:
    "Đây là mức tự tin của bộ nhận dạng tiếng nói, không phải phép kiểm tra ngữ pháp. " +
    "Máy nghe không rõ có thể do phát âm, mà cũng có thể do micro hoặc tiếng ồn.",
  phonology:
    "Hệ thống không chấm phát âm theo âm vị. Chỉ số này suy ra từ việc máy nghe rõ đến đâu, " +
    "nên chịu ảnh hưởng của chất lượng bản ghi.",
  coherence:
    "Máy chỉ đếm từ nối, không biết từ nối có nối đúng ý hay cả bài có được sắp xếp " +
    "rõ ràng không.",
};

const EVIDENCE_KIND_NAMES = {
  pause: "ngừng dài",
  filler: "từ ngập ngừng",
  low_confidence_word: "từ máy nghe không rõ",
  lexical: "vốn từ",
  connector: "từ nối",
};

// "Day du du lieu": the share of the measurements for one aspect that the
// pipeline could actually compute on this recording. Deliberately NOT called a
// confidence, and deliberately not rounded up into a reassuring word.
function completeness(c) {
  if (c == null) return { percent: null, label: "Không đo được", full: false };
  const percent = Math.round(c * 100);
  if (percent >= 100) return { percent, label: "Đủ phép đo", full: true };
  return { percent, label: "Thiếu phép đo", full: false };
}

// A learner's own list says which task this answer was for and what they got on
// that task before: "Nói lại đề này" opens the same task again, and the new
// result is read against the last one. Staff do not record, so they do not ask.
// Never fails the report: without the list the page only loses those two things.
const ownList = isStudent
  ? fetch("/api/v1/me/responses")
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => [])
  : Promise.resolve([]);
let taskId = null;

function readOwnList(list) {
  const rows = Array.isArray(list) ? list : [];
  const at = rows.findIndex((r) => r.response_id === ID);
  if (at < 0) return;
  taskId = rows[at].task_id || null;
}

// Where "say it again" goes: the submit page, on this task.
function againHref() {
  return taskId ? `/?task=${encodeURIComponent(taskId)}` : "/";
}

const reportData = fetch(`/api/v1/responses/${ID}`).then((r) => {
  if (window.redirectToLoginIfExpired(r)) return null;
  return r.json();
});

Promise.all([reportData, ownList])
  .then(([d, list]) => {
    if (d === null) return;
    window.clearBusy(reportEl);
    if (d.detail) {
      reportEl.innerHTML = notFoundState();
      return;
    }
    // Not scored yet, so send the user back to the progress screen. In place of
    // this page in the history, for the reason given in progress.js.
    if (d.status === "QUEUED" || d.status === "RUNNING") {
      location.replace(`/responses/${ID}/progress`);
      return;
    }
    readOwnList(list);
    reportEl.innerHTML = buildReport(d);
    wirePlayer();
    wireKaraoke(d);
    loadCoach();
    loadLevel();
    // D056: guided listening adds its card once the player is on the page.
    document.dispatchEvent(new CustomEvent("report:ready"));
  })
  .catch(() => {
    window.clearBusy(reportEl);
    reportEl.innerHTML = offlineState();
    window.toast("Không kết nối được máy chủ.", "error");
  });

function notFoundState() {
  return (
    '<div class="empty-state"><div class="empty-mark" aria-hidden="true">∅</div>' +
    "<h2>Không tìm thấy bài này</h2>" +
    "<p>Mã bài có thể sai, hoặc bài thuộc về tài khoản khác. " +
    "Bạn chỉ xem được báo cáo của chính mình.</p>" +
    '<div class="button-row"><a class="button" href="/my-responses">Xem bài của tôi</a>' +
    '<a class="button secondary" href="/">Nộp bài mới</a></div></div>'
  );
}

function offlineState() {
  return (
    '<div class="empty-state"><div class="empty-mark" aria-hidden="true">⚠</div>' +
    "<h2>Không kết nối được máy chủ</h2>" +
    "<p>Báo cáo vẫn được lưu, chưa mất đi đâu. Hãy tải lại trang sau ít phút.</p>" +
    '<div class="button-row"><a class="button" href="">Tải lại trang</a></div></div>'
  );
}

// The report as a run of cards, in the order a learner asks: what did I get,
// what do I do next, what is that based on, and only then how it was measured.
// It used to be one card four screens long, with the next step in the middle
// and the evidence below two explanatory tables.
function buildReport(d) {
  const a = d.assessment || {};
  const rejected = d.status === "REJECTED" || d.status === "FAILED";
  const head =
    '<div class="card-head"><h2 id="result-h">Kết quả</h2>' +
    `${window.ui.statusBadge(d.status)}</div>`;

  // AC-09.2: when a response is rejected, the band and the score must NOT be
  // shown in any form whatsoever. That is why this branch comes before
  // everything else.
  if (rejected) return section("report-summary", "result-h", head + rejectionBlock(d)) + staffDetail(d, a, true);

  // D126 (owner, 09/12/2026: "chỉ chứa những thông tin mà họ thật sự cần"): a
  // learner's report is three cards -- the result and what to do next, the words
  // of the answer with the AI rewrite, the recording with its transcript. The
  // measurements, the comments, the list of moments and the targets in numbers
  // are for the teacher and the administrator, who open this same page (D068,
  // D100, SCRUM-195).
  return (
    section(
      "report-summary",
      "result-h",
      head +
        scoreBlock(d, a) +
        levelSlot(a) +
        (isStudent ? focusBlock(a) : factsBlock(d)) +
        nextStepBlock(a)
    ) +
    wordsCard(a) +
    (isStudent ? "" : commentsCard(a)) +
    evidenceCard(d, a) +
    staffDetail(d, a, false)
  );
}

// SCRUM-195: a learner reads the result, what to work on and the recording.
// How the machine got there -- versions, audio measurements, where each
// measurement stands -- is for the teacher and the administrator, who open
// this same page.
function staffDetail(d, a, open) {
  return isStudent ? "" : detailCard(d, a, open);
}

// D124: one answer's band is an estimate of that recording; the learner's result
// is the level, read from several answers. So the report of one answer carries
// the level right under its own score: the band once there is one, and until
// then how many tasks are counted and a way to the next one. Only the learner
// sees it (it is their own level, asked from /api/v1/me/level), and only on a
// scored answer.
function levelSlot(a) {
  if (!isStudent || a.overall_score == null) return "";
  return '<div class="level-strip" id="level-strip" aria-live="polite" hidden></div>';
}

function levelPips(done, needed) {
  let h = `<span class="level-pips" role="img" aria-label="Đã có ${done} trên ${needed} đề">`;
  for (let i = 0; i < needed; i += 1) h += `<i${i < done ? ' class="is-done"' : ""}></i>`;
  return `${h}</span>`;
}

function levelStrip(lv) {
  if (lv.status === "ok" && lv.band && lv.score != null) {
    return (
      `<b class="level-band">${escapeHtml(lv.band)}</b>` +
      '<div class="level-text"><strong>Trình độ hiện tại</strong>' +
      `<span>Trung bình ${lv.count} bài gần nhất · ${lv.score.toFixed(2).replace(".", ",")} / 6</span></div>` +
      `<a class="button secondary" href="/my-progress">${window.ui.icon("chart")}<span>Xem tiến độ</span></a>`
    );
  }
  const done = Math.min(lv.count, lv.needed);
  const missing = Math.max(1, lv.needed - lv.count);
  const why = lv.waiting ? ` · ${lv.waiting} bài đang chờ giảng viên` : "";
  const href = lv.next_task ? `/?task=${encodeURIComponent(lv.next_task.task_id)}` : "/";
  return (
    levelPips(done, lv.needed) +
    '<div class="level-text"><strong>Trình độ hiện tại</strong>' +
    `<span>Còn ${missing} đề nữa là có trình độ${why}</span></div>` +
    `<a class="button" href="${href}">${window.ui.icon("mic")}<span>Làm đề tiếp theo</span></a>`
  );
}

function loadLevel() {
  const slot = document.getElementById("level-strip");
  if (!slot) return;
  // A report without this strip is still a whole report: a failed request leaves the slot hidden.
  fetch("/api/v1/me/level")
    .then((r) => (r.ok ? r.json() : null))
    .then((lv) => {
      if (!lv || !lv.status) return;
      slot.dataset.state = lv.status;
      slot.innerHTML = levelStrip(lv);
      slot.hidden = false;
    })
    .catch(() => {});
}

// D100: the recording in four numbers, read off the recording and the
// transcript, not off the model. D126: on the staff's report only.
function factsBlock(d) {
  const seconds = d.audio_quality && d.audio_quality.duration_ms ? d.audio_quality.duration_ms / 1000 : null;
  const words = (d.speech_recognition && d.speech_recognition.words) || [];
  if (!seconds && !words.length) return "";
  const unclear = words.filter((w) => w.is_uncertain).length;
  const perMinute = seconds && words.length ? Math.round(words.length / (seconds / 60)) : null;
  const tile = (mark, value, label) =>
    `<li><span class="fact-mark">${window.ui.icon(mark)}</span><b>${value}</b><span>${label}</span></li>`;
  return (
    '<ul class="report-facts" aria-label="Số đo bản ghi">' +
    (seconds ? tile("clock", mmss(seconds), "thời lượng") : "") +
    (words.length ? tile("message", words.length, "từ") : "") +
    (perMinute ? tile("trend", perMinute, "từ / phút") : "") +
    (words.length ? tile("headphones", unclear, "từ máy nghe chưa rõ") : "") +
    "</ul>"
  );
}

function section(id, labelledBy, inner) {
  return `<section class="card anchor-target" id="${id}" aria-labelledby="${labelledBy}">${inner}</section>`;
}

// The next step sits in the result card itself. "Khía cạnh nên luyện trước"
// used to be a line of plain text under a fourteen-row table; it is now a
// button that opens the practice task for that aspect at this band.
function nextStepBlock(a) {
  const weak = a.weakest_criteria || [];
  // Picked from where the measurements stand against the reference answers,
  // not from a per-aspect score (there is none).
  const h = weak.length
    ? '<p class="next-step-line"><span class="next-step-label">Nên luyện trước</span>' +
      weak.map((c) => `<span class="aspect-chip">${escapeHtml(CRITERION_NAMES[c] || c)}</span>`).join("") +
      "</p>"
    : "";
  if (!isStudent) return h ? `<div class="next-step">${h}</div>` : "";
  // The lesson path picks its next lesson from this same weakest aspect (D068).
  const practise = weak.length
    ? `<a class="button" href="/practice">${window.ui.icon("target")}<span>Luyện ${escapeHtml((CRITERION_NAMES[weak[0]] || "").toLowerCase())}</span></a>`
    : `<a class="button" href="/practice">${window.ui.icon("target")}<span>Luyện tập</span></a>`;
  // The same task again, as a new answer with its own result. It used to open
  // the three-round drill of D069, which gives no score: a learner who said the
  // task again to be scored again got nothing new. The drill is reached from
  // the AI rewrite, where it is named as practice.
  const again = `<a class="button secondary" href="${againHref()}">${window.ui.icon("refresh")}<span>Nói lại đề này</span></a>`;
  // D126: the weakest aspect is named on the practice button itself, and the
  // progress page is one tap away in the navigation.
  return (
    `<div class="next-step"><div class="button-row">${practise}${again}` +
    `<a class="button secondary" href="/">${window.ui.icon("mic")}<span>Bài mới</span></a></div></div>`
  );
}

// D127, D125, D126: the words of the answer by band, and under them the answer
// rewritten one band higher (D069), filled in once the coach endpoint has said
// whether a rewrite exists or can be made. Hidden while there is neither.
function wordsCard(a) {
  const v = a.vocabulary;
  return (
    `<section class="card anchor-target" id="report-coach" aria-labelledby="coach-h"${v ? "" : " hidden"}>` +
    `<h2 id="coach-h">${v ? "Vốn từ trong bài" : "Lên band tiếp theo"}</h2>` +
    (v ? vocabularyWords(v) : "") +
    '<div id="coach-body"></div></section>'
  );
}

function commentsCard(a) {
  const body = commentBlock(a) + priorityBlock(a);
  if (!body) return "";
  return section(
    "report-comments",
    "comments-h",
    '<h2 id="comments-h">Nhận xét</h2>' + body
  );
}

// The recording, the evidence cards that seek it and the transcript, in one
// card with the player pinned to its top: clicking a piece of evidence plays
// it without the player scrolling out of sight.
function evidenceCard(d, a) {
  return section(
    "report-evidence",
    "evidence-h",
    `<div class="sticky-player"><h2 id="evidence-h">${isStudent ? "Nghe lại" : "Nghe lại và xem bằng chứng"}</h2>` +
      '<audio id="phat" controls preload="metadata" ' +
      `src="/api/v1/responses/${encodeURIComponent(ID)}/audio"></audio></div>` +
      transcriptBlock(d) +
      // D126: the transcript already marks the words to say again; the list of
      // moments is the staff's.
      (isStudent ? "" : foldedEvidence(a))
  );
}

// The evidence cards seek the player above, so they stay in this card, folded:
// the transcript already marks the same moments.
function foldedEvidence(a) {
  // D100: the moments are the useful part; they stay open, as a compact list.
  const n = (a.evidence || []).length;
  const body = evidenceBlock(a).replace(/^<h3[^>]*>[^<]*<\/h3>/, "");
  return `<div id="report-evidence-list"><h3 class="block-title">Khoảnh khắc nên nghe lại${n ? ` <span class="count">${Math.min(n, 6)}</span>` : ""}</h3>${body}</div>`;
}

// FR-27: the provenance fields appear at the foot of every report. Folded,
// because the reader who needs them knows to open them, and printing opens
// every fold. Open from the start on a rejected response: there the audio
// quality table is the explanation.
function detailCard(d, a, open) {
  return (
    `<details class="card anchor-target detail-card" id="report-detail"${open ? " open" : ""}>` +
    "<summary>Chi tiết kỹ thuật</summary>" +
    (open ? "" : `<div id="report-aspects">${aspectBlock(a)}${indicatorBlock(a)}</div>` + windowBlock(a)) +
    qualityBlock(d) +
    provenanceBlock(d, a) +
    "</details>"
  );
}

function rejectionBlock(d) {
  const reasons = (d.reasons || [])
    .map((r) => escapeHtml(HINTS[r] || window.ui.reasonName(r)))
    .join(" ");
  const again = isStudent
    ? `<div class="button-row"><a class="button" href="${againHref()}">Ghi âm lại đề này</a></div>`
    : "";
  return (
    '<div class="notice notice-danger"><b>Bản ghi chưa dùng được.</b> ' +
    `${reasons} Hệ thống không chấm điểm cho bài này.</div>` +
    again
  );
}

// Reason codes written out in Vietnamese for students to read. FR-09 and FR-28
// require saying which measure went over which threshold and how to fix it,
// instead of showing a bare technical code.
const HINTS = {
  AUDIO_TOO_SHORT:
    `Bài nói ngắn hơn ${LIMITS.minSeconds} giây. Hãy nói dài hơn, ` +
    "khoảng 30 giây trở lên để chấm ổn định.",
  AUDIO_TOO_LONG: `Bài nói dài hơn ${LIMITS.maxSeconds} giây. Hãy rút gọn lại.`,
  AUDIO_TOO_LARGE:
    `File vượt quá ${LIMITS.maxMib} MiB, hoặc giải mã ra quá lớn ` +
    "(tần số mẫu quá cao hay quá nhiều kênh). Hãy ghi âm ngay trên trang, " +
    "hoặc xuất lại bản ghi tối đa 48 kHz.",
  WRONG_SAMPLE_RATE: "File không ở tần số 16 kHz. Hãy xuất lại đúng định dạng.",
  HIGH_SILENCE_RATIO: "Bản ghi có quá nhiều khoảng lặng. Hãy thu ở nơi yên tĩnh và nói liên tục hơn.",
  CLIPPING_DETECTED: "Âm thu quá to nên bị méo. Hãy để micro xa miệng hơn hoặc giảm mức thu.",
  LOW_SNR: "Tiếng ồn nền lấn át giọng nói. Hãy thu ở nơi yên tĩnh hơn.",
  ASR_FAILED: "Hệ thống không nhận dạng được bản ghi này.",
  ASR_EMPTY_TRANSCRIPT: "Không nghe được lời nói nào trong bản ghi.",
  PROCESSING_INTERRUPTED: "Quá trình xử lý bị gián đoạn. Hãy nộp lại bài.",
  LANGUAGE_NOT_ENGLISH:
    "Bản ghi có vẻ không phải tiếng Anh nên hệ thống không chấm. Giảng viên sẽ nghe lại.",
};

// Say which measurement fell outside what the model can handle, and what to do
// about it.
//
// "Not enough reliable evidence" is true but useless: a student cannot act on
// it. The commonest cause by far is a recording longer than anything the model
// was trained on, and that has an obvious remedy -- but only if somebody says so.
const OUT_OF_RANGE_TEXT = {
  total_dur: (it) =>
    `Bài dài <b>${Math.round(it.value)} giây</b>. Hệ thống chỉ chấm được bài khoảng ` +
    `${Math.round(it.trained_low)}–${Math.round(it.trained_high)} giây ` +
    `(tối đa ${Math.round(it.accepted_high)} giây). Hãy ghi lại ngắn gọn hơn.`,
  vad_speech_sec: (it) =>
    `Thời lượng nói thực tế <b>${Math.round(it.value)} giây</b>, dài hơn mức hệ thống ` +
    `chấm được (tối đa khoảng ${Math.round(it.accepted_high)} giây).`,
  n_words: (it) =>
    `Bài có <b>${Math.round(it.value)} từ</b>, ngoài khoảng ` +
    `${Math.round(it.trained_low)}–${Math.round(it.trained_high)} từ mà hệ thống chấm được.`,
  words_per_sec: (it) =>
    `Tốc độ nói <b>${it.value.toFixed(2)} từ/giây</b>, ngoài khoảng ` +
    `${it.trained_low.toFixed(2)}–${it.trained_high.toFixed(2)} mà hệ thống chấm được.`,
};

function whyNotScored(d, a) {
  const items = a.out_of_range || [];
  const reasons = d.reasons || [];
  let h = "";

  if (items.length) {
    h +=
      '<div class="notice"><b>Vì sao chưa chấm được.</b><ul>' +
      items
        .map((it) => {
          const line = OUT_OF_RANGE_TEXT[it.feature];
          if (line) return `<li>${line(it)}</li>`;
          return isStudent
            ? "<li>Bản ghi khác xa các bài máy chấm được.</li>"
            : `<li>Phép đo <code>${escapeHtml(it.feature)}</code> = ${it.value}, ngoài khoảng ` +
                `${it.trained_low}–${it.trained_high}.</li>`;
        })
        .join("") +
      "</ul></div>";
  }

  // Bai khong phai tieng Anh khong bi tu choi ma chuyen giang vien (REVIEW_REQUIRED),
  // nen di qua day chu khong qua rejectionBlock -- phai noi ro ly do o day.
  if (reasons.includes("LANGUAGE_NOT_ENGLISH")) {
    h += `<div class="notice">${escapeHtml(HINTS.LANGUAGE_NOT_ENGLISH)}</div>`;
  }
  if (reasons.includes("ASR_HALLUCINATION")) {
    h += isStudent
      ? '<div class="notice">Bản ghi có đoạn im lặng dài nên bản chép lời có thể chưa đầy đủ. ' +
        "Lần sau hãy dừng ghi ngay khi nói xong.</div>"
      : '<div class="notice">Bộ nhận dạng tiếng nói lặp lại một từ nhiều lần bất thường — ' +
        "thường xảy ra khi bản ghi có đoạn im lặng dài ở cuối. Phần lặp đã được cắt bỏ, " +
        "nhưng bản chép lời có thể chưa đầy đủ.</div>";
  }
  if (reasons.includes("ASR_VERSION_MISMATCH")) {
    h += isStudent
      ? '<div class="notice">Kết quả bài này cần giảng viên xác nhận.</div>'
      : '<div class="notice">Hệ nhận dạng đang chạy khác với hệ mà mô hình được huấn luyện, ' +
        "nên điểm có thể lệch. Kết quả cần giảng viên xác nhận.</div>";
  }
  return h;
}

// Cờ lạc đề / đọc lại đề: điểm vẫn giữ nguyên, chỉ báo để giảng viên nghe lại.
function flagBlock(d) {
  const reasons = d.reasons || [];
  let h = "";
  if (reasons.includes("OFF_TOPIC_SUSPECTED")) {
    h +=
      '<div class="notice">Bài nói có vẻ <b>chưa bám đề</b>. Điểm không bị trừ; ' +
      "giảng viên sẽ nghe lại để xác nhận.</div>";
  }
  if (reasons.includes("PROMPT_COPY_SUSPECTED")) {
    h +=
      '<div class="notice">Một phần lớn bài nói <b>trùng nguyên văn với đề bài</b>. ' +
      "Hãy trả lời bằng lời của bạn. Giảng viên sẽ nghe lại để xác nhận.</div>";
  }
  return h;
}

// D031, D059: where the estimate stands among the six bands, drawn as the blocks
// of the product's mark. The estimated band takes the accent colour.
// D119: the learner sees ONE band, so the bands the confidence interval also
// reaches are no longer shaded here.
// Decorative: the band is written beside it.
function bandPodium(a) {
  const heights = { A1: 34, A2: 46, B1: 58, B2: 70, C1: 82, C2: 94 };
  return window.ui.cubes(
    Object.keys(heights).map((b) => ({
      label: b,
      h: heights[b],
      cls: b === a.overall_band ? "is-band" : "is-dim",
    })),
    "band-podium"
  );
}

// D078: beside the score and the band, where the result stands inside the
// band and how far the next one is.
const PLACE = { low: "Đầu band", mid: "Giữa band", high: "Cuối band" };

function bandPlace(p) {
  if (!p) return "";
  const where = PLACE[p.part] || "";
  return p.part === "high" && p.next ? `${where}, sắp lên ${escapeHtml(p.next)}` : where;
}

function bandTrack(p) {
  if (!p) return "";
  const at = Math.round(p.share * 100);
  return (
    `<div class="band-track" role="img" aria-label="${escapeHtml(bandPlace(p))}">` +
    `<span class="band-track-fill" style="width:${at}%"></span><span class="band-track-mark" style="left:${at}%"></span></div>` +
    `<div class="band-track-ends"><span>${escapeHtml(p.band)}</span><span>${p.next ? escapeHtml(p.next) : ""}</span></div>`
  );
}

// ONE overall result. There is no second, third or fifth number to show.
function scoreBlock(d, a) {
  if (a.overall_score == null) {
    return (
      '<div class="notice">Hệ thống <b>chưa chấm</b> bài này vì không đủ căn cứ tin cậy. ' +
      "Bài đã được chuyển cho giảng viên xem lại. Phần bằng chứng bên dưới vẫn dùng được " +
      "để tự luyện.</div>" +
      whyNotScored(d, a)
    );
  }

  // After a review the teacher's band is the result; the 0-6 number stays as
  // the reference it was decided against, not as a second headline.
  const verified = a.teacher_verified && a.overall_band;
  let h = `<div class="score-panel" data-band="${escapeHtml(a.overall_band || "")}">`;
  h += verified
    ? `<div class="score-figure">
      <span class="score">${escapeHtml(a.overall_band)}</span>
      <span class="score-scale">giảng viên xác nhận</span>
    </div>`
    : `<div class="score-figure">
      <span class="score">${a.overall_score.toFixed(2)}</span>
      <span class="score-scale">trên thang 0 – 6</span>
    </div>`;
  h += bandPodium(a);
  h += '<div class="score-meta">';
  h += verified
    ? `<span class="score-ref">Điểm tham chiếu ${a.overall_score.toFixed(2)} / 6</span>`
    : `<span class="score-band">${escapeHtml(a.overall_band)}</span>`;
  if (a.band_position) {
    h += `<p class="band-place">${bandPlace(a.band_position)}</p>${bandTrack(a.band_position)}`;
  }
  // D119: the 90 % interval is no longer shown here. It usually reaches more
  // than one band, so it read as "the machine could not decide" on the report;
  // the learner gets one band per response and a level on the progress page, and
  // the interval stays on the teacher's review screen (frontend/src/teacher/review).
  // FR-21, BR-01: the "estimate" label goes with every report a teacher or an
  // administrator reads, and with every report on paper.
  // D126: on a learner's screen it is not shown (the owner's call: the status
  // badge already says a teacher is still to confirm, and the page that
  // explains the bands is in the lesson path); the printed report keeps it,
  // because that is the copy that leaves the app.
  const estimate = verified
    ? "Giảng viên đã xác nhận band · không phải chứng chỉ CEFR"
    : "Ước lượng của máy cho riêng bài này · không phải chứng chỉ CEFR";
  h += isStudent
    ? `<p class="score-caption print-only">${estimate}</p>`
    : `<p class="score-caption">${estimate}` +
      // D119: only a response that is waiting for a teacher says one will confirm it.
      (!verified && d.status === "REVIEW_REQUIRED" ? " · <b>giảng viên sẽ xác nhận</b>" : "") +
      // D028: what the band describes, and what the machine measured of it.
      ' · <a class="band-help" href="/bands">Band nghĩa là gì?</a></p>';
  h += "</div></div>";
  h += vocabularyVerdict(a);
  h += flagBlock(d);

  // Cảnh báo chưa hiệu chuẩn. Việc ĐỌC `calibration_version` để quyết định
  // đã hiệu chuẩn hay chưa nằm ở `Assessment.is_calibrated` phía máy chủ —
  // trước đây biểu thức chính quy này là bản sao thứ hai của cùng một luật.
  const cal = a.calibration_version || "";
  if (!isStudent && !a.is_calibrated && !a.interval) {
    h +=
      `<p class="muted small-note" title="${escapeHtml(cal || "chưa có")}">Mô hình chưa hiệu chuẩn: ` +
      "đọc như chỉ dấu mức độ, chưa phải phép đo chính xác.</p>";
  }
  return h;
}

// D127: the words of the answer by band (`wordsCard`). With the vocabulary
// ceiling on (`model_band` is set) the result card also says how the result was
// reached (`vocabularyVerdict`): speaking, vocabulary, and the lower of the two.
// Without it, the words are shown as what they are -- evidence -- and nothing is
// said about the result.
const VOCAB_BANDS = ["B1", "B2", "C1", "C2"];
const BASIC_BANDS = ["A1", "A2"];
// How many words of a band a row shows before the rest folds away.
const WORDS_SHOWN = 12;

function wordChips(words) {
  return words.map((w) => `<span class="word-chip" lang="en">${escapeHtml(w)}</span>`).join("");
}

function vocabularyRows(bands, counts, words) {
  return bands.filter((b) => (counts || {})[b] > 0).map((b) => {
    // One order on the page, the one a reader can look a word up in: A to Z.
    const listed = [...((words || {})[b] || [])].sort((x, y) => x.localeCompare(y, "en"));
    const folded = listed.slice(WORDS_SHOWN);
    // The count is of every word. A row shows a dozen; the rest the result
    // holds opens in the same run of words, and words it does not hold are
    // only counted.
    const unlisted = Number(counts[b]) - listed.length;
    const uncounted = unlisted > 0 ? `<span class="vocab-more">và ${unlisted} từ khác</span>` : "";
    const more = `và ${folded.length + Math.max(unlisted, 0)} từ khác`;
    const rest = folded.length
      ? `<span class="vocab-rest" hidden>${wordChips(folded)}${uncounted}</span>` +
        `<button type="button" class="vocab-toggle" aria-expanded="false" data-more="${more}">${more}</button>`
      : uncounted;
    return (
      `<li><b>${b}</b><span class="vocab-count">${Number(counts[b])} từ</span>` +
      `<div class="vocab-chips">${wordChips(listed.slice(0, WORDS_SHOWN))}${rest}</div></li>`
    );
  });
}

// "và N từ khác" opens the rest of a band's words and closes them again.
reportEl.addEventListener("click", (event) => {
  const toggle = event.target.closest(".vocab-toggle");
  if (!toggle) return;
  const rest = toggle.previousElementSibling;
  rest.hidden = !rest.hidden;
  toggle.setAttribute("aria-expanded", String(!rest.hidden));
  toggle.textContent = rest.hidden ? toggle.dataset.more : "Thu gọn";
});

function vocabularyWords(v) {
  const counts = v.counts || {};
  const words = v.words || {};
  const rows = vocabularyRows(VOCAB_BANDS, counts, words);
  // D125, D126: the basic words too, so the rows add up to the whole answer and
  // a learner sees which everyday words the answer leans on. A result stored
  // before the words were kept has only their number.
  const basic = Number(counts.A1 || 0) + Number(counts.A2 || 0);
  const kept = BASIC_BANDS.some((b) => (words[b] || []).length);
  let first = "";
  if (kept) first = vocabularyRows(BASIC_BANDS, counts, words).join("");
  else if (basic && rows.length) first = `<li><b>A1–A2</b><span class="vocab-count">${basic} từ</span></li>`;
  if (!first && !rows.length) return '<p class="muted">Bài dùng các từ cơ bản (A1, A2).</p>';
  return `<ul class="vocab-words">${first}${rows.join("")}</ul>`;
}

function vocabularyVerdict(a) {
  const v = a.vocabulary;
  if (!v || !a.model_band) return "";
  const reasons = a.reasons || [];
  const shown = v.band === "A2" ? "A1–A2" : v.band === "C1" ? "C1 trở lên" : v.band;
  let h =
    '<div class="vocab-panel"><dl class="vocab-parts">' +
    `<div><dt>Kỹ năng nói</dt><dd>${escapeHtml(a.model_band)}</dd></div>` +
    `<div><dt>Vốn từ</dt><dd>${escapeHtml(shown)}</dd></div>` +
    `<div class="is-result"><dt>Kết quả</dt><dd>${escapeHtml(a.overall_band || "")}</dd></div>` +
    "</dl>";
  if (reasons.includes("VOCABULARY_CEILING")) {
    h +=
      `<p class="vocab-why">Cần ít nhất ${Number(v.needed)} từ khác nhau ở mức ${escapeHtml(a.model_band)} trở lên ` +
      `để đạt ${escapeHtml(a.model_band)}.</p>`;
  } else if (reasons.includes("VOCABULARY_BELOW_BAND")) {
    h += '<p class="vocab-why">Vốn từ trong bài thấp hơn kỹ năng nói. Giảng viên sẽ nghe lại để quyết định.</p>';
  }
  return h + "</div>";
}

// Long recordings: what was actually scored, and how the parts compared.
//
// The model was fitted on responses of 26.7-60.7 seconds. A five-minute talk is
// scored by cutting it into windows the model can handle and taking the median,
// which is a defensible rule but an UNMEASURED one -- no study says a median of
// window scores predicts a rater's judgement of the whole. So the screen never
// shows the aggregated number on its own: it shows where each window fell, what
// each one got, and how far apart they were, because a teacher's first question
// is whether the parts agreed with each other or the speaker changed halfway.
//
// `window_spread` is the number that carries the warning. Two windows agreeing
// to within 0.2 says the median is standing on something. Windows 1.5 apart say
// the single figure above is hiding two different performances, and the reader
// should distrust it rather than round it off.
const SPREAD_DISAGREE = 0.8;

function windowBlock(a) {
  const ws = a.windows || [];
  if (ws.length < 2) return "";

  const scored = ws.filter((w) => w.overall_score != null);
  const spread = a.window_spread;
  const total = ws[ws.length - 1].end_s || 0;

  let h = '<h3 class="block-title">Bài dài được chấm theo từng đoạn</h3>';
  h +=
    '<div class="notice notice-warn"><b>Điểm tạm, chưa kiểm định.</b> ' +
    `Bản ghi dài ${Math.round(total)} giây, dài hơn mọi bài mà mô hình từng được huấn luyện. ` +
    `Hệ thống cắt thành ${ws.length} đoạn nằm trong tầm mô hình chấm được, chấm riêng từng ` +
    "đoạn rồi lấy <b>trung vị</b>. Cách gộp này là một quy tắc có lý lẽ nhưng " +
    "<b>chưa được kiểm định trên dữ liệu</b>, nên bài luôn được chuyển cho giảng viên. " +
    "Muốn có điểm chấm trực tiếp thì nộp bài ngắn hơn.</div>";

  // The strip is laid out to scale: a reader can see at a glance that the
  // windows tile the whole recording without gaps, which is the property that
  // stops a speaker losing a sentence at a boundary.
  h += '<div class="window-strip" role="list">';
  for (const w of ws) {
    const width = total ? ((w.end_s - w.start_s) / total) * 100 : 100 / ws.length;
    const label =
      w.overall_score == null ? "chưa chấm được" : `${w.overall_score.toFixed(2)} · ${w.band}`;
    h +=
      `<div class="window-chunk${w.overall_score == null ? " unscored" : ""}" role="listitem"` +
      ` style="flex:0 0 ${width.toFixed(2)}%"` +
      ` title="Đoạn ${w.index + 1}: ${mmss(w.start_s)}–${mmss(w.end_s)}">` +
      `<b>${escapeHtml(label)}</b>` +
      `<span class="muted">${mmss(w.start_s)}–${mmss(w.end_s)}</span></div>`;
  }
  h += "</div>";

  if (spread != null && scored.length > 1) {
    const wide = spread >= SPREAD_DISAGREE;
    h +=
      `<p class="${wide ? "notice notice-warn" : "muted"}">` +
      `Khoảng cách giữa đoạn cao nhất và thấp nhất: <b>${spread.toFixed(2)} điểm</b>. ` +
      (wide
        ? "Các đoạn chênh nhau nhiều, nên con số tổng ở trên đang che mất hai phần bài " +
          "nói rất khác nhau. Hãy nghe lại từng đoạn thay vì đọc mỗi điểm tổng."
        : "Các đoạn cho kết quả gần nhau, nên điểm tổng phản ánh khá nhất quán cả bài.") +
      "</p>";
  }

  const failed = ws.length - scored.length;
  if (failed) {
    h +=
      `<p class="muted">${failed} đoạn không chấm được và đã bị loại khỏi phép tính trung vị.</p>`;
  }
  return h;
}

const INDICATOR_NAMES = {
  log_uniq: "Số từ khác nhau (log)",
  ttr: "Tỉ lệ từ khác nhau",
  mean_word_len: "Độ dài từ trung bình",
  asr_conf_mean: "Độ rõ khi máy nghe",
  asr_conf_geo: "Độ rõ khi máy nghe (trung bình nhân)",
  words_per_sec: "Tốc độ nói",
  vad_articulation_rate: "Tốc độ phát âm",
  vad_mean_pause: "Độ dài khoảng ngừng",
  vad_pause_per_min: "Số lần ngừng mỗi phút",
  vad_long_pause_ratio: "Tỉ lệ ngừng dài",
  n_words: "Số từ",
  vad_mean_seg_len: "Độ dài đoạn nói liền",
  total_dur: "Thời lượng",
  vad_silence_ratio: "Tỉ lệ im lặng",
};

// Chỉ báo theo tiêu chí (D022). Vị trí của một phép đo so với bài nói tham
// chiếu, đã quy về cùng chiều "cao hơn là tốt hơn". KHÔNG phải điểm tiêu chí.
function indicatorBlock(a) {
  const rows = a.indicators || [];
  if (!rows.length) return "";
  let h =
    '<details class="fold"><summary>Chỉ báo theo khía cạnh (không phải điểm), ' +
    `${rows.length} phép đo</summary>`;
  h +=
    '<p class="muted">Mỗi dòng cho biết phép đo của bạn đứng ở đâu so với các bài nói ' +
    "trong tập tham chiếu. Đây là vị trí, không phải điểm; mô hình chỉ có một điểm tổng thể.</p>";
  h += "<table><thead><tr><th>Khía cạnh</th><th>Phép đo</th><th>Vị trí</th></tr></thead><tbody>";
  rows.forEach((r) => {
    const standing = r.higher_is_better ? r.percentile : 1 - r.percentile;
    h +=
      `<tr><td>${escapeHtml(CRITERION_NAMES[r.criterion] || r.criterion)}</td>` +
      `<td>${escapeHtml(INDICATOR_NAMES[r.feature] || r.feature)}</td>` +
      `<td>tốt hơn khoảng ${Math.round(standing * 100)}% bài tham chiếu</td></tr>`;
  });
  return h + "</tbody></table></details>";
}

// Replaces the old five-row score table. No per-aspect score is printed,
// because no per-aspect score exists: the model has one output.
function aspectBlock(a) {
  const rows = a.criteria || [];
  let h = '<h2 id="aspects-h">Các khía cạnh được đo</h2>';
  h +=
    '<p class="muted">Không có điểm riêng cho từng khía cạnh: mô hình chỉ cho <b>một điểm tổng thể</b>. ' +
    "Bảng nói máy đo gì ở mỗi khía cạnh.</p>";

  if (!rows.length) {
    h += '<p class="muted">Không có phép đo nào cho bài này.</p>';
    return h;
  }

  h +=
    "<table><thead><tr><th>Khía cạnh</th><th>Hệ thống đo gì</th>" +
    "<th>Đầy đủ dữ liệu</th></tr></thead><tbody>";
  rows.forEach((c) => {
    // `coverage` la ten moi; `confidence` la ten cu con nam trong cac bao
    // cao da luu truoc khi doi ten. Doc ca hai, khong migrate CSDL.
    const done = completeness(c.coverage ?? c.confidence);
    let cell;
    if (done.percent == null) {
      cell = '<span class="muted">Không đo được trên bản ghi này</span>';
    } else {
      cell =
        `<b>${done.percent}%</b> phép đo tính được` +
        (done.full ? "" : '<br><span class="muted">Một số phép đo thiếu dữ liệu</span>');
    }
    let what = escapeHtml(ASPECT_MEASURES[c.criterion] || "—");
    if (ASPECT_CAVEATS[c.criterion]) {
      what += `<br><span class="muted">${escapeHtml(ASPECT_CAVEATS[c.criterion])}</span>`;
    }
    h +=
      `<tr><td><b>${escapeHtml(CRITERION_NAMES[c.criterion] || c.criterion)}</b></td>` +
      `<td>${what}</td><td>${cell}</td></tr>`;
  });

  h += "</tbody></table>";

  // The one-line explanation the column header alone cannot carry. This used to
  // be labelled "Do tin cay", which it never was.
  h +=
    '<p class="muted"><b>Đầy đủ dữ liệu</b>: phần phép đo tính được trên bản ghi, ' +
    "không phải độ đúng của điểm.</p>";
  return h;
}

// FR-25. Every sentence here cites the evidence it stands on, and the citation
// is rendered -- not kept in the payload where nobody would ever check it. A
// reader who cannot trace a claim has no way to tell measurement from filler.
function commentBlock(a) {
  const cs = a.comments || [];
  if (!cs.length) return "";
  // D100: a citation is a chip that plays the moment it cites, not an id to look up.
  const byId = new Map((a.evidence || []).map((e) => [e.evidence_id, e]));
  let h = '<ul class="comment-list">';
  for (const c of cs) h += commentItem(c, byId, "");
  return h + "</ul>";
}

function commentItem(c, byId, lead) {
  const refs = (c.evidence_refs || [])
    .map((id) => {
      const e = byId.get(id);
      if (e && e.start_s != null) {
        return `<button type="button" class="ref-chip" data-seconds="${e.start_s}" title="Bằng chứng ${escapeHtml(id)}">${window.ui.icon("play")}${mmss(e.start_s)}</button>`;
      }
      if (isStudent) return "";
      const what = e ? EVIDENCE_KIND_NAMES[e.kind] || e.kind : id;
      return `<span class="ref-chip" title="Bằng chứng ${escapeHtml(id)}">${escapeHtml(what)}</span>`;
    })
    .join("");
  const mark = window.ui.icon(COMMENT_MARKS[c.criterion] || "message");
  let h = `<li class="comment"><span class="comment-mark">${mark}</span><div><p>${lead}${escapeHtml(c.text)}</p>`;
  if (refs) h += `<p class="comment-refs"><span class="visually-hidden">Dựa trên bằng chứng: </span>${refs}</p>`;
  return h + "</div></li>";
}

// D126: what a learner should work on, in the result card: the comment on the
// aspect the answer is weakest in, named, and under it the measurements that
// pull the score down most (FR-26). The other comments stay on the staff report.
function focusBlock(a) {
  const weak = a.weakest_criteria || [];
  const byId = new Map((a.evidence || []).map((e) => [e.evidence_id, e]));
  const items = (a.comments || [])
    .filter((c) => weak.includes(c.criterion))
    .map((c) => commentItem(c, byId, `<b>${escapeHtml(CRITERION_NAMES[c.criterion] || c.criterion)}.</b> `))
    .join("");
  const priorities = priorityItems(a);
  if (!items && !priorities) return "";
  return (
    '<div class="focus"><h3 class="block-title">Cần luyện trước</h3>' +
    (items ? `<ul class="comment-list">${items}</ul>` : "") +
    (priorities ? `<ol class="priority-list">${priorities}</ol>` : "") +
    "</div>"
  );
}

const COMMENT_MARKS = { fluency: "clock", range: "book-open", coherence: "layers", accuracy: "headphones", phonology: "volume" };

// FR-26. At most two, and none at all when confidence is low: advice built on a
// measurement the system does not trust is worse than saying nothing, because
// the student cannot tell which kind they are reading.
function priorityBlock(a) {
  const items = priorityItems(a);
  return items ? `<h3 class="block-title">Luyện tiếp</h3><ol class="priority-list">${items}</ol>` : "";
}

function priorityItems(a) {
  let h = "";
  for (const p of a.priorities || []) {
    const impact = Number(p.impact).toFixed(2).replace(".", ",");
    h +=
      `<li class="priority"><span class="comment-mark">${window.ui.icon("target")}</span><p>${escapeHtml(p.text)}</p>` +
      `<span class="impact-chip" title="Ước tính phép đo này đang kéo điểm xuống">−${impact} điểm</span></li>`;
  }
  return h;
}

// The genuinely measured part, and the part a learner can act on.
function evidenceBlock(a) {
  const ev = a.evidence || [];
  let h = '<h3 class="block-title">Bằng chứng trên bản ghi</h3>';
  if (!ev.length) {
    return h + '<p class="muted">Chưa đủ bằng chứng để đưa nhận xét.</p>';
  }
  h += '<div class="evidence-grid">';
  // FR-24: at most 6 items.
  ev.slice(0, 6).forEach((e) => {
    const seekable = e.start_s != null;
    const tag = seekable ? "button" : "div";
    const attrs = seekable ? ` type="button" data-seconds="${e.start_s}"` : "";
    h += `<${tag} class="evidence kind-${escapeHtml(e.kind)}"${attrs}>`;
    h += '<span class="evidence-head">';
    if (seekable) h += `<span class="evidence-time">${window.ui.icon("play")}${mmss(e.start_s)}</span>`;
    h += `<span class="evidence-kind">${escapeHtml(EVIDENCE_KIND_NAMES[e.kind] || e.kind)}</span>`;
    h += `<span class="evidence-aspect">${escapeHtml(CRITERION_NAMES[e.criterion] || e.criterion)}</span>`;
    h += "</span>";
    h += `<span class="evidence-note">${escapeHtml(e.note)}</span>`;
    if (e.snippet) h += `<span class="evidence-snippet" lang="en">…${escapeHtml(e.snippet)}…</span>`;
    if (seekable) h += '<span class="visually-hidden">Nghe đoạn này</span>';
    h += `</${tag}>`;
  });
  return h + "</div>";
}

function transcriptBlock(d) {
  const asr = d.speech_recognition;
  if (!asr || !asr.text) return "";
  let h = '<div class="transcript-toolbar"><h3 class="block-title">Bản chép lời</h3>';
  h +=
    '<span class="legend"><span class="swatch" aria-hidden="true"></span>' +
    "Máy nghe chưa rõ · bấm từ để nghe</span>";
  h += "</div>";
  // D089: the orange words, said again one by one on their own page.
  const scored = d.assessment && d.assessment.overall_score != null;
  if (isStudent && scored && (asr.words || []).some((w) => w.is_uncertain)) {
    h +=
      '<p class="drill-callout">Nói lại từng từ tô cam cho máy nghe rõ ' +
      `<a class="button small" href="/responses/${encodeURIComponent(ID)}/drill">Luyện lại các từ này</a></p>`;
  }
  h += '<div class="transcript" id="transcript-body">';
  if (asr.words && asr.words.length) {
    asr.words.forEach((w, i) => {
      // FR-10, FR-16. Nguong nam o `Word.is_uncertain` phia may chu chu
      // khong o day: luat nay tung duoc viet lai o ba noi va ba cho co the
      // lech nhau ma khong ai biet.
      const uncertain = w.is_uncertain;
      h +=
        `<span class="word${uncertain ? " ngo" : ""}" data-word-index="${i}"` +
        ` data-seconds="${w.start_s}"` +
        `${uncertain ? ' title="Máy có thể nghe nhầm từ này"' : ""}>${escapeHtml(w.text)}</span> `;
    });
  } else {
    h += escapeHtml(asr.text);
  }
  return h + "</div>";
}

function qualityBlock(d) {
  if (!d.audio_quality) return "";
  const q = d.audio_quality;
  return (
    '<h3 class="block-title">Chất lượng bản ghi</h3><table class="kv"><tbody>' +
    `<tr><th>Kết luận</th><td>${escapeHtml(q.qc_status)}</td></tr>` +
    `<tr><th>Thời lượng</th><td>${(q.duration_ms / 1000).toFixed(1)} giây</td></tr>` +
    `<tr><th>Tần số mẫu</th><td>${q.sample_rate_hz} Hz</td></tr>` +
    `<tr><th>Tỷ lệ im lặng</th><td>${q.silence_ratio}</td></tr>` +
    `<tr><th>Tỷ lệ chạm trần</th><td>${q.clipping_ratio}</td></tr>` +
    `<tr><th>Tín hiệu trên nhiễu</th><td>${
      q.snr_db == null ? "không đo được" : `${q.snr_db} dB`
    }</td></tr></tbody></table>`
  );
}

// FR-27: the seven provenance fields must appear at the foot of every report.
function provenanceBlock(d, a) {
  const rows = [
    ["Phiên bản mô hình", a.model_version],
    ["Phiên bản đặc trưng", a.feature_version],
    ["Mô hình nhận dạng", d.speech_recognition ? `${d.speech_recognition.engine} / ${d.speech_recognition.model_version}` : null],
    ["Bản đồ band", a.band_map_version],
    ["Hiệu chuẩn", a.calibration_version],
    ["Bộ ngưỡng QC", d.audio_quality ? d.audio_quality.qc_config_version : null],
    ["Phiên bản đề", d.prompt_version],
    ["Thời điểm chấm", a.scored_at],
  ];
  let h = '<h3 class="block-title">Nguồn gốc kết quả</h3><table class="kv"><tbody>';
  rows.forEach(([label, value]) => {
    h += `<tr><th>${label}</th><td><code>${escapeHtml(value ?? "chưa có")}</code></td></tr>`;
  });
  return h + "</tbody></table>";
}

// Clicking a piece of evidence or a word makes the player jump to exactly that
// moment. FR-24 allows an error of at most 0.5 second; setting currentTime
// directly leaves an error no larger than the resolution of the audio file.
//
// `n.dataset.seconds` reads the `data-seconds` attribute. This is correct and
// was fixed once already -- do not "correct" it back.
function wirePlayer() {
  const player = document.getElementById("phat");
  if (!player) return;
  reportEl.querySelectorAll("[data-seconds]").forEach((n) => {
    n.addEventListener("click", () => {
      player.currentTime = parseFloat(n.dataset.seconds);
      player.play();
    });
  });
}

// Highlight the word being spoken, live, as the audio plays.
//
// A word ends where the next one begins. The search keeps a cursor instead of
// scanning the array on every tick: `timeupdate` fires about four times a
// second and the transcript can run to several hundred words.
function wireKaraoke(d) {
  const player = document.getElementById("phat");
  const body = document.getElementById("transcript-body");
  const words = (d.speech_recognition && d.speech_recognition.words) || [];
  if (!player || !body || !words.length) return;

  const nodes = Array.from(body.querySelectorAll(".word"));
  const starts = words.map((w) => (w.start_s == null ? Infinity : w.start_s));
  let current = -1;

  function indexAt(t) {
    // Walk from the current position; a seek can move in either direction.
    let i = current < 0 ? 0 : current;
    while (i + 1 < starts.length && starts[i + 1] <= t) i += 1;
    while (i > 0 && starts[i] > t) i -= 1;
    return starts[i] > t ? -1 : i;
  }

  function paint() {
    const i = indexAt(player.currentTime);
    if (i === current) return;
    if (current >= 0 && nodes[current]) nodes[current].classList.remove("speaking");
    current = i;
    if (current >= 0 && nodes[current]) {
      nodes[current].classList.add("speaking");
      // Keep the highlighted word inside the scrolling transcript box, without
      // dragging the whole page around it.
      const node = nodes[current];
      const top = node.offsetTop - body.offsetTop;
      if (top < body.scrollTop || top > body.scrollTop + body.clientHeight - 40) {
        body.scrollTop = top - body.clientHeight / 2;
      }
    }
  }

  function clear() {
    if (current >= 0 && nodes[current]) nodes[current].classList.remove("speaking");
    current = -1;
  }

  player.addEventListener("timeupdate", paint);
  player.addEventListener("seeked", paint);
  player.addEventListener("ended", clear);
  player.addEventListener("pause", () => {
    /* the highlight stays put while paused, so the reader keeps their place */
  });
}


// Printing is the export path. The browser already turns this page into a PDF
// using the print stylesheet in style.css, so there is no second renderer to
// keep in step with the screen -- and nothing that can silently drift away from
// what the student actually read.
const printButton = document.getElementById("print-report");
if (printButton) {
  // Remember which sections we opened, in a variable rather than a data-
  // attribute on the element. Marking the DOM to remember something about the
  // DOM leaves state behind when anything goes wrong between the two halves of
  // the operation; a list here cannot outlive the print.
  let openedForPrint = [];

  printButton.addEventListener("click", () => {
    // Open every collapsed section first. A <details> left closed prints as a
    // one-line summary, so the transcript would silently vanish from the PDF.
    openedForPrint = [...document.querySelectorAll("details:not([open])")];
    openedForPrint.forEach((d) => {
      d.open = true;
    });
    window.print();
  });

  window.addEventListener("afterprint", () => {
    openedForPrint.forEach((d) => {
      d.open = false;
    });
    openedForPrint = [];
  });
}

// ---------------------------------------------------------------- next band (D069)
// Targets in numbers read off the scoring model, and the learner's own answer
// rewritten one band higher by a language model, made on request and kept.

function coachTargets(nb) {
  const num = (x) => escapeHtml(String(x).replace(".", ","));
  const tiles = nb.targets
    .map(
      (t) =>
        `<li><span class="coach-label">${escapeHtml(t.label)}</span>` +
        `<span class="coach-move"><s>${num(t.now)}</s>${window.ui.icon(t.direction === "up" ? "arrow-up" : "arrow-down")}<b>${num(t.target)}</b></span>` +
        `<span class="coach-unit">${escapeHtml(t.unit)}</span></li>`
    )
    .join("");
  return (
    `<p class="coach-gap"><b>${escapeHtml(nb.from_band)}</b> → <b>${escapeHtml(nb.to_band)}</b>` +
    (nb.gap == null ? "" : `: còn ${num(nb.gap)} điểm`) +
    ". Lần tới, nhắm vào:</p>" +
    `<ul class="coach-targets">${tiles}</ul>` +
    `<p class="muted small-note">${nb.enough ? `Đạt cả ${nb.targets.length} thì đủ lên ${escapeHtml(nb.to_band)}.` : "Hướng đi cho vài bài tới."} Giảng viên quyết định band.</p>`
  );
}

function coachUpgrade(u) {
  const changes = (u.changes || [])
    .map(
      (c) =>
        `<li><span class="was" lang="en">${escapeHtml(c.from)}</span> → <span class="now" lang="en">${escapeHtml(c.to)}</span>` +
        (c.why_vi ? `<br><span class="muted">${escapeHtml(c.why_vi)}</span>` : "") +
        "</li>"
    )
    .join("");
  const phrases = (u.phrases || [])
    .map((p) => `<li><b lang="en">${escapeHtml(p.phrase)}</b>: ${escapeHtml(p.meaning_vi)} ${window.speakButton ? window.speakButton(p.phrase) : ""}</li>`)
    .join("");
  const added = u.new_words || {};
  const newWords = vocabularyRows(VOCAB_BANDS, added.counts, added.words);
  return (
    `<h3 class="block-title" id="coach-upgrade-h">Bài của bạn ở mức ${escapeHtml(u.to_band)} <span class="muted">(gợi ý của AI, có thể sai)</span></h3>` +
    // D070: listen to it and say it after the voice, sentence by sentence.
    '<div class="shadow-host"></div>' +
    // D125: the words of B1 and above the rewrite uses that the answer did not.
    (newWords.length
      ? `<h4 id="coach-new-words" class="anchor-target">Từ mới ở band cao hơn</h4><ul class="vocab-words">${newWords.join("")}</ul>`
      : "") +
    (changes ? `<h4>Các chỗ đổi</h4><ul class="coach-changes">${changes}</ul>` : "") +
    (phrases
      ? `<h4>Cụm từ nên dùng</h4><ul class="coach-phrases">${phrases}</ul>` +
        '<p class="muted small-note">Các cụm này đã vào <a href="/practice/phrases">Sổ cụm từ</a> để ôn mỗi ngày.</p>'
      : "") +
    // D069: the three-round drill. It measures pace and pauses and gives no
    // score, and says so: "Nói lại đề này" in the result card is the scored one.
    `<div class="button-row coach-drill"><a class="button secondary" href="/responses/${encodeURIComponent(ID)}/retell">${window.ui.icon("target")}<span>Luyện nói lại 3 lượt</span></a>` +
    '<span class="small-note">Luyện tập, không chấm điểm</span></div>'
  );
}

const UPGRADE_LABEL = "AI viết lại bài này";

function paintCoach(card, c) {
  const body = card.querySelector("#coach-body");
  let h = "";
  // D126: the targets in numbers are the staff's; a learner gets the rewrite.
  if (!isStudent && c.next_band) h += coachTargets(c.next_band);
  if (c.upgrade) h += coachUpgrade(c.upgrade);
  else if (c.can_upgrade)
    h +=
      // Secondary: the page's one leading action is in the result card.
      '<div class="coach-upgrade-row"><button type="button" class="secondary" id="coach-upgrade">' +
      // D125: the band the rewrite aims at, from the server (one above the result).
      `${window.ui.icon("sparkle")}<span>${UPGRADE_LABEL}${c.upgrade_to ? ` ở mức ${escapeHtml(c.upgrade_to)}` : ""}</span></button>` +
      // D072: the price is said before the button is pressed, on the metered channel.
      // D107: the rewrite of a recording scored for a run is part of that run.
      // D126: nothing else is said next to the button.
      (c.price && c.price.covered_by_run
        ? '<span class="small-note">Đã gồm trong lượt chấm bài này</span>'
        : c.price && c.price.runs
          ? `<span class="small-note"><b>${escapeHtml(String(c.price.runs).replace(".", ","))} lượt</b>, chỉ trừ khi AI viết xong</span>`
          : "") +
      "</div>";
  body.innerHTML = h;
  // The card is already open when the answer has its words to show.
  if (h) card.hidden = false;
  if (c.upgrade && window.setUpShadowing) window.setUpShadowing(card.querySelector(".shadow-host"), c.upgrade.rewritten_text);
  const button = document.getElementById("coach-upgrade");
  if (!button) return;
  const label = button.innerHTML;
  button.addEventListener("click", async () => {
    button.disabled = true;
    button.textContent = "Đang viết lại…";
    const failed = (message) => {
      window.toast(message, "error");
      button.disabled = false;
      button.innerHTML = label;
    };
    try {
      const r = await fetch(`/api/v1/responses/${encodeURIComponent(ID)}/upgrade`, { method: "POST" });
      if (window.redirectToLoginIfExpired(r)) return;
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        failed(typeof d.detail === "string" ? d.detail : "Chưa viết lại được.");
        return;
      }
      paintCoach(card, { ...c, upgrade: d, can_upgrade: false });
    } catch (err) {
      failed("Mất kết nối, hãy thử lại.");
    }
  });
}

function loadCoach() {
  const card = document.getElementById("report-coach");
  if (!card) return;
  fetch(`/api/v1/responses/${encodeURIComponent(ID)}/coach`)
    .then((r) => (r.ok ? r.json() : null))
    .then((c) => c && paintCoach(card, c))
    .catch(() => {});
}
