/* =========================================================================
   kl-silta.js – Kirjurin moduulit Kenttälomakkeessa (K6, 15.12.2026)

   Kenttälomake käyttää Kirjurista nämä sellaisenaan: camera.js (kamera, zoom,
   valo), dictation.js (sanelu), vocab.js + fieldfill.js (kenttien täyttö
   sanelusta tai kirjoitetusta tekstistä), meter.js (mittarin näyttö kuvasta)
   ja lukulaite-ocr.js (tunnistusydin). Ne odottavat Kirjurin yleisiä olioita
   (UI, Asetukset, App, M, DB, Auto). Tämä tiedosto tarjoaa niistä tarvittavan
   osan Kenttälomakkeen tiedoilla:
     - Kenttälomakkeen menetelmä muunnetaan Kirjurin muotoon (kentän nimi,
       yksikkö sulkeista, tyyppi, valinnat, taulukon sarakkeet)
     - tilat ovat kohteen tiedoissa (project.kl.tilat)
   Ladataan ennen Kirjurin moduuleja.
   ========================================================================= */
(function () {
  "use strict";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  window.KS_CONFIG = window.KS_CONFIG || { pilvi: "", puheentunnistus: "palvelin" };

  /* ---------- Asetukset (Kirjurin oletukset) ---------- */
  const OLETUS = { "kamera.koko": "2048", "kamera.laatu": "0.85", "sanelu.kieli": "fi-FI", "sanelu.tapa": "pida", "sanelu.varina": true, "sanelu.puhe": "oletus",
    "af.kentat": true, "af.tila": true, "af.menetelma": false, "af.tunnus": false, "kamera.pito": 380 };
  window.Asetukset = window.Asetukset || {
    get: (k) => { try { const v = localStorage.getItem("kl.as." + k); if (v != null) return JSON.parse(v); } catch (e) { /* ohita */ } return OLETUS[k]; },
    set: (k, v) => { try { localStorage.setItem("kl.as." + k, JSON.stringify(v)); } catch (e) { /* ohita */ } },
    lista: () => []
  };

  /* ---------- UI (pieni osa Kirjurin UI:sta) ---------- */
  function ilmoita(msg, ms, act) {
    if (typeof window.toast === "function" && !act) { window.toast(msg); return; }
    let t = document.getElementById("klToast");
    if (!t) { t = document.createElement("div"); t.id = "klToast"; t.className = "kl-toast"; document.body.appendChild(t); }
    t.innerHTML = esc(msg) + (act ? ' <button type="button">' + esc(act.label) + "</button>" : "");
    t.classList.add("on");
    if (act) t.querySelector("button").onclick = () => { t.classList.remove("on"); act.fn(); };
    clearTimeout(t._aj); t._aj = setTimeout(() => t.classList.remove("on"), ms || 2600);
  }
  window.UI = window.UI || {
    esc, toast: ilmoita, hideToast: () => { const t = document.getElementById("klToast"); if (t) t.classList.remove("on"); },
    icon: () => "", buzz: (ms) => { try { navigator.vibrate && navigator.vibrate(ms || 12); } catch (e) { /* ohita */ } },
    sheet: (html) => { const d = document.createElement("div"); d.innerHTML = html; return { el: d, close() {} }; },
    confirmSheet: async (o) => (window.AppUI ? window.AppUI.confirm({ title: o.title, text: o.text, ok: o.ok, cancel: o.cancel, danger: o.danger }) : confirm(o.title)),
    promptSheet: async () => null, showSelected: () => {}, keepAwake: () => {},
    pickFile: (accept, multiple, capture) => new Promise((res) => {
      const i = document.createElement("input"); i.type = "file"; i.accept = accept || ""; if (multiple) i.multiple = true; if (capture) i.setAttribute("capture", capture);
      i.onchange = () => res(Array.from(i.files || [])); i.click();
    }),
    tessPaths: () => { const base = new URL("lib/", location.href).href; return { workerPath: base + "tesseract/worker.min.js", corePath: base + "tesseract/", langPath: base + "tessdata", gzip: true, workerBlobURL: false }; },
    loadScript: (src) => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); })
  };

  /* ---------- Menetelmät Kirjurin muodossa ---------- */
  const YKSIKKO = /\s*\(([^)]{1,14})\)\s*$/;
  /* Kenttälomakkeen omien menetelmien tunnistussanat sanelulle ja tekstille (menetelmä.kenttä).
     Kentälle menetelmäeditorissa annetut sanat (f.sanat) menevät näiden edelle. */
  const KL_SANAT = {
    "rh.syvyys": ["mittaussyvyys", "syvyys", "syvyydellä", "syvyydeltä", "syvyydessä", "syvyyteen", "syvyyden"],
    "rh.rh": ["rh", "suhteellinen kosteus", "suhteellisen kosteuden", "kosteus", "kosteutta"],
    "rh.lampo": ["lämpötila", "lämpötilan", "lämpö", "lämmintä"],
    "pintakosteus.arvo": ["pintakosteus", "mittausarvo", "lukema", "arvo", "näyttää", "näytti"],
    "lampokuvaus.ulko": ["ulkolämpötila", "ulkolämpö", "ulkona", "ulkoilma"],
    "lampokuvaus.sisa": ["sisälämpötila", "sisälämpö", "sisällä", "sisäilman lämpötila"],
    "lampokuvaus.sisarh": ["sisäilman rh", "sisäilman kosteus", "rh", "suhteellinen kosteus"],
    "iv.paine": ["painesuhde", "paine-ero", "paine ero", "paineero", "alipaine", "ylipaine", "paine"],
    "iv.ilmavirta": ["ilmavirta", "ilmamäärä", "virtaama", "tuloilma", "poistoilma"],
    "nayte.nro": ["näyte", "näytteen numero", "näytenumero", "näytteen tunnus", "numero"]
  };
  const KL_KOODI = { "nayte.nro": true };
  function kentta(f, mid) {
    const l = String(f.label || f.id || ""), m = l.match(YKSIKKO);
    const u = f.unit || (m && /^(%|°C|°|mm|cm|m|Pa|h|min|vrk|ppm|l\/s|m³\/h|g\/m³|dB|kg|N|MPa|s|mg\/m³|Bq\/m³|paino-%|digit|kpl)$/i.test(m[1]) ? m[1] : "");
    const out = { k: f.id, l: u && m ? l.replace(YKSIKKO, "") : l, u, req: !!f.req, ph: f.placeholder || "" };
    let sanat = Array.isArray(f.sanat) && f.sanat.length ? f.sanat.slice() : (KL_SANAT[mid + "." + f.id] || []).slice();
    // Opitut ja taitojen tunnistussanat (Omat opit)
    if (window.KLTaidot) {
      const opitut = KLTaidot.sanatKentalle(mid, f.id);
      if (opitut.length && !sanat.length) {
        // FieldFill käyttää annettuja sanoja nimen sijaan, joten nimen alku pidetään mukana
        const st = l.toLowerCase().split(/[\s,/()]+/).filter((w) => w.length >= 3)[0] || "";
        if (st) sanat.push(st.slice(0, Math.max(4, st.length - 2)));
      }
      opitut.forEach((w) => { if (!sanat.includes(w)) sanat.push(w); });
    }
    if (sanat.length) out.sanat = sanat;
    if (KL_KOODI[mid + "." + f.id]) out.koodi = true;
    if (f.type === "number" && u && u !== "h") out.mittaus = true;
    if (f.type === "number") out.t = "num";
    else if (f.type === "select") { out.t = "select"; out.o = (f.options || []).slice(); if (f.allowCustom) out.ow = true; }
    else if (f.type === "table") {
      out.t = "table";
      out.sarakkeet = (f.columns || []).map((c) => {
        const cl = String(c.label || c.id || ""), cm = cl.match(YKSIKKO);
        const cu = c.unit || (cm ? cm[1] : "");
        const col = { k: c.id, l: cu && cm ? cl.replace(YKSIKKO, "") : cl, u: cu, t: c.type === "number" ? "num" : c.type === "date" ? "date" : "text" };
        if (/syvyy/i.test(cl)) col.ryhma = true;
        if (col.t === "num" && !col.ryhma) col.mittaus = true;
        return col;
      });
      if (f.ocr && f.ocr.enabled && f.ocr.map) out.ocr = Object.assign({}, f.ocr.map);
    }
    else if (f.type === "date") out.t = "date";
    else if (f.type === "textarea") out.t = "textarea";
    else out.t = "text";
    return out;
  }
  function klMenetelma(id) { return (typeof METHODS !== "undefined" ? METHODS : []).find((x) => x.id === id) || null; }
  function menetelma(id) {
    const m = klMenetelma(id);
    if (!m) return { id: id || "muu", nimi: id || "", lyhyt: "", kentat: [] };
    return { id: m.id, nimi: m.name, lyhyt: m.short || "", kentat: (m.fields || []).map((f) => kentta(f, m.id)), sanasto: m.sanasto || [] };
  }
  const muunnetut = new Map();
  const mm = (id) => { const m = klMenetelma(id); let tv = 0; try { tv = (localStorage.getItem("kl2.taidot") || "").length; } catch (e) { tv = 0; }
    // taitojen muutos (opitut sanat) uusii muunnoksen
    const avain = id + "|" + JSON.stringify(m && m.fields || []).length + "|" + tv;
    if (!muunnetut.has(avain)) muunnetut.set(avain, menetelma(id));
    return muunnetut.get(avain);
  };
  window.M = window.M || {
    menetelma: (id) => mm(id),
    get MENETELMAT() { return (typeof METHODS !== "undefined" ? METHODS : []).map((m) => mm(m.id)); },
    kentat: (h) => mm(h.menetelma).kentat,
    kentta: (h, k) => mm(h.menetelma).kentat.find((f) => f.k === k) || null,
    rivit: (h, f) => Array.isArray(h.kentat[f.k]) ? h.kentat[f.k] : [],
    ryhmaSarake: (f) => (f.sarakkeet || []).find((c) => c.ryhma) || null,
    nakyy: () => true, laske: () => [], taytaMuisti: () => {}, muistiAvain: (h, f) => h.menetelma + "." + f.k,
    onMittauksia: () => false, RAKENNEOSAT: ["Ulkoseinä", "Väliseinä", "Alapohja / lattia", "Yläpohja / katto", "Välipohja", "Ikkuna / ovi", "Märkätila", "Liittymä", "IV / tekniikka", "Muu"]
  };

  /* ---------- Kohteen tilat ja muisti ---------- */
  const kl = () => (typeof project !== "undefined" && project) ? (project.kl = project.kl || {}) : {};
  const Model = {
    tila: (id) => (kl().tilat || []).find((t) => t.id === id) || null,
    tilaNimi: (t) => { if (!t) return ""; const n = String(t.nimi || "").trim(), tu = String(t.tunnus || "").trim(); return [tu, n && n.toLowerCase() !== tu.toLowerCase() ? n : ""].filter(Boolean).join(" ") || n; },
    muistiGet: (k) => { try { return localStorage.getItem("kl.muisti." + k); } catch (e) { return null; } },
    muistiSet: (k, v) => { try { if (v) localStorage.setItem("kl.muisti." + k, v); } catch (e) { /* ohita */ } },
    havainto: () => null, saveHavainto: async () => {}, kohtaOdottaa: () => false, kohtaTehty: () => 0
  };
  window.App = window.App || { S: { get kohde() { return { id: (typeof SUBMISSION_ID !== "undefined" ? SUBMISSION_ID : ""), tilat: kl().tilat || [], kerrokset: [], suunnitelma: [] }; }, havainnot: [] }, Model };
  window.Model = window.Model || Model;
  window.DB = window.DB || { uid: (p) => (p || "") + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), get: async () => null, put: async () => {}, putFile: async () => null, del: async () => {} };
  window.Auto = window.Auto || { paalla: (k) => Asetukset.get("af." + k) !== false };
  window.APP_VERSION = window.APP_VERSION || "KL 2.0";
})();
