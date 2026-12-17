/* =========================================================================
   kl-vienti.js – raportointipaketti (ZIP) Kenttälomakkeen tiedoista (K6)

   Sama muoto kuin Kirjurin paketissa (kuva-sanelu/1), jotta raporttiluonnos
   tehdään samalla tavalla: havainnot.json, havainnot.md, LUE_MINUT.txt,
   kuvat/, yleiskuvat/, pohjapiirrokset/ ja lampokuvaus.
   Henkilötietoja (tilaajan yhteyshenkilö) ei viedä pakettiin.
   ========================================================================= */
(function () {
  "use strict";
  const T = () => window.KLT;
  const FORMAT = "kuva-sanelu/1";
  const safe = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60);
  const ext = (t) => (/png/.test(t || "") ? "png" : "jpg");
  const tyhja = (v) => v == null || String(v).trim() === "" || (Array.isArray(v) && !v.length);
  const fiPvm = (iso) => { if (!iso) return ""; const d = new Date(iso); return isNaN(d) ? String(iso) : d.getDate() + "." + (d.getMonth() + 1) + "." + d.getFullYear(); };
  const N = (i) => "H" + String(i + 1).padStart(2, "0");
  const YKS = /\s*\(([^)]{1,14})\)\s*$/;
  const nimiJaYks = (l) => { const m = String(l || "").match(YKS); return m ? [l.replace(YKS, ""), m[1]] : [String(l || ""), ""]; };

  function kentat(e, m) {
    const v = e.values || {}, vis = computeFieldVisibility(m.fields, v);
    const tiedot = [], mittaukset = [], taulut = [];
    const tilaK = new Set(T().tilaKentat(m).map((f) => f.id));   // tila on jo sijainnissa
    m.fields.forEach((f) => {
      if (vis[f.id] === false || tilaK.has(f.id)) return;
      const x = v[f.id];
      if (f.type === "table") {
        const rows = Array.isArray(x) ? x : [];
        if (!rows.length) return;
        const cols = f.columns || [];
        taulut.push({ kentta: f.label, sarakkeet: cols.map((c) => c.label), rivit: rows.map((r) => { const o = {}; cols.forEach((c) => { o[c.label] = r[c.id] == null ? "" : String(r[c.id]); }); o.lahde = r._ocr ? "mittarin kuvasta" : r._sanelu ? "sanelu" : "käsin"; return o; }) });
        return;
      }
      if (tyhja(x)) return;
      const [nimi, yks] = nimiJaYks(f.label);
      const rivi = { kentta: nimi, arvo: f.type === "number" ? String(x).replace(".", ",") : String(x).trim(), yksikko: yks };
      if (v.__auto && (v.__auto["k:" + f.id] === "kuva")) rivi.lahde = "mittarin kuvasta";
      (f.type === "number" ? mittaukset : tiedot).push(rivi);
    });
    return { tiedot, mittaukset, taulut };
  }
  /* Pohjakuvan sivut kuviksi kirjausten numeroilla (numero = kirjauksen numero) */
  async function pohjapiirrokset(zip) {
    if (!floorPlanBlob) return [];
    const out = [];
    const doc = await getPdfDocument(floorPlanBlob);
    for (let s = 1; s <= doc.numPages; s++) {
      const page = await doc.getPage(s), vp0 = page.getViewport({ scale: 1 });
      const sc = Math.min(3, 2400 / vp0.width), vp = page.getViewport({ scale: sc });
      const c = document.createElement("canvas"); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: g, viewport: vp }).promise;
      const r = Math.max(14, Math.round(c.width / 110));
      entries.forEach((e, i) => {
        if (!e.marker || (e.marker.page || 1) !== s) return;
        const x = e.marker.x * c.width, y = e.marker.y * c.height;
        g.fillStyle = "#C8102E"; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#fff"; g.font = "bold " + Math.round(r * 1.05) + "px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(i + 1), x, y);
      });
      // Olosuhdeseurannan mittalaitteet sinisinä laatikkoina (MIR10 → 9)
      if (window.KLSeuranta) KLSeuranta.piirra(g, c, s, r);
      // Lämpökuvien LK-merkinnät: samasta kohdasta otetut kuvat yhtenä merkkinä, jokaisella kuvalla oma nuoli ja numero
      KLLampo.ryhmat(T().d().lampo.pisteet.filter((p) => (p.sivu || 1) === s && p.x != null)).forEach((jasenet) => {
        const a0 = jasenet[0], x = a0.x * c.width, y = a0.y * c.height, monta = jasenet.length > 1;
        g.strokeStyle = "#B5179E"; g.fillStyle = "#B5179E"; g.lineWidth = Math.max(3, r / 4);
        jasenet.forEach((p) => {
          if (p.suunta == null) return;
          const a = (p.suunta - 90) * Math.PI / 180, x2 = x + Math.cos(a) * r * 3.2, y2 = y + Math.sin(a) * r * 3.2;
          g.strokeStyle = "#B5179E"; g.fillStyle = "#B5179E";
          g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
          g.beginPath(); g.moveTo(x2 + Math.cos(a) * r * 0.7, y2 + Math.sin(a) * r * 0.7); g.lineTo(x2 + Math.cos(a + 2.4) * r * 0.6, y2 + Math.sin(a + 2.4) * r * 0.6); g.lineTo(x2 + Math.cos(a - 2.4) * r * 0.6, y2 + Math.sin(a - 2.4) * r * 0.6); g.closePath(); g.fill();
          if (monta) { const tx = x2 + Math.cos(a) * r * 1.6, ty = y2 + Math.sin(a) * r * 1.6; g.beginPath(); g.arc(tx, ty, r * 0.6, 0, Math.PI * 2); g.fill(); g.fillStyle = "#fff"; g.font = "bold " + Math.round(r * 0.7) + "px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(p.nro), tx, ty); }
        });
        const nimi = KLLampo.ryhmaNimi(jasenet);
        g.font = "bold " + Math.round(r * 0.9) + "px sans-serif";
        const lev = Math.max(r * 2.4, g.measureText(nimi).width + r * 0.8);
        g.fillStyle = "#B5179E"; g.fillRect(x - lev / 2, y - r * 0.7, lev, r * 1.4);
        g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(nimi, x, y);
      });
      const b = await new Promise((res) => c.toBlob(res, "image/png"));
      const p = "pohjapiirrokset/" + safe(window.KLNakymat ? KLNakymat.sivunNimi(s) : "sivu_" + s) + ".png";
      zip.file(p, b); out.push(p);
    }
    return out;
  }
  function rakennaMd(j) {
    const L = [], k = j.kohde;
    L.push("# Kenttähavainnot: " + (k.nimi || "kohde"), "");
    L.push("- Osoite: " + (k.osoite || "–"), "- Tilaaja: " + (k.tilaaja || "–"), "- Projektinumero: " + (k.projektinumero || "–"), "- Tutkija: " + (k.tutkija || "–"),
      "- Tutkimuspäivä: " + (k.tutkimuspaiva ? fiPvm(k.tutkimuspaiva) : "–"), "- Raportti: " + (j.raportti || "–"), "- Viety: " + fiPvm(j.viety), "");
    if ((j.huomioitavaa_lahtotiedoista || []).length) { L.push("## Huomioitavaa lähtötiedoista", ""); j.huomioitavaa_lahtotiedoista.forEach((h) => L.push("- " + h.teksti)); L.push(""); }
    if ((j.aiemmat_tutkimukset || []).length) { L.push("## Aiemmat tutkimukset (lähtötieto)", ""); j.aiemmat_tutkimukset.forEach((a) => L.push("- " + [a.raportti, a.pvm, a.aihe].filter(Boolean).join(", ") + ": " + a.teksti)); L.push(""); }
    if (j.tutkimussuunnitelma.length) {
      L.push("## Tutkimussuunnitelman toteutuminen", "");
      j.tutkimussuunnitelma.forEach((p) => L.push("- " + p.kohta + ". Tehty " + p.tehty + "/" + p.maara + (p.jatetaan_pois ? " (ei tehdä: " + p.jatetaan_pois + ")" : "") + (p.havainnot.length ? " (" + p.havainnot.join(", ") + ")" : "")));
      L.push("");
    }
    L.push("## Havainnot", "");
    j.havainnot.forEach((h) => {
      L.push("### " + h.tunnus + " " + h.menetelma + (h.mittauspisteen_tunnus ? " " + h.mittauspisteen_tunnus : ""), "");
      L.push("- Sijainti: " + ([h.sijainti.kerros, h.sijainti.tila, h.sijainti.rakenneosa].filter(Boolean).join(", ") || "–") + (h.sijainti.pohjapiirros ? " (merkitty pohjapiirrokseen)" : ""));
      if (h.suunnitelman_kohta) L.push("- Suunnitelman kohta: " + h.suunnitelman_kohta);
      if (h.havainto_sanelu) L.push("- Havainto (tutkijan sanelu tai teksti): " + h.havainto_sanelu);
      h.tiedot.forEach((r) => L.push("- " + r.kentta + ": " + r.arvo + (r.yksikko ? " " + r.yksikko : "")));
      if (h.mittaustulokset.length) { L.push("- Mittaustulokset:"); h.mittaustulokset.forEach((r) => L.push("  - " + r.kentta + ": " + r.arvo + (r.yksikko ? " " + r.yksikko : "") + (r.lahde ? " (" + r.lahde + ")" : ""))); }
      h.mittaustaulukot.forEach((t) => { L.push("- " + t.kentta + ":"); t.rivit.forEach((r) => L.push("  - " + Object.keys(r).filter((x) => x !== "lahde" && String(r[x]).trim() !== "").map((x) => x + " " + r[x]).join(", ") + (r.lahde !== "käsin" ? " (" + r.lahde + ")" : ""))); });
      if (h.lisahuomiot) L.push("- Lisähuomiot: " + h.lisahuomiot);
      if (h.tunnistettu_sanelusta.length) L.push("- Sovellus tunnisti sanelusta: " + h.tunnistettu_sanelusta.join(", "));
      if (h.puuttuvat.length) L.push("- Puuttuu kentältä: " + h.puuttuvat.join(", "));
      L.push("- Kuvat: " + (h.kuvat.length ? h.kuvat.join(", ") : "ei kuvia"), "");
    });
    if (j.lampokuvaus) {
      L.push("## Lämpökuvaus", "");
      const o = j.lampokuvaus.olosuhteet || {};
      L.push("- Olosuhteet: " + ["sisä " + (o.sisa || "–") + " °C", "ulko " + (o.ulko || "–") + " °C", "painesuhde " + (o.paine || "–") + " Pa", "RH " + (o.rh || "–") + " %", o.vaihe || ""].filter(Boolean).join(", "));
      j.lampokuvaus.merkinnat.forEach((p) => L.push("- " + p.tunnus + ": " + [p.samasta_kohdasta ? "samasta kohdasta kuin " + p.samasta_kohdasta : "", p.tila, p.suunta ? "kuvaussuunta " + p.suunta : "", p.kamera ? "lämpökameran kuva " + p.kamera : "", p.huomio].filter(Boolean).join(", ")));
      L.push("");
    }
    if (j.olosuhdeseuranta) {
      L.push("## Olosuhdeseuranta: mittalaitteiden sijainnit", "", "Mittausdata saadaan mittalaitteiden pilvipalvelusta. Sijainnit on merkitty pohjapiirroksiin laitteen tunnuksella.", "");
      j.olosuhdeseuranta.mittalaitteet.forEach((x) => L.push("- " + (x.tunnus || "–") + ": " + [x.tila || "tila puuttuu", x.paine_ero ? "paine-ero: tilan " + (x.paine_ero.mitattava_tila || "–") + " paine verrattuna " + (x.paine_ero.verrattuna === "ulkoilma" ? "ulkoilmaan" : x.paine_ero.verrattuna ? "tilaan " + x.paine_ero.verrattuna : "– (ei kirjattu)") : "olosuhteet",
        x.seurantajakso.alku ? "seuranta " + fiPvm(x.seurantajakso.alku) + "–" + (x.seurantajakso.loppu ? fiPvm(x.seurantajakso.loppu) : "") : "", x.huomio].filter(Boolean).join(", ")));
      if (j.olosuhdeseuranta.mittalaitteet.some((x) => x.paine_ero)) L.push("", "Paine-ero: miinusmerkkinen lukema tarkoittaa, että mitattava tila on alipaineinen verrattavaan tilaan tai ulkoilmaan nähden.");
      L.push("");
    }
    if ((j.yleiskuvat || []).length) { L.push("## Yleiskuvat", ""); j.yleiskuvat.forEach((y) => L.push("- " + y.tiedosto + (y.tila ? " (" + y.tila + ")" : ""))); L.push(""); }
    if ((j.muistiinpanot || []).length) { L.push("## Muistiinpanot", ""); j.muistiinpanot.forEach((n) => L.push("- " + (n.lahde === "tilaaja kertoi" ? "Saadun tiedon mukaan: " : "") + n.teksti + (n.tila ? " (" + n.tila + ")" : ""))); L.push(""); }
    if ((j.avoimet_puutteet || []).length) { L.push("## Kentällä täyttämättä jääneet", ""); j.avoimet_puutteet.forEach((p) => L.push("- " + p)); L.push(""); }
    return L.join("\n");
  }
  const LUE_MINUT =
    "KENTTÄHAVAINNOT – OHJE AINEISTON KÄYTTÖÖN\n==========================================\n\n" +
    "Aineisto on koottu kentällä PBM Kenttälomakkeella (versio 2.8, Kirjurin pakettimuoto). Tiedostot:\n" +
    "  havainnot.md     havainnot luettavassa muodossa\n" +
    "  havainnot.json   samat tiedot jäsenneltynä\n" +
    "  kuvat/           kirjausten kuvat, nimetty kirjauksen tunnuksella (H01_1.jpg)\n" +
    "  yleiskuvat/      kuvat ilman kirjausta (YK01.jpg)\n" +
    "  pohjapiirrokset/ pohjakuvan sivut kirjausten kohtamerkinnöin (numero = kirjauksen numero)\n" +
    "  kenttalomake/    varmuuskopio kohteen palauttamiseen Kenttälomakkeeseen; ei raportin aineistoa\n\n" +
    "OHJE RAPORTIN LAATIJALLE\n\n" +
    "1. Mittausarvoina käytetään kirjattuja arvoja (mittaustulokset, mittaustaulukot). Kuvista saa\n" +
    "   täydentää tutkijan kirjauksia vain ehdotuksina, jotka tutkija tarkistaa.\n" +
    "2. Erota havainto, mittaustulos, tulkinta ja suositus.\n" +
    "3. Puuttuvaa tietoa ei täydennetä oletuksilla. Kohta \"puuttuvat\" kertoo, mitä lomakkeen\n" +
    "   pakollisista tiedoista jäi kentällä täyttämättä.\n" +
    "4. \"Sovellus tunnisti sanelusta\" -merkityt tiedot on päätelty sanelusta eikä tutkija ole\n" +
    "   muuttanut niitä. \"Mittarin kuvasta\" -merkityt lukemat on luettu mittarin näytöstä kuvasta.\n" +
    "   Tarkista ne kuvaa tai sanelua vasten, jos ne vaikuttavat johtopäätöksiin.\n" +
    "5. Tutkimussuunnitelman kohdat, joita ei tehty, kirjataan rajauksina tai puutteina.\n" +
    "6. Yleiskuvista ei tehdä havaintoja; ne liitetään kohteen kuvaukseen.\n" +
    "7. Huomiot ja aiemmat tutkimukset ovat lähtötietoja, eivät tämän käynnin tuloksia.\n" +
    "8. Muistiinpano, jonka lähde on \"tilaaja kertoi\", esitetään muodossa \"saadun tiedon mukaan\".\n" +
    "9. Paine-eromittauksessa miinusmerkkinen painesuhde = kirjauksen tila on alipaineinen.\n" +
    "10. Lämpökuvauksen LK-merkinnät kertovat kuvauspaikan ja -suunnan; lämpökuvat ovat lämpökamerassa.\n" +
    "    Samasta kohdasta otetut kuvat (samasta_kohdasta) ovat pohjapiirroksessa yhtenä merkkinä, kuvilla omat nuolet.\n" +
    "11. Olosuhdeseurannan mittalaitteet (MIR) on merkitty pohjapiirroksiin; mittausdata on mittalaitteiden\n" +
    "    pilvipalvelussa. Paine-eron suunta on kirjattu laitteelle (raporttiin-rivi).\n" +
    "12. Johtopäätökset ja korjaussuositukset tarkistaa ja hyväksyy raportin allekirjoittava tutkija.\n";

  /* Varmuuskopio: kohteen koko tila, josta kohteen voi palauttaa aloitussivulla
     (Asetukset ja ylläpito → Palauta kohde raportointipaketista). Kuvat viitataan
     paketin kuvat/- ja yleiskuvat/-tiedostoihin. Ei henkilötietoja (yhteyshenkilö pois). */
  async function varmuuskopio(zip, kuvaPolut, ykPolut) {
    const kl = Object.assign({}, project.kl || {});
    kl.yleiskuvat = (kl.yleiskuvat || []).filter((y) => ykPolut[y.id]).map((y) => ({ id: y.id, tilaId: y.tilaId || null, aika: y.aika || null, tiedosto: ykPolut[y.id] }));
    // Mittalaitteiden sijoittelukuvat varmuuskopioon (poishakua varten, ei raportin aineistoa)
    kl.seuranta = (kl.seuranta || []).map((x) => Object.assign({}, x, { kuvat: (x.kuvat || []).filter((k) => k.blob instanceof Blob).map((k, i) => {
      const p = "kenttalomake/seuranta/" + (x.nro ? "MIR" + x.nro : "laite_" + String(x.id).slice(-4)) + "_" + (i + 1) + "." + ext(k.blob.type);
      zip.file(p, k.blob); return { id: k.id, tiedosto: p };
    }) }));
    delete kl.muokkaus;
    const pr = Object.assign({}, project, { kl: undefined, yhteyshenkilo: "" });
    delete pr.kl;
    const kopio = {
      muoto: "kenttalomake-kohde", versio: 1, viety: new Date().toISOString(),
      project: pr, kl, studyPlan, planMarkup,
      entries: entries.map((e) => ({ id: e.id, author: e.author || "", methodId: e.methodId, values: e.values || {}, marker: e.marker || null,
        photos: (e.photos || []).filter((p) => kuvaPolut[p.id]).map((p) => ({ id: p.id, caption: p.caption || "", tiedosto: kuvaPolut[p.id] })) })),
      pohjakuva: floorPlanBlob ? "kenttalomake/pohjakuva.pdf" : null,
      tutkimussuunnitelma: researchPlanBlob ? { tiedosto: "kenttalomake/tutkimussuunnitelma.pdf", nimi: researchPlanName || "tutkimussuunnitelma.pdf" } : null
    };
    if (floorPlanBlob) zip.file("kenttalomake/pohjakuva.pdf", floorPlanBlob);
    if (researchPlanBlob) zip.file("kenttalomake/tutkimussuunnitelma.pdf", researchPlanBlob);
    zip.file("kenttalomake/kohde.json", JSON.stringify(kopio));
  }

  async function vie() {
    const k = T().d();
    if (!window.JSZip) { toast("Pakkausohjelma puuttuu"); return; }
    setSyncStatus("Kootaan raportointipakettia…");
    toast("Kootaan raportointipakettia…");
    try {
      const zip = new JSZip();
      const havainnot = [], kuvaPolut = {}, ykPolut = {};
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i], m = T().menetelma(e.methodId) || { name: "Poistettu menetelmä", fields: [] };
        const kuvat = [];
        for (let j = 0; j < (e.photos || []).length; j++) {
          const p = e.photos[j]; if (!(p.blob instanceof Blob)) continue;
          const polku = "kuvat/" + N(i) + "_" + (j + 1) + "." + ext(p.blob.type);
          zip.file(polku, p.blob); kuvat.push(polku); kuvaPolut[p.id] = polku;
        }
        const kk = kentat(e, m), t = T().tila(e.values.__tila), it = entryPlanItem(e);
        const tk = T().tunnusKentta(m), tekstiKentta = T().tekstikentta(m), tekstiNimi = nimiJaYks((m.fields.find((f) => f.id === tekstiKentta) || {}).label)[0];
        havainnot.push({
          tunnus: N(i), mittauspisteen_tunnus: tk && e.values[tk.id] ? String(e.values[tk.id]) : null,
          menetelma: m.name,
          sijainti: { kerros: e.marker && k.kerrokset.length > 1 ? KLNakymat.sivunNimi(e.marker.page || 1) : (t && t.kerros) || null, tila: t ? T().tilaNimi(t) : null, rakenneosa: T().rakenne(e) || null,
            pohjapiirros: e.marker ? { sivu: e.marker.page || 1, x_pros: Math.round(e.marker.x * 1000) / 10, y_pros: Math.round(e.marker.y * 1000) / 10 } : null },
          suunnitelman_kohta: it ? it.text : null,
          havainto_sanelu: String(e.values[tekstiKentta] || "").trim(),
          tiedot: kk.tiedot.filter((r) => r.kentta !== tekstiNimi),
          mittaustulokset: kk.mittaukset, mittaustaulukot: kk.taulut,
          lisahuomiot: tekstiKentta !== "huomiot" ? String(e.values.huomiot || "").trim() : "",
          tunnistettu_sanelusta: Object.keys(e.values.__auto || {}).filter((x) => e.values.__auto[x] === "sanelu").map((x) => { if (x === "tila") return "tila"; if (x === "rakenne") return "tutkittu rakenne"; const f = m.fields.find((ff) => ff.id === x.slice(2)); return f ? nimiJaYks(f.label)[0] : x; }),
          puuttuvat: (T().synkTila(e), findMissingRequired(e, m)).filter((f) => !T().tilaKentat(m).some((x) => x.id === f.id)).map((f) => nimiJaYks(f.label)[0].toLowerCase()).concat(!t && !e.marker ? ["tila"] : []),
          kuvat, tekija: e.author || null
        });
      }
      const yk = [];
      k.yleiskuvat.forEach((y, i) => {
        if (!(y.blob instanceof Blob)) return;
        const tu = "YK" + String(i + 1).padStart(2, "0"), p = "yleiskuvat/" + tu + "." + ext(y.blob.type);
        zip.file(p, y.blob); ykPolut[y.id] = p;
        const t = T().tila(y.tilaId);
        yk.push({ tunnus: tu, tiedosto: p, tila: t ? T().tilaNimi(t) : null });
      });
      let pohjat = [];
      try { pohjat = await pohjapiirrokset(zip); } catch (err) { console.warn("Pohjapiirrokset", err); }
      const lp = k.lampo;
      const j = {
        muoto: FORMAT, viety: new Date().toISOString(), sovellus: "PBM Kenttälomake 2.8",
        kohde: { nimi: project.nimi || "", osoite: project.osoite || "", tilaaja: project.tilaaja || null, projektinumero: project.projektinumero || "", tutkija: project.tutkija || "", tutkimuspaiva: project.pvm || "",
          kirjaajat: Array.from(new Set(entries.map((e) => e.author).filter(Boolean))) },
        raportti: T().raporttiNimi(k.raportti) || null,
        vaihe: studyPlan.items.length ? "tutkimus" : "katselmus",
        tutkimussuunnitelma: studyPlan.items.map((it) => ({ kohta: it.text, menetelma: it.method ? studyMethodName(it.method) : null, osio: it.section || null, maara: it.target || 1, tehty: it.method ? studyItemCount(it) : (it.done ? 1 : 0),
          jatetaan_pois: it.skip ? it.reason || "ei tehdä" : null, havainnot: entries.map((e, i) => (e.values && e.values[PLAN_KEY] === it.id ? N(i) : null)).filter(Boolean) })),
        tilat: k.tilat.map((t) => ({ tunnus: t.tunnus, nimi: t.nimi, kerros: t.kerros || (t.sivu ? KLNakymat.sivunNimi(t.sivu) : ""), kirjauksia: entries.filter((e) => e.values && e.values.__tila === t.id).length })),
        havainnot,
        huomioitavaa_lahtotiedoista: k.huomiot.length ? k.huomiot : null,
        aiemmat_tutkimukset: k.aiemmat.length ? k.aiemmat : null,
        lahtotiedot: (k.lahtotiedostot || []).length ? k.lahtotiedostot : null,
        yleiskuvat: yk.length ? yk : null,
        pohjapiirrokset: pohjat.length ? pohjat : null,
        olosuhdeseuranta: window.KLSeuranta ? KLSeuranta.json() : null,
        lampokuvaus: lp.pisteet.length ? { olosuhteet: lp.olot, merkinnat: lp.pisteet.slice().sort((a, b) => a.nro - b.nro).map((p) => ({ tunnus: "LK" + p.nro, samasta_kohdasta: (() => { const eka = lp.pisteet.filter((x) => (x.ryhma || x.id) === (p.ryhma || p.id)).sort((a, b) => a.nro - b.nro)[0]; return eka && eka !== p ? "LK" + eka.nro : null; })(), tila: T().tila(p.tilaId) ? T().tilaNimi(T().tila(p.tilaId)) : null, suunta: p.suunta != null ? Math.round(p.suunta) + "°" : null, kamera: p.kamera || "", huomio: p.huomio || "" })) } : null,
        muistiinpanot: k.muistio.length ? k.muistio.map((n) => ({ teksti: n.teksti, lahde: n.kuultu ? "tilaaja kertoi" : "tutkija", tila: T().tila(n.tilaId) ? T().tilaNimi(T().tila(n.tilaId)) : null, aika: n.aika })) : null,
        avoimet_puutteet: havainnot.filter((h) => h.puuttuvat.length).map((h) => h.tunnus + ": " + h.puuttuvat.join(", "))
      };
      await varmuuskopio(zip, kuvaPolut, ykPolut);
      if (window.KLTaidot) { const oh = KLTaidot.raportille(Array.from(new Set(entries.map((e) => e.methodId)))); if (oh.length) j.ohjeet_raportille = oh; }
      zip.file("havainnot.json", JSON.stringify(j, null, 2));
      zip.file("havainnot.md", rakennaMd(j));
      // Tutkijan taidoista: ohjeet raportin laatijalle (käytettyjen menetelmien mukaan)
      const ohjeet = window.KLTaidot ? KLTaidot.raportille(Array.from(new Set(entries.map((e) => e.methodId)))) : [];
      zip.file("LUE_MINUT.txt", LUE_MINUT + (ohjeet.length ? "\nTUTKIJAN OHJEET RAPORTILLE (taidoista)\n\n" + ohjeet.map((o) => "- " + o.taito + ": " + o.ohje).join("\n") + "\n" : ""));
      const blob = await zip.generateAsync({ type: "blob" });
      const nimi = [safe(project.nimi) || "kohde", project.pvm || new Date().toISOString().slice(0, 10)].join("_") + ".zip";
      if (typeof saveFileAs === "function") await saveFileAs(blob, nimi, "raportointipaketti"); else downloadBlob(blob, nimi);
      k.viety = Date.now();
      if (window.KLVarmistus) KLVarmistus.merkitseViety();
      await autosave(true);
      toast("Raportointipaketti tallennettu: " + nimi);
      return { nimi, blob, json: j };
    } catch (err) {
      console.error(err); toast("Paketin teko epäonnistui: " + (err.message || err));
    } finally { setSyncStatus("Tallennettu laitteelle", "ok"); }
  }
  window.KLVienti = { vie };
})();
