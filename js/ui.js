/* =========================================================================
   ui.js – yhteiset apufunktiot (ilmoitus, ikkunat, muotoilu)
   Ikkunat: ui-kit.js (AppUI) alkuperäisestä Kenttälomakkeesta.
   ========================================================================= */
(function () {
  "use strict";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let toastTimer = null, toastAct = null;
  function toast(msg, ms, act) {
    const t = document.getElementById("toast");
    if (!t) return;
    t.innerHTML = esc(msg) + (act ? ' <button type="button" class="toast-act">' + esc(act.label) + "</button>" : "");
    toastAct = act || null;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), ms || 2200);
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest && e.target.closest(".toast-act") && toastAct) { const f = toastAct.fn; toastAct = null; document.getElementById("toast").classList.remove("show"); f(); }
  });
  function hideToast() { const t = document.getElementById("toast"); if (t) t.classList.remove("show"); }

  /* Paneeli alhaalta omalla sisällöllä. build(el, close) */
  function panel(html, build, opt) {
    opt = opt || {};
    if (window.AppUI && AppUI.inject) AppUI.inject();
    const scrim = document.createElement("div");
    scrim.className = "aui-scrim kl-panel-scrim";
    scrim.innerHTML = '<div class="aui-sheet kl-panel" role="dialog" aria-modal="true"><div class="aui-grab"></div>' + html + "</div>";
    document.body.appendChild(scrim);
    let closed = false;
    const close = (why) => {
      if (closed) return; closed = true;
      scrim.remove();
      document.removeEventListener("keydown", onKey, true);
      if (opt.onClose) opt.onClose(why);
    };
    const onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); close("esc"); } };
    document.addEventListener("keydown", onKey, true);
    scrim.addEventListener("click", (e) => { if (e.target === scrim) close("scrim"); });
    scrim.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => close("close")));
    if (build) build(scrim.querySelector(".kl-panel"), close);
    return close;
  }
  const confirmSheet = (o) => window.AppUI.confirm(o);
  function pvm(iso) {
    if (!iso) return "";
    const d = typeof iso === "number" ? new Date(iso) : new Date(String(iso).length === 10 ? iso + "T12:00:00" : iso);
    return isNaN(d) ? String(iso) : d.getDate() + "." + (d.getMonth() + 1) + "." + d.getFullYear();
  }
  const klo = (t) => { const d = new Date(t); return d.getHours() + "." + String(d.getMinutes()).padStart(2, "0"); };
  function nro(h) { return h && h.nro ? "H" + String(h.nro).padStart(2, "0") : "Uusi"; }
  function debounce(fn, ms) {
    let t = null;
    const d = (...a) => { clearTimeout(t); t = setTimeout(() => { t = null; fn(...a); }, ms); };
    d.flush = () => { if (t) { clearTimeout(t); t = null; fn(); } };
    return d;
  }
  function pickFile(accept, multiple) {
    return new Promise((res) => {
      const i = document.createElement("input");
      i.type = "file"; i.accept = accept || ""; i.multiple = !!multiple;
      i.onchange = () => res(Array.from(i.files || []));
      i.click();
    });
  }
  window.UI = { esc, toast, hideToast, panel, sheet: panel, confirmSheet, pvm, klo, nro, debounce, pickFile };
})();
