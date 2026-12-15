/* =========================================================================
   kl-yhteiset.js – Kenttälomakkeen näkymien yhteiset osat (K6)

   Kenttälomake 2: alkuperäisen Kenttälomakkeen näkymät ja kulku Kirjurin
   moottorin päällä. Tässä tiedostossa: kirjauksen otsikko ja tarkennus,
   sanelun tai kirjoitetun tekstin tulkinta, uuden kirjauksen aloitus ja
   alapalkki. Näkymät: kl-koti.js, kl-kohde.js, kl-valinta.js, kl-kamera.js,
   kl-lomake.js.
   ========================================================================= */
(function () {
  "use strict";
  const { esc, nro } = UI;
  const { S, Model } = App;

  const tyhja = (v) => v == null || String(v).trim() === "" || (Array.isArray(v) && !v.length);
  const app = () => document.getElementById("app");

  /* Kirjauksen otsikko kohdesivulla: menetelmä, tunnus ja tila */
  function otsikko(h) {
    const m = h.menetelma ? M.menetelma(h.menetelma) : null;
    const t = h.sijainti && h.sijainti.tilaId ? Model.tila(h.sijainti.tilaId) : null;
    const nimi = m ? (h.menetelma === "muu" && h.kentat.nimi ? h.kentat.nimi : m.nimi) : "Menetelmä puuttuu";
    return [nimi + (h.kentat && h.kentat.tunnus ? " " + h.kentat.tunnus : ""), t ? Model.tilaNimi(t) : ""].filter(Boolean).join(" · ");
  }

  /* Tarkennus otsikon alle (Teemu 15.12.2026): rakenneavauksessa tutkittu rakenne, näytteenotossa näytetyyppi.
     Muissa menetelmissä tutkittu rakenne, jos se on kirjattu. */
  function tarkennus(h) {
    const k = h.kentat || {}, rak = h.sijainti && h.sijainti.rakenneosa;
    if (h.menetelma === "nayte") return [k.tyyppi, k.materiaali].filter(Boolean).join(", ");
    if (h.menetelma === "avaus") return rak || (k.kerrokset ? String(k.kerrokset).split(/\n|;/)[0].slice(0, 60) : "");
    if (h.menetelma === "paine" && k.verrattuna) return "verrattuna: " + k.verrattuna;
    return rak || "";
  }

  /* Sanelun tai kirjoitetun tekstin tulkinta (Kirjurin Auto + kenttien täyttö).
     Saneltu lukema voi tulla taulukkoon kahdesti (esim. "30 mm … 82 % … lämpötila 20,5"):
     rivi, jonka arvot sisältyvät toiseen saneltuun riviin, poistetaan. */
  async function tulkitse(h) {
    const muutokset = (await Auto.apply(h)) || [];
    if (h.menetelma === "paine" && (!h.kentat.verrattuna || (h.auto && h.auto["k:verrattuna"] === "sanelu"))) {
      const t = String(h.sanelu || "").toLowerCase();
      const q = t.match(/([a-zåäö0-9-]+(?:\s+[a-zåäö0-9-]+)?)\s+(?:nähden|verrattuna)/);
      if (q) {
        const sanat = q[1].split(/\s+/);
        let v = null;
        if (sanat.some((x) => /^ulko/.test(x))) v = "Ulkoilma";
        else {
          const tt = S.kohde.tilat.find((x) => sanat.some((w) => (x.tunnus && w === String(x.tunnus).toLowerCase()) || (x.nimi && w.startsWith(String(x.nimi).toLowerCase().slice(0, 5)))));
          if (tt) v = Model.tilaNimi(tt);
        }
        if (v && v !== h.kentat.verrattuna) { h.kentat.verrattuna = v; h.auto = Object.assign({}, h.auto, { "k:verrattuna": "sanelu" }); muutokset.push({ kentta: "verrattuna", arvo: v }); }
      }
    }
    if (h.menetelma) M.kentat(h).filter((f) => f.t === "table").forEach((f) => {
      const rows = M.rivit(h, f), cols = (f.sarakkeet || []).map((c) => c.k);
      const arvot = (r) => cols.filter((c) => r[c] != null && String(r[c]) !== "");
      const pois = rows.filter((a) => a._sanelu && rows.some((b) => b !== a && b._sanelu && arvot(b).length > arvot(a).length && arvot(a).every((c) => String(b[c]) === String(a[c]))));
      if (pois.length) h.kentat[f.k] = rows.filter((r) => !pois.includes(r));
    });
    const sy = syvyysRiveille(h);
    if (sy) muutokset.push({ kentta: "kenttä", arvo: "Syvyys: " + sy + " mm" });
    if (h.menetelma) M.laske(h);
    return muutokset;
  }
  /* RH: mittaussyvyys sanelusta riveille, jotka luettiin mittarikuvasta ilman syvyyttä (kuva ennen sanelua
     tai luku valmistui sanelun jälkeen). Pelkän syvyyden sisältävä saneltu rivi yhdistetään kuvasta luettuun. */
  function syvyysRiveille(h) {
    if (h.menetelma !== "rh" || !window.Meter || !Meter._syvyysSanelusta) return null;
    const f = M.kentat(h).find((x) => x.t === "table" && x.k === "mittaukset"), g = f && M.ryhmaSarake(f);
    const syv = g && Meter._syvyysSanelusta(h.sanelu);
    if (!syv) return null;
    const rows = M.rivit(h, f);
    const ilman = rows.filter((r) => r._ocr && !r[g.k]);
    if (!ilman.length) return null;
    const vainSyv = rows.filter((r) => r._sanelu && !r._ocr && String(r[g.k] || "") === syv && (f.sarakkeet || []).every((c) => c.k === g.k || c.ryhma || c.t === "date" || r[c.k] == null || r[c.k] === ""));
    ilman.forEach((r) => { r[g.k] = syv; });
    if (vainSyv.length) h.kentat[f.k] = rows.filter((r) => !vainSyv.includes(r));
    return syv;
  }

  /* Tunnistettujen tietojen lyhyt luettelo (toast ja kameran sirut) */
  function muutosLista(c) {
    return (c || []).filter((x) => !["suunnitelma", "tunnus"].includes(x.kentta))
      .map((x) => x.kentta === "kenttä" ? String(x.arvo).replace(/:\s*/, " ") : ["tila", "rakenneosa", "menetelmä"].includes(x.kentta) ? String(x.arvo) : x.kentta + " " + x.arvo);
  }

  /* Uusi kirjaus. Tila tulee esivalinnasta (pohjakuvan napautus, edellinen kirjaus); periytynyt tila on
     ehdotus, jonka sanelu saa vaihtaa. */
  function uusiHavainto(preset) {
    preset = preset || {};
    const k = S.kohde, v = k.viimeisin || {};
    const periytyy = preset.tilaId === undefined;
    const pre = Object.assign({ kerrosId: v.kerrosId || null, tilaId: periytyy ? (v.tilaId || null) : preset.tilaId }, preset);
    const h = Model.newHavainto(k, pre);
    if (preset.tilaId) { const t = Model.tila(preset.tilaId); if (t) h.sijainti.kerrosId = t.kerrosId; }
    if (preset.piste) h.sijainti.piste = preset.piste;
    if (preset.emo) h.emo = preset.emo;
    h.sijainti.rakenneosa = preset.rakenneosa || null;
    if (periytyy && h.sijainti.tilaId) h.auto = Object.assign({}, h.auto, { tila: true });
    if (h.menetelma) aloitaMenetelma(h);
    return h;
  }
  /* Menetelmän valinnan jälkeen: suunnitelman kohta, tunnus, muistetut arvot, näytetyypin oletus */
  function aloitaMenetelma(h) {
    const emo = h.emo && Model.havainto(h.emo);
    if (emo && h.menetelma === "nayte" && emo.menetelma === "avaus" && emo.kentat.tunnus && !h.kentat.avaus) h.kentat.avaus = emo.kentat.tunnus;
    h.auto = h.auto || {};
    if (window.Auto) Auto.autoKohta(h);
    // Näytetyyppi suunnitelman kohdasta ("VOC-ilmanäyte, luokat 129 ja 118"), muuten edellinen
    if (h.menetelma === "nayte" && !h.kentat.tyyppi) {
      const p = h.suunnitelmaId && Model.kohta(h.suunnitelmaId);
      const tt = p && M.naytetyypitTekstista ? M.naytetyypitTekstista(p.kuvaus) : [];
      if (tt.length === 1) h.kentat.tyyppi = tt[0];
      else if (S.kohde.viimeisinNayte && !tt.length) h.kentat.tyyppi = S.kohde.viimeisinNayte;
    }
    if (window.Auto) Auto.autoTunnus(h);
    M.taytaMuisti(h, Model); M.laske(h);
  }

  /* Pakolliset tiedot, jotka puuttuvat (tallennuksen muistutus ja purku) */
  function puuttuvat(h) {
    if (!h.menetelma) return ["menetelmä"];
    const out = [];
    if (!h.sijainti || (!h.sijainti.tilaId && !h.sijainti.piste)) out.push("tila");
    M.kentat(h).forEach((f) => {
      if (!f.req || f.t === "calc" || f.kaava || f.laske || f.okv) return;
      if (f.t === "table" ? !M.rivit(h, f).length : tyhja(h.kentat[f.k])) out.push(String(f.l || f.k).toLowerCase());
    });
    if (h.menetelma === "aisti" && !String(h.sanelu || "").trim() && !h.kuvat.length) out.push("havainto");
    return out;
  }

  /* Valinnan sivuun ohjattavat menetelmät, joilla on oma näkymä (ei kamera + lomake) */
  function omaNakyma(mid) {
    const m = M.menetelma(mid), k = S.kohde.id;
    if (m.kuntoarvio) return "#/k/" + k + "/kuntoarvio";
    if (m.akk) return "#/k/" + k + "/akk";
    if (m.seuranta) return "#/k/" + k + "/seuranta";
    return null;
  }

  /* Alapalkki kohdesivulla ja Kirjurin näkymissä: Muistiinpanot ja Uusi kirjaus (sanelu jätetty pois) */
  function alapalkki(aktiivinen) {
    const k = S.kohde.id;
    return '<nav class="kalapalkki kl-alapalkki">' +
      '<a class="ka-btn" href="#/k/' + k + '/muistio"' + (aktiivinen === "muistio" ? ' aria-current="page"' : "") + ">" + UI.icon("edit") + "<span>Muistiinpanot</span></a>" +
      '<a class="ka-btn ka-kamera" href="#/k/' + k + '/uusi">' + UI.icon("plus") + "<span>Uusi kirjaus</span></a></nav>";
  }

  /* Ylläpitäjä: Muokkaa menetelmiä näkyy vain pääkäyttäjälle (Aloitussivun käyttäjälista). */
  const yllapitaja = () => !window.KLKayttajat || KLKayttajat.onYllapitaja();

  /* Kohteen URL-parametrit uudelle kirjaukselle: tila, kerros, kohta, emo, suunnitelman kohta */
  function presetKyselysta(q) {
    const p = {};
    if (q.tila) p.tilaId = q.tila;
    if (q.kerros) p.kerrosId = q.kerros;
    if (q.px && q.py) p.piste = { x: parseFloat(q.px), y: parseFloat(q.py) };
    if (q.emo) p.emo = q.emo;
    if (q.kohta) p.suunnitelmaId = q.kohta;
    if (q.rak) p.rakenneosa = q.rak;
    return p;
  }
  function kysely(o) {
    return Object.keys(o).filter((x) => o[x] != null && o[x] !== "").map((x) => x + "=" + encodeURIComponent(o[x])).join("&");
  }
  function presetKyselyksi(p) {
    p = p || {};
    return kysely({ tila: p.tilaId, kerros: p.kerrosId, px: p.piste ? p.piste.x.toFixed(4) : null, py: p.piste ? p.piste.y.toFixed(4) : null, emo: p.emo, kohta: p.suunnitelmaId, rak: p.rakenneosa });
  }

  window.KL = Object.assign(window.KL || {}, { tyhja, app, otsikko, tarkennus, tulkitse, syvyysRiveille, muutosLista, uusiHavainto, aloitaMenetelma, puuttuvat, omaNakyma, alapalkki, yllapitaja, presetKyselysta, presetKyselyksi, kysely, esc, nro });
})();
