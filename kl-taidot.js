/* =========================================================================
   kl-taidot.js – taidot ja opit: sovellus paranee käytössä (K7, 16.12.2026)

   TAIDOT (sama muoto kuin Kirjurissa, "kirjuri-taito" versio 1)
   Taito on tutkijan toimintatapa: oletukset, kysyttävät ja piilotettavat
   kentät, muistutukset, lyhenteet, puhekomennot ja ohje raportille.
   Kenttälomakkeen laajennukset: muistutukset menetelmittäin ja sanelun
   tunnistussanat kentille (sanat).

   OPIT (Omat opit)
   Sovellus seuraa kirjauksia ja ehdottaa parannuksia. Tutkija hyväksyy tai
   hylkää jokaisen ehdotuksen; hyväksytyt kertyvät taitoon "Omat opit".
     - sama valinta neljässä peräkkäisessä kirjauksessa → täytetäänkö valmiiksi
     - kenttä tyhjänä kuudessa peräkkäisessä kirjauksessa → piilotetaanko
     - sama pakollinen tieto jäänyt kahdesti puuttumaan → muistutus kameraan
     - luku kirjoitettu kenttään käsin, vaikka se oli sanelussa sanan jälkeen
       (kahdesti) → tunnistetaanko sana jatkossa tämän kentän tiedoksi
   Ilman hyväksyntää sovellus oppii vain menetelmien käyttöjärjestyksen
   (Usein käytetyt) eri kohteista.

   TIETOSUOJA: opit tallentuvat vain puhelimeen. Vapaatekstikenttien sisältöä
   ei tallenneta; mukana ovat vain valintakenttien arvot, kenttien nimet ja
   sanelun yksittäiset avainsanat. Käyttömittarit ovat pelkkiä lukuja.
   ========================================================================= */
(function () {
  "use strict";
  const K_TAIDOT = "kl2.taidot", K_OPIT = "kl2.opit", K_MITT = "kl2.mittarit", K_MEN = "kl2.menetelmat.tiivis";
  const OMAT = "omat-opit";
  const TOIMINNOT = ["seuraava", "kumoa", "valmis", "yleiskuva"];
  const lue = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch (e) { return d; } };
  const kirjoita = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn("Taidot: tallennus ei onnistunut", e); } };
  const nrm = (s) => String(s || "").toLowerCase().normalize("NFC").replace(/\s*\([^)]*\)\s*$/, "").replace(/\s+/g, " ").trim();
  const uid = () => "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /* ---------- Menetelmät (myös taidot-sivulle, jossa METHODS ei ole) ---------- */
  function menetelmat() {
    if (typeof METHODS !== "undefined" && Array.isArray(METHODS)) return METHODS;
    return lue(K_MEN, []);
  }
  function tallennaMenetelmaTiivis() {
    if (typeof METHODS === "undefined") return;
    kirjoita(K_MEN, METHODS.map((m) => ({ id: m.id, name: m.name, fields: (m.fields || []).map((f) => ({ id: f.id, label: f.label, type: f.type, options: f.options || null, required: !!(f.req || f.required) })) })));
  }
  const menetelma = (id) => menetelmat().find((m) => m.id === id) || null;
  function kentta(m, k) {
    if (!m || !k) return null;
    const n = nrm(k);
    return (m.fields || []).find((f) => f.id === k) || (m.fields || []).find((f) => nrm(f.label) === n) || null;
  }
  const kenttaNimi = (f) => String((f && f.label) || "").replace(/\s*\([^)]*\)\s*$/, "").trim();

  /* ---------- Taidot ---------- */
  function taidot() { return lue(K_TAIDOT, []); }
  function tallennaTaidot(l) { kirjoita(K_TAIDOT, l); }
  function omatOpit() {
    const l = taidot();
    let t = l.find((x) => x.id === OMAT);
    if (!t) { t = { format: "kirjuri-taito", versio: 1, id: OMAT, nimi: "Omat opit", kuvaus: "Sovelluksen ehdottamat ja tutkijan hyväksymät toimintatavat", milloin: { menetelmat: [] }, oletukset: [], kysy: [], alaKysy: [], muistutukset: [], lyhenteet: [], komennot: [], sanat: [], paalla: true, luotu: new Date().toISOString() }; l.push(t); tallennaTaidot(l); }
    return t;
  }
  function paivitaTaito(t) { const l = taidot(); const i = l.findIndex((x) => x.id === t.id); if (i >= 0) l[i] = t; else l.push(t); tallennaTaidot(l); }
  function poistaTaito(id) { tallennaTaidot(taidot().filter((x) => x.id !== id)); }
  const koskee = (t, mid) => { const l = (t.milloin && t.milloin.menetelmat) || []; return !l.length || !mid || l.includes(mid); };
  const aktiiviset = (mid) => taidot().filter((t) => t.paalla !== false && koskee(t, mid));
  const saantoKoskee = (s, mid) => !s.m || !mid || s.m === mid;

  /* Tuodun taidon tarkistus: palauttaa siistityn taidon ja varoitukset */
  function tarkista(obj) {
    const var_ = [];
    if (typeof obj === "string") {
      const m = obj.match(/```(?:json)?\s*([\s\S]*?)```/);
      try { obj = JSON.parse(m ? m[1] : obj); } catch (e) { return { ok: false, virhe: "Teksti ei ole kelvollista JSONia." }; }
    }
    if (!obj || obj.format !== "kirjuri-taito") return { ok: false, virhe: "Ei ole taito (format: kirjuri-taito puuttuu)." };
    const tunnetut = ["format", "versio", "id", "nimi", "kuvaus", "milloin", "oletukset", "kysy", "alaKysy", "muista", "muistutukset", "lyhenteet", "komennot", "raportille", "sanat", "paalla", "luotu", "versiot"];
    Object.keys(obj).forEach((k) => { if (!tunnetut.includes(k)) var_.push("Tuntematon kohta ”" + k + "” jätetään huomiotta."); });
    const t = {
      format: "kirjuri-taito", versio: 1, id: String(obj.id || uid()), nimi: String(obj.nimi || "Nimetön taito"), kuvaus: String(obj.kuvaus || ""),
      milloin: { menetelmat: Array.isArray(obj.milloin && obj.milloin.menetelmat) ? obj.milloin.menetelmat.map(String) : [] },
      oletukset: Array.isArray(obj.oletukset) ? obj.oletukset.filter((o) => o && o.k != null && o.v != null).map((o) => ({ k: String(o.k), v: String(o.v), m: o.m ? String(o.m) : undefined })) : [],
      kysy: Array.isArray(obj.kysy) ? obj.kysy.filter((o) => o && o.k).map((o) => ({ k: String(o.k), m: o.m ? String(o.m) : undefined })) : [],
      alaKysy: Array.isArray(obj.alaKysy) ? obj.alaKysy.filter((o) => o && o.k).map((o) => ({ k: String(o.k), m: o.m ? String(o.m) : undefined })) : [],
      muista: String(obj.muista || ""),
      muistutukset: Array.isArray(obj.muistutukset) ? obj.muistutukset.filter((o) => o && o.teksti).map((o) => ({ m: o.m ? String(o.m) : undefined, teksti: String(o.teksti) })) : [],
      lyhenteet: Array.isArray(obj.lyhenteet) ? obj.lyhenteet.filter((o) => o && o.sana && o.tarkoittaa).map((o) => ({ sana: String(o.sana), tarkoittaa: String(o.tarkoittaa) })) : [],
      komennot: Array.isArray(obj.komennot) ? obj.komennot.filter((o) => o && o.lause && o.toiminto).map((o) => ({ lause: String(o.lause), toiminto: String(o.toiminto) })) : [],
      sanat: Array.isArray(obj.sanat) ? obj.sanat.filter((o) => o && o.m && o.k && o.sana).map((o) => ({ m: String(o.m), k: String(o.k), sana: String(o.sana) })) : [],
      raportille: String(obj.raportille || ""), paalla: obj.paalla !== false
    };
    const mm = menetelmat();
    if (mm.length) {
      t.milloin.menetelmat.forEach((id) => { if (!mm.some((m) => m.id === id)) var_.push("Menetelmää ”" + id + "” ei ole tässä sovelluksessa."); });
      const kentatTarkistus = (lista, nimi) => lista.forEach((o) => {
        const ehdokkaat = o.m ? [menetelma(o.m)] : (t.milloin.menetelmat.length ? t.milloin.menetelmat.map(menetelma) : mm);
        if (!ehdokkaat.some((m) => m && kentta(m, o.k))) var_.push(nimi + ": kenttää ”" + o.k + "” ei löydy.");
      });
      kentatTarkistus(t.oletukset, "Oletus"); kentatTarkistus(t.kysy, "Kysy"); kentatTarkistus(t.alaKysy, "Älä kysy");
    }
    t.komennot.forEach((c) => { if (!TOIMINNOT.includes(c.toiminto) && !/^menetelma:/.test(c.toiminto)) var_.push("Puhekomennon toimintoa ”" + c.toiminto + "” ei tueta Kenttälomakkeessa."); });
    return { ok: true, taito: t, varoitukset: var_ };
  }
  /* Mitä taito tekee, ihmisen luettavana (näytetään ennen käyttöönottoa) */
  function kuvaa(t) {
    const r = [];
    const mn = (id) => { const m = menetelma(id); return m ? m.name : id; };
    r.push("Koskee: " + (t.milloin.menetelmat.length ? t.milloin.menetelmat.map(mn).join(", ") : "kaikkia kirjauksia"));
    t.oletukset.forEach((o) => r.push("Täyttää valmiiksi: " + o.k + " = " + o.v + (o.m ? " (" + mn(o.m) + ")" : "")));
    t.kysy.forEach((o) => r.push("Kysyy Purku-vaiheessa: " + o.k + (o.m ? " (" + mn(o.m) + ")" : "")));
    t.alaKysy.forEach((o) => r.push("Piilottaa kentän: " + o.k + (o.m ? " (" + mn(o.m) + ")" : "")));
    if (t.muista) r.push("Muistuttaa: " + t.muista);
    t.muistutukset.forEach((o) => r.push("Muistuttaa" + (o.m ? " (" + mn(o.m) + ")" : "") + ": " + o.teksti));
    t.lyhenteet.forEach((o) => r.push("Lyhenne: ”" + o.sana + "” = ”" + o.tarkoittaa + "”"));
    t.sanat.forEach((o) => r.push("Sanelu: ”" + o.sana + "” → " + o.k + " (" + mn(o.m) + ")"));
    t.komennot.forEach((o) => r.push("Puhekomento: ”" + o.lause + "” → " + o.toiminto));
    if (t.raportille) r.push("Raportille: " + t.raportille);
    return r;
  }

  /* ---------- Taitojen käyttö kirjauksessa ---------- */
  function oletuksetUuteen(e) {
    const m = menetelma(e.methodId); if (!m) return [];
    const v = e.values || (e.values = {}); v.__auto = v.__auto || {};
    const tehty = [];
    aktiiviset(e.methodId).forEach((t) => (t.oletukset || []).forEach((o) => {
      if (!saantoKoskee(o, e.methodId)) return;
      const f = kentta(m, o.k); if (!f || f.type === "table") return;
      if (v[f.id] != null && String(v[f.id]).trim() !== "") return;
      if (f.type === "select" && Array.isArray(f.options) && f.options.length && !f.options.includes(o.v) && !f.allowCustom) return;
      v[f.id] = o.v; v.__auto["k:" + f.id] = "taito"; tehty.push(kenttaNimi(f));
    }));
    return tehty;
  }
  function muistutukset(mid) {
    const l = [];
    aktiiviset(mid).forEach((t) => {
      if (t.muista) l.push(t.muista);
      (t.muistutukset || []).forEach((o) => { if (!o.m || o.m === mid) l.push(o.teksti); });
    });
    return Array.from(new Set(l));
  }
  const kenttaJoukko = (lajike) => (m) => {
    const s = new Set(); if (!m) return s;
    aktiiviset(m.id).forEach((t) => (t[lajike] || []).forEach((o) => { if (saantoKoskee(o, m.id)) { const f = kentta(m, o.k); if (f) s.add(f.id); } }));
    return s;
  };
  const piilotettavat = kenttaJoukko("alaKysy");
  const kysyttavat = kenttaJoukko("kysy");
  function laajenna(teksti) {
    let t = String(teksti || "");
    taidot().filter((x) => x.paalla !== false).forEach((x) => (x.lyhenteet || []).forEach((l) => {
      const re = new RegExp("(^|[^\\p{L}\\p{N}])" + l.sana.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?=$|[^\\p{L}\\p{N}])", "giu");
      t = t.replace(re, (a, alku) => alku + l.tarkoittaa);
    }));
    return t;
  }
  function sanatKentalle(mid, fid) {
    const m = menetelma(mid); const l = [];
    aktiiviset(mid).forEach((t) => (t.sanat || []).forEach((o) => { if (o.m === mid) { const f = kentta(m, o.k); if (f && f.id === fid) l.push(o.sana); } }));
    return l;
  }
  function komento(teksti) {
    const t = nrm(teksti).replace(/[.!,?]/g, "").trim();
    for (const x of taidot().filter((y) => y.paalla !== false)) for (const c of x.komennot || []) {
      const l = nrm(c.lause);
      if (t === l) return { toiminto: c.toiminto, loput: "" };
      if (t.endsWith(" " + l)) return { toiminto: c.toiminto, loput: String(teksti).trim().slice(0, -(c.lause.length)).trim() };
    }
    return null;
  }
  function raportille(kaytetyt) {
    return taidot().filter((t) => t.paalla !== false && t.raportille && (!(t.milloin.menetelmat || []).length || t.milloin.menetelmat.some((id) => kaytetyt.includes(id)))).map((t) => ({ taito: t.nimi, ohje: t.raportille }));
  }

  /* ---------- Opit ---------- */
  const opit = () => lue(K_OPIT, { hist: {}, sanat: {}, hylatyt: {}, ehdotukset: [], kaytto: {} });
  const tallennaOpit = (o) => kirjoita(K_OPIT, o);
  function mittari(nimi, lisays) { const m = lue(K_MITT, {}); m[nimi] = (m[nimi] || 0) + (lisays == null ? 1 : lisays); kirjoita(K_MITT, m); }
  const STOP = new Set(["ja", "on", "oli", "noin", "n", "mm", "cm", "m", "astetta", "aste", "prosenttia", "prosentti", "pa", "kpl", "se", "oli", "tässä", "kohdassa", "luku", "arvo", "mitattu", "mittaus", "lukema", "noin", "eli", "myös"]);
  function ehdota(o, e) {
    const avain = [e.tyyppi, e.m, e.k, e.v || "", e.sana || ""].join("|");
    if (o.hylatyt[avain] || o.ehdotukset.some((x) => x.avain === avain)) return;
    // jo käytössä?
    const t = omatOpit();
    if (e.tyyppi === "oletus" && t.oletukset.some((x) => x.m === e.m && nrm(x.k) === nrm(e.k))) return;
    if (e.tyyppi === "piilota" && t.alaKysy.some((x) => x.m === e.m && nrm(x.k) === nrm(e.k))) return;
    if (e.tyyppi === "muista" && t.muistutukset.some((x) => x.m === e.m && x.teksti === e.teksti)) return;
    if (e.tyyppi === "sana" && t.sanat.some((x) => x.m === e.m && nrm(x.k) === nrm(e.k) && nrm(x.sana) === nrm(e.sana))) return;
    o.ehdotukset.push(Object.assign({ id: uid(), avain, aika: Date.now() }, e));
  }
  /* Kutsutaan, kun kirjaus tallennetaan. info: { puuttuvat: [kentät], silti, kestoMs } */
  function kirjausTallennettu(e, info) {
    const m = menetelma(e.methodId); if (!m) return;
    const o = opit(), v = e.values || {}, auto = v.__auto || {}, mid = m.id;
    o.kaytto[mid] = { n: ((o.kaytto[mid] && o.kaytto[mid].n) || 0) + 1, viim: Date.now() };
    mittari("kirjauksia"); if (info && info.silti) mittari("tallennettu_puuttein"); if (info && info.kestoMs) mittari("kesto_ms", Math.min(info.kestoMs, 3600e3));
    const piil = info && info.piilotetut ? info.piilotetut : new Set();
    const arvot = {}, tyhjat = [];
    (m.fields || []).forEach((f) => {
      if (piil.has(f.id)) return;
      const x = v[f.id], tyhja = x == null || String(x).trim() === "" || (Array.isArray(x) && !x.length);
      if (f.type === "select" && !tyhja) arvot[f.id] = { v: String(x), taito: auto["k:" + f.id] === "taito" };
      if (tyhja && !(f.req || f.required)) tyhjat.push(f.id);
    });
    const h = (o.hist[mid] = (o.hist[mid] || []).concat([{ arvot, tyhjat, puuttuvat: ((info && info.puuttuvat) || []).map((f) => f.id) }]).slice(-8));
    // (a) sama valinta neljästi → oletus
    if (h.length >= 4) {
      const viim = h.slice(-4);
      Object.keys(viim[3].arvot).forEach((fid) => {
        const arvo = viim[3].arvot[fid].v;
        if (viim.every((x) => x.arvot[fid] && x.arvot[fid].v === arvo) && !viim.every((x) => x.arvot[fid].taito)) {
          const f = kentta(m, fid);
          ehdota(o, { tyyppi: "oletus", m: mid, k: kenttaNimi(f), v: arvo, teksti: m.name + ": valitsit ”" + arvo + "” kentässä " + kenttaNimi(f) + " neljässä peräkkäisessä kirjauksessa. Täytetäänkö se jatkossa valmiiksi?" });
        }
      });
    }
    // (b) sama kenttä tyhjänä kuudesti → piilotus
    if (h.length >= 6) {
      const viim = h.slice(-6);
      viim[5].tyhjat.forEach((fid) => {
        if (!viim.every((x) => x.tyhjat.includes(fid))) return;
        const f = kentta(m, fid); if (!f || f.type === "textarea") return;
        ehdota(o, { tyyppi: "piilota", m: mid, k: kenttaNimi(f), teksti: m.name + ": kenttä " + kenttaNimi(f) + " on jäänyt tyhjäksi kuudessa peräkkäisessä kirjauksessa. Piilotetaanko se? Piilotuksen voi perua Taidot ja opit -sivulla." });
      });
    }
    // (c) sama pakollinen tieto puuttunut kahdesti viidestä → muistutus kameraan
    const viim5 = h.slice(-5);
    ((info && info.puuttuvat) || []).forEach((f) => {
      if (viim5.filter((x) => x.puuttuvat.includes(f.id)).length >= 2)
        ehdota(o, { tyyppi: "muista", m: mid, k: kenttaNimi(f), teksti: "Muista kirjata: " + kenttaNimi(f), selitys: m.name + ": " + kenttaNimi(f) + " on jäänyt kahdesti puuttumaan tallennettaessa. Lisätäänkö muistutus kameraan ja kirjaukseen?" });
    });
    // (d) luku sanelussa sanan jälkeen, mutta kirjoitettu kenttään käsin → tunnistussana
    const sanelu = String(v.__sanelu || "").toLowerCase();
    if (sanelu) (m.fields || []).forEach((f) => {
      if (f.type !== "number" || v[f.id] == null || v[f.id] === "" || auto["k:" + f.id]) return;
      const luku = String(v[f.id]).replace(".", "[,.]");
      const mm = sanelu.match(new RegExp("([a-zåäö][a-zåäö-]{2,})\\s+(?:[a-zåäö]{1,3}\\s+)?" + luku + "(?![0-9])", "u"));
      if (!mm || STOP.has(mm[1])) return;
      const sana = mm[1];
      if (nrm(f.label).split(" ").some((w) => w.length > 3 && sana.startsWith(w.slice(0, Math.max(4, w.length - 2))))) return;
      const avain = mid + "|" + f.id + "|" + sana;
      o.sanat[avain] = (o.sanat[avain] || 0) + 1;
      if (o.sanat[avain] >= 2) ehdota(o, { tyyppi: "sana", m: mid, k: kenttaNimi(f), sana, teksti: m.name + ": sanelussa ”" + sana + " " + v[f.id] + "” tarkoitti kenttää " + kenttaNimi(f) + ", jonka täytit käsin. Tunnistetaanko sana jatkossa?" });
    });
    tallennaOpit(o);
  }
  function ehdotukset() { return opit().ehdotukset; }
  function hyvaksy(id) {
    const o = opit(), e = o.ehdotukset.find((x) => x.id === id); if (!e) return false;
    const t = omatOpit();
    if (e.tyyppi === "oletus") t.oletukset.push({ m: e.m, k: e.k, v: e.v });
    else if (e.tyyppi === "piilota") t.alaKysy.push({ m: e.m, k: e.k });
    else if (e.tyyppi === "muista") t.muistutukset.push({ m: e.m, teksti: e.teksti });
    else if (e.tyyppi === "sana") t.sanat.push({ m: e.m, k: e.k, sana: e.sana });
    paivitaTaito(t);
    o.ehdotukset = o.ehdotukset.filter((x) => x.id !== id);
    tallennaOpit(o); mittari("opit_hyvaksytty");
    return true;
  }
  function hylkaa(id) {
    const o = opit(), e = o.ehdotukset.find((x) => x.id === id); if (!e) return;
    o.hylatyt[e.avain] = Date.now();
    o.ehdotukset = o.ehdotukset.filter((x) => x.id !== id);
    tallennaOpit(o); mittari("opit_hylatty");
  }
  /* Usein käytetyt menetelmät eri kohteista: käyttökerrat painotettuna tuoreudella */
  function useinKaytetyt(n) {
    const k = opit().kaytto, nyt = Date.now();
    return Object.keys(k).filter((id) => menetelma(id)).map((id) => ({ id, p: k[id].n * Math.pow(0.5, (nyt - k[id].viim) / (30 * 864e5)) }))
      .sort((a, b) => b.p - a.p).slice(0, n || 5).map((x) => x.id);
  }
  /* Kehitystä varten: pelkät luvut, ei kohde- tai henkilötietoja */
  function yhteenveto() {
    const m = lue(K_MITT, {}), o = opit(), t = omatOpit();
    const r = ["Kenttälomake: käytön yhteenveto (" + new Date().toLocaleDateString("fi-FI") + ")",
      "Kirjauksia: " + (m.kirjauksia || 0) + (m.kirjauksia ? ", keskimäärin " + Math.round((m.kesto_ms || 0) / m.kirjauksia / 1000) + " s kirjaus" : ""),
      "Tallennettu puuttein: " + (m.tallennettu_puuttein || 0), "Kumotut kuvat: " + (m.kumotut_kuvat || 0), "Puhekomennot: " + (m.puhekomennot || 0),
      "Taitojen oletuksia käytetty: " + (m.oletuksia_kaytetty || 0),
      "Opit: hyväksytty " + (m.opit_hyvaksytty || 0) + ", hylätty " + (m.opit_hylatty || 0) + ", odottaa " + o.ehdotukset.length,
      "Omat opit: " + t.oletukset.length + " oletusta, " + t.alaKysy.length + " piilotettua kenttää, " + t.muistutukset.length + " muistutusta, " + t.sanat.length + " tunnistussanaa",
      "Menetelmien käyttö: " + Object.keys(o.kaytto).map((id) => id + " " + o.kaytto[id].n).join(", ")];
    return r.join("\n");
  }

  window.KLTaidot = {
    taidot, tallennaTaidot, paivitaTaito, poistaTaito, omatOpit, tarkista, kuvaa, aktiiviset, menetelmat, menetelma, kentta, tallennaMenetelmaTiivis,
    oletuksetUuteen, muistutukset, piilotettavat, kysyttavat, laajenna, sanatKentalle, komento, raportille,
    kirjausTallennettu, ehdotukset, hyvaksy, hylkaa, useinKaytetyt, mittari, yhteenveto, TOIMINNOT, OMAT
  };
})();
