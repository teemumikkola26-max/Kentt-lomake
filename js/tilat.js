/* =========================================================================
   tilat.js – tilan valinta ja kohta pohjakuvassa
   Tila valitaan viimeksi käytetyistä, hakemalla, listasta tai napauttamalla
   pohjakuvaa (lähtötietopaketin tilojen alueet). Tilan voi myös sanella.
   ========================================================================= */
(function () {
  "use strict";
  const { esc, toast, panel } = UI;

  function sisalla(p, poly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if (((yi > p.y) !== (yj > p.y)) && (p.x < (xj - xi) * (p.y - yi) / (yj - yi) + xi)) c = !c;
    }
    return c;
  }
  /* Tila pohjakuvan kohdassa: ensin alue, sitten lähin nimen paikka (enintään 6 % kuvan leveydestä) */
  function tilaKohdassa(kerrosId, p) {
    const l = S.kohde.tilat.filter((t) => t.kerrosId === kerrosId);
    const a = l.find((t) => Array.isArray(t.alue) && t.alue.length > 2 && sisalla(p, t.alue));
    if (a) return a;
    let best = null, bd = 0.06;
    l.forEach((t) => { if (!t.pos) return; const d = Math.hypot(t.pos.x - p.x, t.pos.y - p.y); if (d < bd) { bd = d; best = t; } });
    return best;
  }
  function viimeisimmat() {
    const ids = [];
    S.havainnot.slice().sort((a, b) => (b.updated || 0) - (a.updated || 0)).forEach((h) => {
      const id = h.sijainti && h.sijainti.tilaId;
      if (id && !ids.includes(id) && Model.tila(id)) ids.push(id);
    });
    return ids.slice(0, 6).map((id) => Model.tila(id));
  }
  function kerrosValinta(kerrosId) {
    const k = S.kohde.kerrokset;
    if (k.length < 2) return "";
    return '<div class="kl-kerrokset">' + k.map((e) => '<button type="button" class="chip" data-ker="' + e.id + '" aria-checked="' + (e.id === kerrosId) + '">' + esc(e.nimi) + "</button>").join("") + "</div>";
  }
  function pohjaHtml(kerros, piste, tila) {
    if (!kerros || !kerros.pohja) return "";
    const merkki = piste ? '<span class="kl-pin" style="left:' + (piste.x * 100) + "%;top:" + (piste.y * 100) + '%"></span>' : "";
    const alue = tila && Array.isArray(tila.alue) && tila.alue.length > 2
      ? '<svg class="kl-alue" viewBox="0 0 1 1" preserveAspectRatio="none"><polygon points="' + tila.alue.map((q) => q[0] + "," + q[1]).join(" ") + '"/></svg>' : "";
    return '<div class="kl-pohja" data-pohja><img src="' + Model.url(kerros.pohja) + '" alt="Pohjakuva ' + esc(kerros.nimi) + '">' + alue + merkki + "</div>";
  }

  /* valitse(nyt, cb(sijainti)) – nyt = { kerrosId, tilaId } */
  async function valitse(nyt, cb, opt) {
    opt = opt || {};
    let kerrosId = (nyt && nyt.kerrosId) || (S.kohde.kerrokset[0] || {}).id || null;
    await Model.ensureUrls(S.kohde.kerrokset.map((e) => e.pohja).filter(Boolean));
    const vii = viimeisimmat();
    panel('<h3>Valitse tila</h3>' +
      '<input type="search" class="kl-haku" data-haku placeholder="Hae tunnuksella tai nimellä" autocomplete="off">' +
      (vii.length ? '<div class="kl-label">Viimeksi</div><div class="kl-chips">' + vii.map((t) => '<button type="button" class="chip" data-t="' + t.id + '" aria-checked="' + (nyt && t.id === nyt.tilaId) + '">' + esc(Model.tilaNimi(t)) + "</button>").join("") + "</div>" : "") +
      '<div data-ker-wrap>' + kerrosValinta(kerrosId) + "</div>" +
      '<div data-pohja-wrap></div>' +
      '<div class="kl-tilalista" data-lista></div>' +
      '<div class="kl-panel-acts"><button type="button" class="btn btn-outline" data-uusi>+ Uusi tila</button><button type="button" class="btn btn-ghost" data-eitilaa>Ei tilaa</button></div>',
    (el, close) => {
      const lista = el.querySelector("[data-lista]"), haku = el.querySelector("[data-haku]");
      const piirraLista = () => {
        const q = haku.value.trim().toLowerCase();
        const l = S.kohde.tilat.filter((t) => (!q || Model.tilaNimi(t).toLowerCase().includes(q)) && (q || S.kohde.kerrokset.length < 2 || t.kerrosId === kerrosId));
        lista.innerHTML = l.length ? l.map((t) => '<button type="button" class="kl-tila' + (nyt && t.id === nyt.tilaId ? " valittu" : "") + '" data-t="' + t.id + '">' + esc(Model.tilaNimi(t)) +
          (S.havainnot.some((h) => h.sijainti.tilaId === t.id) ? '<span class="kl-tila-n">' + S.havainnot.filter((h) => h.sijainti.tilaId === t.id).length + "</span>" : "") + "</button>").join("")
          : '<div class="hint">' + (S.kohde.tilat.length ? "Ei osumia." : "Kohteessa ei ole vielä tiloja. Lisää tila tai tuo lähtötietopaketti.") + "</div>";
      };
      const piirraPohja = () => {
        const e = Model.kerros(kerrosId);
        el.querySelector("[data-pohja-wrap]").innerHTML = e && e.pohja ? '<div class="kl-label">Napauta pohjakuvaa</div>' + pohjaHtml(e) : "";
      };
      const valmis = (t) => {
        close("valittu");
        cb(t ? { kerrosId: t.kerrosId, tilaId: t.id } : { kerrosId, tilaId: null });
      };
      piirraLista(); piirraPohja();
      haku.addEventListener("input", piirraLista);
      el.addEventListener("click", async (e) => {
        const t = e.target.closest("[data-t]");
        if (t) { valmis(Model.tila(t.dataset.t)); return; }
        const k = e.target.closest("[data-ker]");
        if (k) { kerrosId = k.dataset.ker; el.querySelector("[data-ker-wrap]").innerHTML = kerrosValinta(kerrosId); piirraPohja(); piirraLista(); return; }
        const p = e.target.closest("[data-pohja]");
        if (p) {
          const r = p.getBoundingClientRect();
          const pt = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
          const tt = tilaKohdassa(kerrosId, pt);
          if (tt) valmis(tt); else toast("Kohdassa ei ole tunnettua tilaa. Valitse listasta.", 2400);
          return;
        }
        if (e.target.closest("[data-eitilaa]")) { valmis(null); return; }
        if (e.target.closest("[data-uusi]")) {
          const nimi = await kysyNimi(haku.value.trim());
          if (!nimi) return;
          const m = nimi.match(/^([A-Za-z]{0,3}\d+[A-Za-z]?)\s*(.*)$/);
          const uusi = { id: DB.uid("t_"), kerrosId: kerrosId || (await varmistaKerros()).id, tunnus: m ? m[1] : "", nimi: m ? m[2] : nimi };
          S.kohde.tilat.push(uusi); await Model.saveKohde();
          valmis(uusi);
        }
      });
      if (opt.haku) setTimeout(() => haku.focus(), 50);
    });
  }
  async function varmistaKerros() {
    if (!S.kohde.kerrokset.length) { S.kohde.kerrokset.push({ id: DB.uid("e_"), nimi: "1. kerros" }); await Model.saveKohde(); }
    return S.kohde.kerrokset[0];
  }
  function kysyNimi(alku) {
    return new Promise((res) => {
      let arvo = null;
      panel('<h3>Uusi tila</h3><input type="text" class="kl-haku" data-n placeholder="esim. 104 Makuuhuone" value="' + esc(alku || "") + '">' +
        '<div class="kl-panel-acts"><button type="button" class="btn btn-primary" data-ok>Lisää tila</button><button type="button" class="btn btn-ghost" data-close>Peruuta</button></div>',
      (el, close) => {
        const i = el.querySelector("[data-n]"); setTimeout(() => i.focus(), 50);
        const ok = () => { arvo = i.value.trim(); close("ok"); };
        el.querySelector("[data-ok]").addEventListener("click", ok);
        i.addEventListener("keydown", (e) => { if (e.key === "Enter") ok(); });
      }, { onClose: () => res(arvo) });
    });
  }

  /* Kirjauksen kohta pohjakuvassa (alkuperäisen Kenttälomakkeen "Sijainti pohjakuvalla") */
  async function merkitse(h, cb) {
    const kerrosId = h.sijainti.kerrosId || (S.kohde.kerrokset.find((e) => e.pohja) || {}).id;
    const e = Model.kerros(kerrosId);
    if (!e || !e.pohja) { toast("Kohteessa ei ole pohjakuvaa. Tuo lähtötietopaketti tai lisää pohjakuva kohteen liitteisiin.", 3500); return; }
    await Model.ensureUrls([e.pohja]);
    let piste = h.sijainti.piste;
    panel("<h3>Kohta pohjakuvassa</h3><p class=\"hint\" style=\"margin:-4px 6px 8px\">Napauta kohtaa. Tila valitaan samalla, jos kohta on tunnetussa tilassa.</p>" +
      '<div data-w>' + pohjaHtml(e, piste, Model.tila(h.sijainti.tilaId)) + "</div>" +
      '<div class="kl-panel-acts"><button type="button" class="btn btn-primary" data-ok>Valmis</button>' + (piste ? '<button type="button" class="btn btn-ghost" data-pois>Poista merkintä</button>' : "") + "</div>",
    (el, close) => {
      el.addEventListener("click", (ev) => {
        const p = ev.target.closest("[data-pohja]");
        if (p) {
          const r = p.getBoundingClientRect();
          piste = { x: (ev.clientX - r.left) / r.width, y: (ev.clientY - r.top) / r.height };
          const t = tilaKohdassa(kerrosId, piste);
          el.querySelector("[data-w]").innerHTML = pohjaHtml(e, piste, t);
          return;
        }
        if (ev.target.closest("[data-pois]")) { piste = null; close(); cb({ piste: null }); return; }
        if (ev.target.closest("[data-ok]")) {
          close();
          if (!piste) return;
          const t = tilaKohdassa(kerrosId, piste);
          cb({ piste, kerrosId, tilaId: t ? t.id : null });
        }
      });
    });
  }
  window.Tilat = { valitse, merkitse, tilaKohdassa, varmistaKerros };
})();
