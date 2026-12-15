/* =========================================================================
   vienti.js – raportointipaketti (ZIP)
   Sama rakenne kuin Kirjurin paketissa, jotta raporttiluonnoksen voi tehdä
   samalla tavalla (havainnot.json, havainnot.md, LUE_MINUT.txt, kuvat/,
   yleiskuvat/, pohjapiirrokset/).
   ========================================================================= */
(function () {
  "use strict";
  const { toast, pvm } = UI;
  const FORMAT = "kuva-sanelu/1";
  const safe = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60);
  const ext = (t) => (/png/.test(t) ? "png" : /webm/.test(t) ? "webm" : /ogg/.test(t) ? "ogg" : /mp4|m4a/.test(t) ? "m4a" : "jpg");
  const klo = (t) => { const d = new Date(t); return d.getDate() + "." + (d.getMonth() + 1) + "." + d.getFullYear() + " klo " + d.getHours() + "." + String(d.getMinutes()).padStart(2, "0"); };
  const tyhja = (v) => v == null || String(v).trim() === "";

  function rivit(h) {
    return M.kentat(h).filter((f) => f.t !== "table" && !tyhja(h.kentat[f.k]))
      .map((f) => ({ kentta: f.l, arvo: String(h.kentat[f.k]).trim(), yksikko: f.u || "", mittaus: !!f.mittaus }));
  }
  function taulukot(h) {
    return M.kentat(h).filter((f) => f.t === "table").map((f) => {
      const cols = f.sarakkeet || [];
      return { kentta: f.l, sarakkeet: cols.map((c) => c.l + (c.u ? " (" + c.u + ")" : "")),
        rivit: M.rivit(h, f).map((r) => { const o = {}; cols.forEach((c) => { o[c.l + (c.u ? " (" + c.u + ")" : "")] = r[c.k] == null ? "" : String(r[c.k]); }); o.lahde = r._sanelu ? "sanelu" : "käsin"; return o; }) };
    }).filter((t) => t.rivit.length);
  }
  /* Puuttuvat pakolliset tiedot (sama sääntö kuin lomakkeella) */
  function puuttuvat(h) {
    if (!h.menetelma) return ["menetelmä"];
    const out = [];
    if (!h.sijainti.tilaId && S.kohde.tilat.length) out.push("tila");
    M.kentat(h).forEach((f) => {
      if (!f.req || f.kaava || f.laske || f.t === "calc") return;
      if (f.t === "table" ? !M.rivit(h, f).length : tyhja(h.kentat[f.k])) out.push(f.l.toLowerCase());
    });
    if (!String(h.sanelu || "").trim() && !M.kentat(h).some((f) => f.req)) out.push("kuvaus");
    return out;
  }
  async function pohjaMerkinnoin(e) {
    const f = await DB.get("tiedostot", e.pohja);
    if (!f) return null;
    const bmp = await createImageBitmap(f.blob);
    const c = document.createElement("canvas"); c.width = bmp.width; c.height = bmp.height;
    const g = c.getContext("2d"); g.drawImage(bmp, 0, 0);
    const r = Math.max(14, Math.round(c.width / 110));
    S.havainnot.filter((h) => h.sijainti.piste && (h.sijainti.kerrosId === e.id || (!h.sijainti.kerrosId && S.kohde.kerrokset[0] === e))).forEach((h) => {
      const x = h.sijainti.piste.x * c.width, y = h.sijainti.piste.y * c.height;
      g.fillStyle = "#C8102E"; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#fff"; g.font = "bold " + Math.round(r * 1.1) + "px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(String(h.nro), x, y);
    });
    return await new Promise((res) => c.toBlob(res, "image/png"));
  }

  function rakennaMd(j) {
    const L = [], k = j.kohde;
    L.push("# Kenttähavainnot: " + (k.nimi || "kohde"), "");
    L.push("- Osoite: " + (k.osoite || "–"), "- Tilaaja: " + (k.tilaaja || "–"), "- Projektinumero: " + (k.projektinumero || "–"), "- Tutkija: " + (k.tutkija || "–"),
      "- Tutkimuspäivä: " + (k.tutkimuspaiva ? pvm(k.tutkimuspaiva) : "–"), "- Tutkimus: " + (j.raportti || "–"), "- Viety: " + pvm(j.viety), "");
    if ((j.huomioitavaa_lahtotiedoista || []).length) { L.push("## Huomioitavaa lähtötiedoista", ""); j.huomioitavaa_lahtotiedoista.forEach((h) => L.push("- " + h.teksti)); L.push(""); }
    if ((j.aiemmat_tutkimukset || []).length) { L.push("## Aiemmat tutkimukset (lähtötieto)", ""); j.aiemmat_tutkimukset.forEach((a) => L.push("- " + [a.raportti, a.pvm, a.aihe].filter(Boolean).join(", ") + ": " + a.teksti)); L.push(""); }
    if (j.tutkimussuunnitelma.length) {
      L.push("## Tutkimussuunnitelman toteutuminen", "");
      j.tutkimussuunnitelma.forEach((p) => L.push("- " + p.menetelma + (p.tarkennus ? ": " + p.tarkennus : "") + ". Tehty " + p.tehty + "/" + p.maara +
        (p.naytteita ? ", näytteet " + p.naytteita_otettu + "/" + p.naytteita : "") + (p.havainnot.length ? " (" + p.havainnot.join(", ") + ")" : "")));
      L.push("");
    }
    L.push("## Havainnot", "");
    j.havainnot.forEach((h) => {
      L.push("### " + h.tunnus + " " + h.menetelma + (h.mittauspisteen_tunnus ? " " + h.mittauspisteen_tunnus : ""), "");
      L.push("- Sijainti: " + ([h.sijainti.kerros, h.sijainti.tila, h.sijainti.rakenneosa].filter(Boolean).join(", ") || "–") + (h.sijainti.pohjapiirros ? " (merkitty pohjapiirrokseen)" : ""));
      if (h.osa_havaintoa) L.push("- Osa havaintoa: " + h.osa_havaintoa);
      if (h.suunnitelman_kohta) L.push("- Suunnitelman kohta: " + h.suunnitelman_kohta);
      L.push("- Kirjattu: " + h.kirjattu_klo);
      if (h.havainto_sanelu) L.push("- Havainto (tutkijan sanelu tai teksti): " + h.havainto_sanelu);
      h.tiedot.forEach((r) => L.push("- " + r.kentta + ": " + r.arvo + (r.yksikko ? " " + r.yksikko : "")));
      if (h.mittaustulokset.length) { L.push("- Mittaustulokset (vahvistettu):"); h.mittaustulokset.forEach((r) => L.push("  - " + r.kentta + ": " + r.arvo + (r.yksikko ? " " + r.yksikko : ""))); }
      h.mittaustaulukot.forEach((t) => { L.push("- " + t.kentta + ":"); t.rivit.forEach((r) => L.push("  - " + Object.keys(r).filter((x) => x !== "lahde" && String(r[x]).trim() !== "").map((x) => x + " " + r[x]).join(", "))); });
      if (h.tunnistettu_sanelusta.length) L.push("- Sovellus tunnisti sanelusta: " + h.tunnistettu_sanelusta.join(", "));
      if (h.tutkijan_alustava_tulkinta) L.push("- Tutkijan alustava tulkinta: " + h.tutkijan_alustava_tulkinta);
      if (h.puuttuvat.length) L.push("- Puuttuu kentältä: " + h.puuttuvat.join(", "));
      L.push("- Kuvat: " + (h.kuvat.length ? h.kuvat.join(", ") : "ei kuvia"), "");
    });
    if ((j.yleiskuvat || []).length) { L.push("## Yleiskuvat", ""); j.yleiskuvat.forEach((y) => L.push("- " + y.tiedosto + (y.tila ? " (" + y.tila + ")" : "") + (y.kuvateksti ? ": " + y.kuvateksti : ""))); L.push(""); }
    if ((j.muistiinpanot || []).length) { L.push("## Muistiinpanot", ""); j.muistiinpanot.forEach((n) => L.push("- " + (n.lahde === "tilaaja kertoi" ? "Saadun tiedon mukaan: " : "") + n.teksti)); L.push(""); }
    return L.join("\n");
  }

  const LUE_MINUT =
    "KENTTÄHAVAINNOT – OHJE AINEISTON KÄYTTÖÖN\n==========================================\n\n" +
    "Aineisto on koottu kentällä Kenttälomakkeella (demoversio, Kirjurin ominaisuuksin). Tiedostot:\n" +
    "  havainnot.md     havainnot luettavassa muodossa\n" +
    "  havainnot.json   samat tiedot jäsenneltynä\n" +
    "  kuvat/           kirjausten kuvat, nimetty kirjauksen tunnuksella (H01_1.jpg)\n" +
    "  yleiskuvat/      kuvat ilman kirjausta (YK01.jpg)\n" +
    "  pohjapiirrokset/ pohjakuvat kirjausten kohtamerkinnöin (numero = kirjauksen numero)\n" +
    "  aanitteet/       sanelut äänitteinä, jos puheentunnistus ei ollut käytössä\n\n" +
    "OHJE RAPORTIN LAATIJALLE\n\n" +
    "1. Mittausarvoina käytetään kirjattuja arvoja (mittaustulokset, mittaustaulukot). Kuvista saa\n" +
    "   täydentää tutkijan kirjauksia vain ehdotuksina, jotka tutkija tarkistaa.\n" +
    "2. Erota havainto, mittaustulos, tulkinta ja suositus. Havainto (tutkijan sanelu tai teksti) on\n" +
    "   havainto; tutkijan alustava tulkinta esitetään tulkintana.\n" +
    "3. Puuttuvaa tietoa ei täydennetä oletuksilla. Kohta \"puuttuvat\" kertoo, mitä lomakkeen\n" +
    "   pakollisista tiedoista jäi kentällä täyttämättä.\n" +
    "4. \"Sovellus tunnisti sanelusta\" -merkityt tiedot on päätelty sanelusta eikä tutkija ole\n" +
    "   muuttanut niitä. Tarkista ne sanelua vasten, jos ne vaikuttavat johtopäätöksiin.\n" +
    "5. Tutkimussuunnitelman kohdat, joita ei tehty, kirjataan rajauksina tai puutteina.\n" +
    "6. Yleiskuvista ei tehdä havaintoja; ne liitetään kohteen kuvaukseen.\n" +
    "7. Huomiot ja aiemmat tutkimukset ovat lähtötietoja, eivät tämän käynnin tuloksia.\n" +
    "8. Muistiinpano, jonka lähde on \"tilaaja kertoi\", esitetään muodossa \"saadun tiedon mukaan\".\n" +
    "9. Paine-eromittauksessa kirjauksen tila on mitattava tila ja kenttä Verrattuna kertoo vertailutilan.\n" +
    "   Miinusmerkkinen painesuhde = kirjauksen tila on alipaineinen.\n" +
    "10. Alimenetelmät (osa_havaintoa): esim. rakenneavauksesta otettu näyte esitetään avauksen yhteydessä.\n" +
    "11. Johtopäätökset ja korjaussuositukset tarkistaa ja hyväksyy raportin allekirjoittava tutkija.\n";

  async function run() {
    const k = S.kohde;
    if (!window.JSZip) { toast("Pakkausohjelma puuttuu"); return; }
    toast("Kootaan raportointipakettia…", 6000);
    const zip = new JSZip(), polut = {}, kuvaPolku = {};
    const N = (h) => "H" + String(h.nro || 0).padStart(2, "0");
    for (const h of S.havainnot) {
      polut[h.id] = { kuvat: [], aanitteet: [] };
      for (let i = 0; i < h.kuvat.length; i++) {
        const f = await DB.get("tiedostot", h.kuvat[i]); if (!f) continue;
        const p = "kuvat/" + N(h) + "_" + (i + 1) + "." + ext(f.blob.type);
        zip.file(p, f.blob); polut[h.id].kuvat.push(p); kuvaPolku[h.kuvat[i]] = p;
      }
      for (let i = 0; i < (h.aanitteet || []).length; i++) {
        const f = await DB.get("tiedostot", h.aanitteet[i]); if (!f) continue;
        const p = "aanitteet/" + N(h) + "_" + (i + 1) + "." + ext(f.blob.type);
        zip.file(p, f.blob); polut[h.id].aanitteet.push(p);
      }
    }
    const yk = [];
    for (let i = 0; i < k.yleiskuvat.length; i++) {
      const y = k.yleiskuvat[i], f = await DB.get("tiedostot", y.kuva); if (!f) continue;
      const tu = "YK" + String(i + 1).padStart(2, "0"), p = "yleiskuvat/" + tu + "." + ext(f.blob.type);
      zip.file(p, f.blob);
      const t = Model.tila(y.tilaId);
      yk.push({ tunnus: tu, tiedosto: p, tila: t ? Model.tilaNimi(t) : null, kuvateksti: y.kuvateksti || "" });
    }
    for (const e of k.kerrokset) {
      if (!e.pohja) continue;
      try { const b = await pohjaMerkinnoin(e); if (b) zip.file("pohjapiirrokset/" + safe(e.nimi || "kerros") + ".png", b); } catch (err) { console.warn(err); }
    }
    const j = {
      muoto: FORMAT, viety: new Date().toISOString(), keskenerainen: false, sovellus: "Kenttälomake (demo)",
      kohde: { nimi: k.nimi, osoite: k.osoite, tilaaja: k.tilaaja || null, projektinumero: k.projektinro, tutkija: k.tutkija, tutkimuspaiva: k.pvm },
      raportti: k.tutkimus || null,
      vaihe: k.suunnitelma.length ? "tutkimus" : "katselmus",
      tutkimussuunnitelma: k.suunnitelma.map((p) => Object.assign({ menetelma: M.menetelma(p.menetelma).nimi, tarkennus: p.kuvaus, maara: p.maara || 1, tehty: Model.kohtaTehty(p),
        jatetaan_pois: p.pois ? p.pois.syy : null, havainnot: S.havainnot.filter((h) => h.suunnitelmaId === p.id).map(N) },
        p.naytteet ? { naytteita: p.naytteet, naytteita_otettu: Model.kohtaNaytteet(p) } : {}, p.vaihe > 1 ? { vaihe: p.vaihe, ehto: p.odottaa ? p.odottaa.ehto : null, aloitettu: !Model.kohtaOdottaa(p) } : {})),
      tilat: k.tilat.map((t) => ({ tunnus: t.tunnus, nimi: t.nimi, kerros: (Model.kerros(t.kerrosId) || {}).nimi || "", kirjauksia: S.havainnot.filter((h) => h.sijainti.tilaId === t.id).length })),
      havainnot: S.havainnot.map((h) => {
        const e = Model.kerros(h.sijainti.kerrosId), t = Model.tila(h.sijainti.tilaId), p = Model.kohta(h.suunnitelmaId), r = rivit(h), emo = h.emo && Model.havainto(h.emo);
        return {
          tunnus: N(h), mittauspisteen_tunnus: (h.kentat && h.kentat.tunnus) || null,
          sijainti: { kerros: e ? e.nimi : null, tila: t ? Model.tilaNimi(t) : null, rakenneosa: h.sijainti.rakenneosa || null,
            pohjapiirros: h.sijainti.piste ? { x_pros: Math.round(h.sijainti.piste.x * 1000) / 10, y_pros: Math.round(h.sijainti.piste.y * 1000) / 10 } : null },
          menetelma: h.menetelma ? M.menetelma(h.menetelma).nimi : null,
          osa_havaintoa: emo ? N(emo) + " " + M.menetelma(emo.menetelma).nimi + (emo.kentat && emo.kentat.tunnus ? " " + emo.kentat.tunnus : "") : null,
          alimenetelmat: S.havainnot.filter((x) => x.emo === h.id).map(N),
          suunnitelman_kohta: p ? Model.kohtaNimi(p) : null,
          havainto_sanelu: h.sanelu || "",
          tiedot: r.filter((x) => !x.mittaus).map((x) => ({ kentta: x.kentta, arvo: x.arvo, yksikko: x.yksikko })),
          mittaustulokset: r.filter((x) => x.mittaus).map((x) => ({ kentta: x.kentta, arvo: x.arvo, yksikko: x.yksikko })),
          mittaustaulukot: taulukot(h),
          tunnistettu_sanelusta: Object.keys(h.auto || {}).filter((x) => h.auto[x] === "sanelu").map((x) => { const f = /^[kt]:/.test(x) ? M.kentta(h, x.slice(2)) : null; return f ? f.l : x; }),
          mittaustulokset_vahvistettu: true,
          tutkijan_alustava_tulkinta: h.tulkinta || "",
          puuttuvat: puuttuvat(h),
          kuvat: polut[h.id].kuvat, aanitteet: polut[h.id].aanitteet,
          kirjattu: new Date(h.created).toISOString(), kirjattu_klo: klo(h.created)
        };
      }),
      huomioitavaa_lahtotiedoista: k.huomiot.length ? k.huomiot : null,
      aiemmat_tutkimukset: k.aiemmat.length ? k.aiemmat : null,
      lahtotiedot: k.lahtotiedot ? k.lahtotiedot.tiedostot : null,
      yleiskuvat: yk.length ? yk : null,
      muistiinpanot: (k.muistiinpanot || []).length ? k.muistiinpanot.map((n) => ({ teksti: n.teksti, lahde: n.lahde === "tilaaja" ? "tilaaja kertoi" : "tutkija", aika: klo(n.luotu) })) : null,
      avoimet_puutteet: S.havainnot.filter((h) => puuttuvat(h).length).map((h) => N(h) + ": " + puuttuvat(h).join(", "))
    };
    zip.file("havainnot.json", JSON.stringify(j, null, 2));
    zip.file("havainnot.md", rakennaMd(j));
    zip.file("LUE_MINUT.txt", LUE_MINUT);
    const blob = await zip.generateAsync({ type: "blob" });
    const nimi = [safe(k.nimi) || "kohde", k.pvm].join("_") + ".zip";
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nimi;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    k.viety = Date.now(); await Model.saveKohde();
    toast("Raportointipaketti ladattu: " + nimi, 3500);
    return { nimi, blob, json: j };
  }
  window.Vienti = { run, puuttuvat };
})();
