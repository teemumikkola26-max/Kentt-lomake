/* =========================================================================
   kl-valinta.js – Valitse menetelmä (K6, Teemu 15.12.2026)

   Tulee aina, kun aloitetaan uusi kirjaus (alapalkin Uusi kirjaus, pohjakuvan
   napautus, Tallenna + uusi). Järjestys:
     1. Yleiskuva
     2. tutkimussuunnitelman menetelmät listana (tarkistuslistan kohdat)
     3. hakukenttä, jonka alle päivittyy hakua vastaava lista
   Valinnan jälkeen avautuu kamera (kl-kamera.js). Esivalinnat (tila, kerros,
   kohta pohjakuvassa) kulkevat osoitteessa: #/k/<id>/uusi?tila=…&kerros=…&px=…&py=…
   ========================================================================= */
(function () {
  "use strict";
  const { esc } = UI;
  const { S, Model } = App;
  const app = () => document.getElementById("app");
  const norm = (s) => String(s || "").toLowerCase().normalize("NFC").replace(/[-_/().,]/g, " ").replace(/\s+/g, " ").trim();

  function valittavat() { return M.MENETELMAT.filter((m) => !m.piilotettu); }

  /* Haku: nimi, lyhenne ja sanelun avainsanat. Paras osuma ensin. */
  function hae(q) {
    q = norm(q);
    if (!q) return [];
    const sanat = q.split(" ");
    return valittavat().map((m) => {
      const n = norm(m.nimi), l = norm(m.lyhyt), sa = (m.sanasto || []).map(norm);
      let p = 0;
      if (n.startsWith(q)) p = 100; else if (n.split(" ").some((w) => w.startsWith(q))) p = 80; else if (n.includes(q)) p = 60;
      else if (l && (l === q || l.startsWith(q))) p = 70;
      else if (sanat.every((w) => n.includes(w) || sa.some((x) => x.startsWith(w) || w.startsWith(x)))) p = 40;
      else if (sa.some((x) => x.includes(q))) p = 25;
      return { m, p };
    }).filter((x) => x.p > 0).sort((a, b) => b.p - a.p || a.m.nimi.localeCompare(b.m.nimi, "fi")).map((x) => x.m);
  }

  async function view(q) {
    const k = S.kohde;
    const pre = KL.presetKyselysta(q || {});
    const t = pre.tilaId ? Model.tila(pre.tilaId) : null;
    const sub = t ? Model.tilaNimi(t) : pre.piste ? "kohta pohjakuvassa" : "";
    const kohdat = k.suunnitelma.filter((p) => !p.pois && !Model.kohtaOdottaa(p));
    const avoimet = kohdat.filter((p) => !Model.kohtaValmis(p)), valmiit = kohdat.filter((p) => Model.kohtaValmis(p));
    const odottavat = k.suunnitelma.filter((p) => !p.pois && Model.kohtaOdottaa(p));
    const viimeiset = [];
    S.havainnot.slice().sort((a, b) => (b.updated || 0) - (a.updated || 0)).forEach((h) => { if (h.menetelma && !viimeiset.includes(h.menetelma) && viimeiset.length < 4) viimeiset.push(h.menetelma); });
    const kohtaRivi = (p, tehty) => {
      const m = M.menetelma(p.menetelma);
      const naytteet = p.naytteet && Model.kohtaTehty(p) >= (p.maara || 1) && Model.kohtaNaytteet(p) < p.naytteet;
      return '<button type="button" class="kl-mrivi' + (tehty ? " tehty" : "") + '" data-p="' + p.id + '"><span class="kl-mrivi-t"><b>' + esc(naytteet ? "Näytteenotto avauksista" : m.nimi) + "</b>" +
        (p.kuvaus ? "<small>" + esc(p.kuvaus) + "</small>" : "") + '</span><span class="sp-cnt">' + (naytteet ? Model.kohtaNaytteet(p) + "/" + p.naytteet : Model.kohtaTehty(p) + "/" + (p.maara || 1)) + "</span></button>";
    };
    const mRivi = (m) => '<button type="button" class="kl-mrivi" data-m="' + m.id + '"><span class="kl-mrivi-t"><b>' + esc(m.nimi) + "</b></span></button>";
    app().innerHTML = App.topbar({ title: "Valitse menetelmä", sub, back: "#/k/" + k.id }) +
      '<main class="kl kl-sivu kl-valinta">' +
      '<button type="button" class="kl-yk-nappi" data-yk><span class="i">📷</span><span><b>Yleiskuva</b><small>Julkisivut ja tilojen yleisnäkymät, ei kirjaukseen</small></span></button>' +
      (k.oletusMenetelma && !k.suunnitelma.some((p) => p.menetelma === k.oletusMenetelma) && M.MENETELMAT.some((m) => m.id === k.oletusMenetelma)
        ? '<div class="section-label">Raportin menetelmä</div>' + mRivi(M.menetelma(k.oletusMenetelma)) : "") +
      (kohdat.length || odottavat.length ? '<div class="section-label">Tutkimussuunnitelmasta</div>' +
          avoimet.map((p) => kohtaRivi(p, false)).join("") + valmiit.map((p) => kohtaRivi(p, true)).join("") +
          (odottavat.length ? '<details class="kl-odottavat"><summary>Vaihe 2, tarvittaessa (' + odottavat.length + ")</summary>" + odottavat.map((p) => kohtaRivi(p, false)).join("") + "</details>" : "")
        : viimeiset.length ? '<div class="section-label">Viimeksi käytetyt</div>' + viimeiset.map((id) => mRivi(M.menetelma(id))).join("") : "") +
      '<div class="section-label">Hae menetelmä</div>' +
      '<input type="search" class="kl-haku" data-haku placeholder="Kirjoita, esim. RH, näyte, paine-ero" autocomplete="off" enterkeyhint="search" aria-label="Hae menetelmää">' +
      '<div class="kl-tulokset" data-tulokset></div>' +
      "</main>";
    const r = app(), box = r.querySelector("[data-tulokset]"), inp = r.querySelector("[data-haku]");
    const piirraTulokset = () => {
      const v = inp.value;
      if (!v.trim()) { box.innerHTML = '<button type="button" class="btn btn-ghost btn-block" data-kaikki>Näytä kaikki menetelmät (' + valittavat().length + ")</button>"; return; }
      const l = hae(v);
      box.innerHTML = l.length ? l.map(mRivi).join("") : '<p class="hint">Ei osumia. Valitse ”Muu menetelmä”, jos menetelmää ei ole listalla.</p>' + mRivi(M.menetelma("muu"));
    };
    piirraTulokset();
    inp.addEventListener("input", piirraTulokset);
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { const f = box.querySelector("[data-m]"); if (f) { e.preventDefault(); f.click(); } } });
    const jatka = (mid, kohtaId) => {
      const oma = KL.omaNakyma(mid);
      if (oma) { location.hash = oma; return; }
      location.hash = "#/k/" + k.id + "/kuvaus?" + [KL.kysely({ m: mid }), KL.presetKyselyksi(Object.assign({}, pre, kohtaId ? { suunnitelmaId: kohtaId } : {}))].filter(Boolean).join("&");
    };
    r.onclick = (e) => {
      if (e.target.closest("[data-yk]")) { location.hash = "#/k/" + k.id + "/kuvaus?" + [KL.kysely({ yk: 1 }), KL.presetKyselyksi(pre)].filter(Boolean).join("&"); return; }
      if (e.target.closest("[data-kaikki]")) { box.innerHTML = valittavat().map(mRivi).join(""); return; }
      const p = e.target.closest("[data-p]");
      if (p) {
        const kp = Model.kohta(p.dataset.p);
        const mid = kp.naytteet && Model.kohtaTehty(kp) >= (kp.maara || 1) && Model.kohtaNaytteet(kp) < kp.naytteet ? "nayte" : kp.menetelma;
        jatka(mid, kp.id); return;
      }
      const m = e.target.closest("[data-m]");
      if (m) jatka(m.dataset.m, null);
    };
  }

  window.KL = Object.assign(window.KL || {}, { valinta: view, haeMenetelma: hae });
})();
