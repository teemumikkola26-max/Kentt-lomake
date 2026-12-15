/* =========================================================================
   malli.js – tila ja tietomalli (Kirjurin rakenne, jotta sanelun tunnistus,
   menetelmät ja raportointipaketti toimivat samoin kuin Kirjurissa)
     kohde: nimi, osoite, tilaaja, projektinro, tutkija, pvm, kerrokset, tilat,
            suunnitelma (tarkistuslista), huomiot, aiemmat, yleiskuvat, muisti
     kirjaus (havainto): menetelma, kentat, sanelu, kuvat, sijainti, suunnitelmaId
   ========================================================================= */
(function () {
  "use strict";
  const S = { kohde: null, havainnot: [], muutHavainnot: [], urls: new Map() };

  const Model = {
    newKohde(o) {
      o = o || {};
      return {
        id: DB.uid("k_"), created: Date.now(), updated: Date.now(),
        nimi: o.nimi || "", osoite: "", tilaaja: "", projektinro: "",
        tutkija: o.tutkija || (window.Asetukset ? String(Asetukset.get("tutkija.nimi") || "") : ""),
        pvm: new Date().toISOString().slice(0, 10),
        tutkimus: o.tutkimus || "Kosteus- ja sisäilmatekninen kuntotutkimus",
        kerrokset: [], tilat: [], suunnitelma: [], huomiot: [], aiemmat: [], yleiskuvat: [],
        muisti: {}, viimeisin: null, seuraavaNro: 1
      };
    },
    newHavainto(kohde, preset) {
      preset = preset || {};
      const last = kohde.viimeisin || {};
      return {
        id: DB.uid("h_"), kohdeId: kohde.id, nro: null, created: Date.now(), updated: Date.now(),
        kuvat: [], aanitteet: [], sanelu: "", tulkinta: "", tulos: null,
        menetelma: preset.menetelma || null, kentat: {}, vahvistettu: true, auto: {},
        sijainti: { kerrosId: preset.kerrosId || last.kerrosId || null, tilaId: preset.tilaId !== undefined ? preset.tilaId : (last.tilaId || null),
          rakenneosa: preset.rakenneosa || null, piste: null },
        suunnitelmaId: preset.suunnitelmaId || null, emo: preset.emo || null
      };
    },
    async saveKohde() {
      if (!S.kohde) return;
      S.kohde.updated = Date.now();
      await DB.put("kohteet", S.kohde);
    },
    /* Numero annetaan ensimmäisellä tallennuksella (H01, H02 …) */
    async saveHavainto(h) {
      if (!h.nro && S.kohde && S.kohde.id === h.kohdeId) {
        h.nro = S.kohde.seuraavaNro || 1;
        S.kohde.seuraavaNro = h.nro + 1;
      }
      h.updated = Date.now();
      await DB.put("havainnot", h);
      if (!S.kohde || S.kohde.id !== h.kohdeId) return;
      const i = S.havainnot.findIndex((x) => x.id === h.id);
      if (i >= 0) S.havainnot[i] = h; else S.havainnot.push(h);
      S.havainnot.sort((a, b) => (a.nro || 1e9) - (b.nro || 1e9));
      if (h.sijainti && (h.sijainti.tilaId || h.sijainti.kerrosId)) S.kohde.viimeisin = { kerrosId: h.sijainti.kerrosId, tilaId: h.sijainti.tilaId };
      await Model.saveKohde();
    },
    async deleteHavainto(h) {
      for (const f of (h.kuvat || []).concat(h.aanitteet || [])) await DB.del("tiedostot", f);
      await DB.del("havainnot", h.id);
      S.havainnot = S.havainnot.filter((x) => x.id !== h.id);
      for (const c of S.havainnot.filter((x) => x.emo === h.id)) { c.emo = null; await DB.put("havainnot", c); }
    },
    async loadKohde(id) {
      if (S.kohde && S.kohde.id === id) return true;
      const k = await DB.get("kohteet", id);
      if (!k) return false;
      Model.resetUrls();
      ["kerrokset", "tilat", "suunnitelma", "huomiot", "aiemmat", "yleiskuvat"].forEach((x) => { k[x] = k[x] || []; });
      k.muisti = k.muisti || {};
      S.kohde = k;
      S.havainnot = (await DB.byKohde("havainnot", id)).sort((a, b) => (a.nro || 1e9) - (b.nro || 1e9));
      return true;
    },
    /* Muistetut arvot (mittalaite, pumppu): ensin kohde, sitten tämä laite */
    muistiGet(key) {
      const v = S.kohde && S.kohde.muisti ? S.kohde.muisti[key] : null;
      if (v) return v;
      try { return localStorage.getItem("kl_muisti_" + key) || null; } catch (e) { return null; }
    },
    muistiSet(key, val) {
      if (S.kohde) { S.kohde.muisti[key] = val; Model.saveKohde(); }
      try { if (val) localStorage.setItem("kl_muisti_" + key, val); } catch (e) { /* ohita */ }
    },
    kerros(id) { return S.kohde.kerrokset.find((k) => k.id === id) || null; },
    tila(id) { return id ? S.kohde.tilat.find((t) => t.id === id) || null : null; },
    kohta(id) { return S.kohde.suunnitelma.find((p) => p.id === id) || null; },
    havainto(id) { return S.havainnot.find((h) => h.id === id) || null; },
    tilaNimi(t) {
      if (!t) return "";
      const n = String(t.nimi || "").trim(), tu = String(t.tunnus || "").trim();
      const turha = !n || n.toLowerCase() === tu.toLowerCase() || n.toLowerCase() === ("tila " + tu).toLowerCase();
      return [tu, turha ? "" : n].filter(Boolean).join(" ") || n;
    },
    sijaintiTeksti(s) {
      if (!s) return "";
      const k = Model.kerros(s.kerrosId), t = Model.tila(s.tilaId);
      const useita = S.kohde.kerrokset.length > 1;
      return [useita && k && k.nimi, Model.tilaNimi(t), s.rakenneosa].filter(Boolean).join(" · ");
    },
    tulos(h) { return h && h.tulos && !(h.auto && h.auto.tulos) ? h.tulos : null; },
    /* Tarkistuslistan kohta: tehdyt kirjaukset (rakenneavauksen näytteet erikseen) */
    kohtaTehty(p) {
      let l = S.havainnot.filter((h) => h.suunnitelmaId === p.id);
      if (p.menetelma === "avaus") l = l.filter((h) => h.menetelma !== "nayte");
      return l.length;
    },
    kohtaNaytteet(p) { return p.naytteet ? S.havainnot.filter((h) => h.suunnitelmaId === p.id && h.menetelma === "nayte").length : 0; },
    kohtaOdottaa(p) { return !!(p && p.odottaa && !p.pois && !S.havainnot.some((h) => h.suunnitelmaId === p.id)); },
    kohtaValmis(p) { return !!p.pois || (Model.kohtaTehty(p) >= (p.maara || 1) && Model.kohtaNaytteet(p) >= (p.naytteet || 0)); },
    kohtaSopii(p, mid) { return !!p && (p.menetelma === mid || (mid === "nayte" && p.menetelma === "avaus" && (p.naytteet || 0) > 0)); },
    kohtaNimi(p) { const m = M.menetelma(p.menetelma); return m.nimi + (p.kuvaus ? ": " + p.kuvaus : ""); },
    edistyminen() {
      const all = S.kohde.suunnitelma.filter((p) => !p.pois).length;
      const done = S.kohde.suunnitelma.filter((p) => !p.pois && Model.kohtaValmis(p)).length;
      return { all, done };
    },
    url(id) { return id ? S.urls.get(id) || "" : ""; },
    async ensureUrls(ids) {
      for (const id of ids) {
        if (!id || S.urls.has(id)) continue;
        const f = await DB.get("tiedostot", id);
        if (f && f.blob) S.urls.set(id, URL.createObjectURL(f.blob));
      }
    },
    resetUrls() { S.urls.forEach((u) => URL.revokeObjectURL(u)); S.urls.clear(); }
  };
  window.App = { S, Model, actions: {} };
  window.S = S; window.Model = Model;
})();
