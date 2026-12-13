// The usability test inside SpeakUp (SCRUM-209, TC2.7).
//
// Two parts: the start page (/usability), and the task panel every page shows
// while this browser takes part. The panel says one goal at a time and never
// where to click; the server sees a task done in the product's own data, so
// the panel only asks it, on each page and every few seconds, what to show.
(function () {
  "use strict";

  const API = "/api/v1/usability";
  const POLL_MS = 5000;
  const BANDS = ["A1", "A2", "B1", "B2", "C1", "C2"];
  const SUS = [
    "Tôi nghĩ tôi sẽ muốn dùng hệ thống này thường xuyên.",
    "Tôi thấy hệ thống phức tạp không cần thiết.",
    "Tôi thấy hệ thống dễ dùng.",
    "Tôi nghĩ tôi cần người kỹ thuật giúp mới dùng được hệ thống này.",
    "Tôi thấy các chức năng của hệ thống được gắn kết tốt với nhau.",
    "Tôi thấy hệ thống có quá nhiều chỗ không nhất quán.",
    "Tôi nghĩ đa số mọi người sẽ học dùng hệ thống này rất nhanh.",
    "Tôi thấy hệ thống rất rườm rà, khó dùng.",
    "Tôi thấy tự tin khi dùng hệ thống.",
    "Tôi phải học nhiều thứ trước khi dùng được hệ thống này.",
  ];
  const esc = (t) => (window.escapeHtml ? window.escapeHtml(String(t ?? "")) : String(t ?? ""));

  async function call(path, body) {
    let r;
    try {
      r = await fetch(API + path, {
        method: body === undefined ? "GET" : "POST",
        headers: body === undefined ? {} : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials: "same-origin",
      });
    } catch {
      // Offline for a moment: the panel keeps what it shows and asks again later.
      return { ok: false, status: 0, data: { detail: "Mất kết nối, thử lại sau." } };
    }
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data };
  }

  // ------------------------------------------------------------ start page

  function startPage(root) {
    const agree = document.getElementById("ut-agree");
    const go = document.getElementById("ut-go");
    const msg = document.getElementById("ut-msg");
    agree.addEventListener("change", () => (go.disabled = !agree.checked));
    document.getElementById("ut-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      go.disabled = true;
      msg.textContent = "Đang bắt đầu…";
      const { ok, data } = await call("/start", {
        round: Number(root.dataset.round),
        agree: agree.checked,
      });
      if (!ok) {
        msg.textContent = typeof data.detail === "string" ? data.detail : "Chưa bắt đầu được, thử lại.";
        go.disabled = false;
        return;
      }
      if (data.state === "wrong_role") {
        msg.textContent = "Chỉ dành cho tài khoản sinh viên. Đăng xuất rồi mở lại link.";
        return;
      }
      location.href = document.body.classList.contains("has-sidebar") ? "/practice" : "/";
    });
  }

  // ------------------------------------------------------------ panel

  function panel() {
    const box = document.createElement("aside");
    box.className = "ut-panel";
    box.setAttribute("aria-label", "Việc thực nghiệm");
    box.setAttribute("aria-live", "polite");
    document.body.appendChild(box);
    let state = null;
    let lastKey = null;
    let askNote = null; // the task just closed, waiting for an optional note
    let askSkipped = false; // ... and whether it was given up rather than done
    let collapsed = sessionStorage.getItem("ut-collapsed") === "1";
    let feedback = "";
    let busy = false;

    function progress() {
      if (state.state === "task" && state.task && state.code) return `Việc ${state.done + 1}/${state.total}`;
      if (state.state === "task" && state.task) return "Việc 1";
      return "Thực nghiệm";
    }

    // Keep the end of the page reachable: the page gets room below for the panel.
    function makeRoom() {
      document.body.style.paddingBottom = `${box.offsetHeight + 24}px`;
    }

    function render() {
      if (!state) return;
      box.classList.toggle("is-folded", collapsed);
      if (collapsed) {
        box.innerHTML = `<button type="button" class="ut-pill" data-act="fold" aria-expanded="false"
          aria-label="Mở khung việc">${esc(progress())} ▴</button>`;
        makeRoom();
        return;
      }
      let body = "";
      let actions = "";
      if (askNote) {
        body = `<p class="${askSkipped ? "ut-goal" : "ut-done"}">${askSkipped ? "Đã bỏ qua." : "✓ Xong."}</p>
          <label class="ut-label" for="ut-note">${askSkipped ? "Vì sao? (không bắt buộc)" : "Có chỗ nào khó? (không bắt buộc)"}</label>
          <textarea id="ut-note" rows="2" maxlength="500"></textarea>`;
        actions = `<button type="button" data-act="note">Gửi</button>
          <button type="button" class="secondary" data-act="nonote">Làm tiếp</button>`;
      } else if (state.state === "sign_in") {
        body = `<p class="ut-goal">Đăng nhập lại tài khoản bạn đã tạo để làm tiếp.</p>`;
      } else if (state.state === "wrong_role") {
        body = `<p class="ut-goal">Chỉ dành cho tài khoản sinh viên.</p>`;
      } else if (state.state === "sus") {
        body = `<p class="ut-goal">Xong các việc. Còn một phiếu 10 câu.</p>`;
        actions = `<button type="button" data-act="sus">Mở phiếu</button>`;
      } else if (state.state === "thanks") {
        body = `<p class="ut-goal">Cảm ơn bạn đã tham gia!</p>`;
        actions = `<button type="button" class="secondary" data-act="leave">Đóng</button>`;
      } else if (state.task) {
        const t = state.task;
        if (t.asks) {
          body = `<div class="ut-ask"><select id="ut-answer" aria-label="Band của bạn"><option value="">Chọn band…</option>
            ${BANDS.map((b) => `<option value="${b}">${b}</option>`).join("")}
            <option value="none">Chưa thấy kết quả</option></select>
            <button type="button" data-act="answer">Trả lời</button></div>`;
        }
        body = `<p class="ut-goal">${esc(t.goal)}</p>${body}
          ${feedback ? `<p class="ut-feedback">${esc(feedback)}</p>` : ""}
          ${t.hint ? `<p class="ut-hint">${esc(t.hint)}</p>` : ""}`;
        actions = `${t.hint ? "" : `<button type="button" class="secondary" data-act="hint">Gợi ý</button>`}
          ${state.code ? `<button type="button" class="link-button" data-act="skip">Bỏ qua</button>` : ""}`;
      }
      const stop = state.state === "thanks" ? "" :
        `<button type="button" class="link-button ut-stop" data-act="leave">Dừng</button>`;
      box.innerHTML = `<div class="ut-head"><span class="ut-tag">${esc(progress())}</span>
          <button type="button" class="ut-icon" data-act="fold" aria-expanded="true" aria-label="Thu nhỏ khung việc">▾</button></div>
        <div class="ut-body">${body}<div class="ut-actions">${actions}${stop}</div></div>`;
      makeRoom();
    }

    async function refresh() {
      if (busy) return;
      const { ok, status, data } = await call("/me?path=" + encodeURIComponent(location.pathname));
      if (!ok) {
        if (status === 404) box.remove();
        return;
      }
      take(data);
    }

    function take(data) {
      const key = data.task ? data.task.key : data.state;
      if (lastKey && key !== lastKey && data.last && !data.last.noted && data.last.key === lastKey) {
        askNote = data.last.key;
        askSkipped = data.last.outcome === "skipped";
      }
      if (key !== lastKey) {
        feedback = "";
        // A new goal is shown even if the panel was folded out of the way.
        if (lastKey && collapsed) {
          collapsed = false;
          sessionStorage.setItem("ut-collapsed", "0");
        }
      }
      lastKey = key;
      state = data;
      render();
    }

    async function act(name) {
      if (busy) return;
      busy = true;
      try {
        if (name === "fold") {
          collapsed = !collapsed;
          sessionStorage.setItem("ut-collapsed", collapsed ? "1" : "0");
          render();
        } else if (name === "hint") {
          const { ok } = await call("/me/hint", {});
          if (ok) await refreshNow();
        } else if (name === "skip") {
          if (!confirm("Bỏ qua việc này?")) return;
          const { ok, data } = await call("/me/skip", {});
          if (ok) take(data);
        } else if (name === "answer") {
          const value = box.querySelector("#ut-answer").value;
          if (!value) return;
          const { ok, data } = await call("/me/answer", { answer: value });
          if (ok) {
            feedback = data.correct ? "" : "Chưa đúng. Bạn xem lại rồi trả lời lần nữa.";
            take(data);
          }
        } else if (name === "note" || name === "nonote") {
          const text = name === "note" ? box.querySelector("#ut-note").value.trim() : "";
          if (text) await call("/me/note", { key: askNote, note: text });
          askNote = null;
          render();
        } else if (name === "sus") {
          openSus();
        } else if (name === "leave") {
          if (state.state !== "thanks" && !confirm("Dừng tham gia thực nghiệm?")) return;
          await call("/me/leave", {});
          box.remove();
          document.body.style.paddingBottom = "";
          clearInterval(timer);
        }
      } finally {
        busy = false;
      }
    }

    async function refreshNow() {
      busy = false;
      await refresh();
    }

    function openSus() {
      const dlg = document.createElement("dialog");
      dlg.className = "ut-sus";
      dlg.setAttribute("aria-labelledby", "ut-sus-title");
      dlg.innerHTML = `<form method="dialog" id="ut-sus-form">
        <h2 id="ut-sus-title">Phiếu đánh giá SpeakUp</h2>
        <p class="ut-sus-scale">1 = rất không đồng ý · 5 = rất đồng ý</p>
        <ol>${SUS.map((q, i) => `<li><fieldset><legend>${esc(q)}</legend><div class="ut-scale">
          ${[1, 2, 3, 4, 5].map((v) => `<label><input type="radio" name="q${i}" value="${v}" required><span>${v}</span></label>`).join("")}
          </div></fieldset></li>`).join("")}</ol>
        <label class="ut-label" for="ut-hardest">Điều gì khiến bạn khó chịu nhất?</label>
        <textarea id="ut-hardest" rows="2" maxlength="500"></textarea>
        <label class="ut-label" for="ut-fix">Bạn muốn sửa gì đầu tiên?</label>
        <textarea id="ut-fix" rows="2" maxlength="500"></textarea>
        <p class="ut-feedback" id="ut-sus-msg" role="status"></p>
        <div class="ut-actions"><button type="submit">Gửi phiếu</button>
        <button type="button" class="secondary" data-close>Để sau</button></div></form>`;
      document.body.appendChild(dlg);
      dlg.querySelector("[data-close]").addEventListener("click", () => dlg.close());
      dlg.addEventListener("close", () => dlg.remove());
      dlg.querySelector("form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const form = e.target;
        const answers = SUS.map((_, i) => Number((form.querySelector(`input[name="q${i}"]:checked`) || {}).value));
        const msg = dlg.querySelector("#ut-sus-msg");
        if (answers.some((a) => !a)) {
          msg.textContent = "Còn câu chưa chọn mức.";
          return;
        }
        const { ok, data } = await call("/me/sus", {
          answers,
          hardest: dlg.querySelector("#ut-hardest").value,
          fix_first: dlg.querySelector("#ut-fix").value,
        });
        if (!ok) {
          msg.textContent = typeof data.detail === "string" ? data.detail : "Chưa gửi được, thử lại.";
          return;
        }
        dlg.close();
        take(data);
      });
      dlg.showModal();
    }

    box.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-act]");
      if (btn) act(btn.dataset.act);
    });
    refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && !askNote) refresh();
    }, POLL_MS);
  }

  const root = document.querySelector(".ut-start");
  if (root) startPage(root);
  else panel();
})();
