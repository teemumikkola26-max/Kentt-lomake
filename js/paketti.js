/* =========================================================================
   paketti.js – lähtötietopaketin tuonti (Kirjurin muoto kuva-sanelu-lahtotiedot/1)
   Paketista: kohteen nimi ja osoite, tarkistuslista (tutkimussuunnitelma),
   kerrokset, tilat alueineen, pohjakuva, huomiot ja aiemmat tutkimukset.
   Epävarmat tiedot jätetään pois ja kerrotaan tutkijalle.
   ========================================================================= */
(function () {
  "use strict";
  const { esc, toast, panel } = UI;
  const arvo = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x.arvo : x);
  const varma = (x) => !(x && typeof x === "object" && x.varmuus === "epävarma");
  const norm = (s) => String(s || "").toLowerCase().replace(/[^a-zåäö0-9]/g, "");
  const ladattu = {};
  function lataa(src) {
    if (ladattu[src]) return ladattu[src];
    return (ladattu[src] = new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }));
  }
  function menetelmaId(m) {
    if (!m) return null;
    if (M.MENETELMAT.some((x) => x.id === m)) return m;
    const n = norm(m), x = M.MENETELMAT.find((y) => norm(y.nimi) === n || norm(y.lyhyt) === n);
    return x ? x.id : null;
  }
  /* PDF:n sivu kuvaksi (pohjakuva näytetään kuvana, napautus osuu samoihin 0–1-koordinaatteihin) */
  async function pdfKuvaksi(blob, sivu) {
    await lataa("lib/pdf.min.js");
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = "lib/pdf.worker.min.js";
    const pdf = await window.pdfjsLib.getDocument({ data: await blob.arrayBuffer() }).promise;
    const p = await pdf.getPage(Math.min(sivu || 1, pdf.numPages));
    const v0 = p.getViewport({ scale: 1 });
    const v = p.getViewport({ scale: Math.min(4, 2400 / Math.max(v0.width, v0.height)) });
    const c = document.createElement("canvas"); c.width = Math.round(v.width); c.height = Math.round(v.height);
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    await p.render({ canvasContext: g, viewport: v }).promise;
    return await new Promise((r) => c.toBlob(r, "image/png"));
  }

  async function lue(file) {
    let j = null; const tiedostot = {};
    if (/\.json$/i.test(file.name) || file.type === "application/json") j = JSON.parse(await file.text());
    else {
      const zip = await JSZip.loadAsync(file);
      const pj = Object.keys(zip.files).find((n) => /(^|\/)paketti\.json$/i.test(n));
      if (!pj) throw new Error("ZIP-tiedostossa ei ole paketti.json-tiedostoa.");
      j = JSON.parse(await zip.file(pj).async("string"));
      for (const n of Object.keys(zip.files)) if (!zip.files[n].dir && n !== pj) tiedostot[n.split("/").pop()] = zip.file(n);
    }
    if (!j || j.muoto !== "kuva-sanelu-lahtotiedot") throw new Error("Tiedosto ei ole lähtötietopaketti.");
    return { j, tiedostot };
  }

  /* Tuo paketin kohteeseen k. Palauttaa yhteenvedon ja huomautukset. */
  async function tuo(k, j, tiedostot) {
    const huom = [], tehty = [];
    const kt = j.kohde || {};
    ["nimi", "osoite"].forEach((f) => {
      const v = String(arvo(kt[f]) || "").trim();
      if (!v) return;
      if (!varma(kt[f])) { huom.push("Kohteen " + f + " oli paketissa epävarma (" + v + "), joten sitä ei täytetty."); return; }
      if (!k[f]) { k[f] = v; tehty.push("kohteen " + f); }
    });
    let n = 0;
    (j.suunnitelma || []).forEach((p) => {
      const mid = menetelmaId(p.menetelma) || "muu";
      const kuvaus = [String(p.kuvaus || "").trim(), String(p.tila || "").trim()].filter(Boolean).join(", ");
      if (k.suunnitelma.some((x) => x.menetelma === mid && norm(x.kuvaus) === norm(kuvaus))) return;
      const vaihe = parseInt(p.vaihe, 10) || 1;
      k.suunnitelma.push(Object.assign({ id: DB.uid("p_"), menetelma: mid, kuvaus, maara: parseInt(p.maara, 10) || 1, pois: null },
        mid === "avaus" && p.naytteet ? { naytteet: parseInt(p.naytteet, 10) || 0 } : {},
        vaihe > 1 ? { vaihe, odottaa: { ehto: String(p.ehto || "tehdään, jos alkututkimus tukee tutkimustarvetta") } } : {}));
      n++;
    });
    if (n) tehty.push(n + " kohtaa tarkistuslistaan");
    let nt = 0, npk = 0;
    for (const e of (j.kerrokset || [])) {
      const nimi = String(arvo(e.nimi) || "").trim() || "1. kerros";
      let ker = k.kerrokset.find((x) => norm(x.nimi) === norm(nimi));
      if (!ker) { ker = { id: DB.uid("e_"), nimi }; k.kerrokset.push(ker); }
      const pk = e.pohjakuva || {};
      if (pk.tiedosto && tiedostot[pk.tiedosto] && !ker.pohja) {
        try {
          let blob = await tiedostot[pk.tiedosto].async("blob");
          if (/\.pdf$/i.test(pk.tiedosto)) blob = await pdfKuvaksi(blob, pk.sivu);
          else blob = new Blob([blob], { type: /\.png$/i.test(pk.tiedosto) ? "image/png" : "image/jpeg" });
          ker.pohja = await DB.putFile(k.id, blob, { kind: "pohja", nimi: pk.tiedosto });
          ker.pohjaNimi = pk.tiedosto; npk++;
        } catch (err) { console.warn(err); huom.push("Pohjakuvaa " + pk.tiedosto + " ei saatu luettua."); }
      } else if (pk.tiedosto && !tiedostot[pk.tiedosto]) huom.push("Pohjakuvaa " + pk.tiedosto + " ei ollut paketissa.");
      if (Number(pk.leveys_m) > 0) ker.leveysM = Number(pk.leveys_m);
      (e.tilat || []).forEach((t) => {
        const tunnus = String(t.tunnus || "").trim().toUpperCase().replace(/\s+/g, ""), tnimi = String(t.nimi || "").trim();
        if (!tunnus && !tnimi) return;
        if (k.tilat.some((x) => x.kerrosId === ker.id && ((tunnus && norm(x.tunnus) === norm(tunnus)) || (!tunnus && norm(x.nimi) === norm(tnimi))))) return;
        const s = t.sijainti || t.pos;
        const ok = (q) => q && q.x >= 0 && q.x <= 1 && q.y >= 0 && q.y <= 1;
        const alue = Array.isArray(t.alue) ? t.alue.map((q) => Array.isArray(q) ? [Number(q[0]), Number(q[1])] : [Number(q.x), Number(q.y)]) : null;
        k.tilat.push({ id: DB.uid("t_"), kerrosId: ker.id, tunnus, nimi: tnimi,
          pos: ok(s) ? { x: Number(s.x), y: Number(s.y), varma: s.varmuus !== "arvio" } : null,
          alue: alue && alue.length > 2 && alue.every((q) => q[0] >= 0 && q[0] <= 1 && q[1] >= 0 && q[1] <= 1) ? alue : null });
        nt++;
      });
    }
    if (nt) tehty.push(nt + " tilaa");
    if (npk) tehty.push(npk === 1 ? "pohjakuva" : npk + " pohjakuvaa");
    (j.huomiot || []).forEach((x) => { const t = String(arvo(x.teksti != null ? x.teksti : x) || "").trim(); if (t && !k.huomiot.some((y) => y.teksti === t)) k.huomiot.push({ teksti: t }); });
    if ((j.huomiot || []).length) tehty.push(j.huomiot.length + " huomiota");
    (j.aiemmat || []).forEach((x) => {
      const t = String(arvo(x.teksti != null ? x.teksti : x.tulos) || "").trim();
      if (t && !k.aiemmat.some((y) => y.teksti === t)) k.aiemmat.push({ raportti: String(x.raportti || ""), pvm: String(x.pvm || ""), aihe: String(x.aihe || ""), teksti: t, tilat: x.tilat || [] });
    });
    if ((j.aiemmat || []).length) tehty.push(j.aiemmat.length + " aiempaa tutkimusta");
    if ((j.puuttuu || []).length) huom.push("Aineistosta puuttui: " + j.puuttuu.join(", ") + ".");
    k.lahtotiedot = { tuotu: Date.now(), tiedostot: (j.tiedostot || []).map((t) => ({ nimi: t.nimi, laji: t.laji, kuvaus: t.kuvaus || "" })) };
    return { tehty, huom };
  }

  /* Valitse tiedosto ja tuo: uusi kohde (k puuttuu) tai nykyinen kohde */
  async function valitseJaTuo(k) {
    const f = (await UI.pickFile(".zip,.json,application/zip,application/json"))[0];
    if (!f) return null;
    toast("Luetaan pakettia…", 4000);
    let p;
    try { p = await lue(f); } catch (e) { toast(e.message || "Pakettia ei voitu lukea", 3500); return null; }
    const uusi = !k;
    if (uusi) { k = Model.newKohde({}); App.S.kohde = k; App.S.havainnot = []; }
    const r = await tuo(k, p.j, p.tiedostot);
    await DB.put("kohteet", k);
    UI.hideToast();
    await new Promise((res) => panel("<h3>Lähtötiedot tuotu</h3>" +
      '<p style="margin:0 6px 10px">Tuotiin ' + esc(r.tehty.join(", ") || "ei uusia tietoja") + ".</p>" +
      (r.huom.length ? '<ul class="kl-huom">' + r.huom.map((x) => "<li>" + esc(x) + "</li>").join("") + "</ul>" : "") +
      '<p class="hint" style="margin:6px">Tarkista tiedot kohteen sivulta. Paketin tiedot ovat lähtötietoja, eivät kohteessa todettuja asioita.</p>' +
      '<div class="kl-panel-acts"><button type="button" class="btn btn-primary" data-close>Selvä</button></div>', null, { onClose: res }));
    return k;
  }
  window.Paketti = { lue, tuo, valitseJaTuo, pdfKuvaksi };
})();
