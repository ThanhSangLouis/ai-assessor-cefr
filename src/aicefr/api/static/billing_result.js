// Kết quả thanh toán (SCRUM-174): places the approved art for this state, in the
// viewport and theme on screen. billing_layout.js holds the bounds measured on the
// design; the server decides the state and every word on the page.
(() => {
  const page = document.querySelector(".pr-page");
  if (!page) return;
  const state = page.dataset.state;
  const paid = state === "paid";
  const el = (id) => document.getElementById(id);
  const viewport = matchMedia("(max-width: 900px)");
  const ART = "/static/billing/payment-result/";
  const SIMPLE = new Set(["left", "invalid", "amount"]);

  const bounds = (node, coords) => {
    if (!node || !coords) return;
    ["x", "y", "w", "h"].forEach((key, index) => node.style.setProperty("--" + key, coords[index]));
  };

  function apply() {
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    const mobile = viewport.matches;
    const key = (mobile ? "mobile" : "desktop") + "-" + (dark ? "dark" : "light");
    const layout = resultLayouts[key][state];
    const art = illustrationLayouts[key][state];
    for (const [part, coords] of Object.entries(art)) {
      const img = el(part + "-art");
      img.src = ART + "crops/" + key + "-" + state + "-" + part + ".webp";
      bounds(img, coords);
    }
    bounds(el("badge-sparks"), art.badge);
    bounds(el("result-title"), layout.title);
    bounds(el("result-card"), layout.card);
    bounds(el("gain"), layout.gain);
    bounds(el("support"), layout.support);
    if (paid) {
      el("coins").src = ART + key + "-coins.webp";
      el("support-art").src = ART + key + "-support.webp";
    }
    // A short line of words is set in one flow; the failed state on a dark phone too.
    const plain = SIMPLE.has(state) || (state === "failed" && dark && mobile);
    el("result-title").classList.toggle("pr-title-simple", plain);
    const cta = document.querySelector(".pr-actions .pr-primary, .pr-actions .pr-plain");
    if (cta && !paid) {
      cta.classList.toggle("pr-plain", plain);
      cta.classList.toggle("pr-primary", !plain);
    }
  }

  apply();
  viewport.addEventListener("change", apply);
  new MutationObserver(apply).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
})();
