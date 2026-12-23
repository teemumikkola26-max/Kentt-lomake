/* =========================================================================
   kl-tiedot.js – Kenttälomake 2: kohteen lisätiedot, menetelmät, raporttityypit,
   lähtötietopaketti ja tekstin tulkinta (K6, 15.12.2026)

   Lisätiedot tallentuvat kohteen tietoihin (project.kl), joten ne kulkevat
   tallennuksen mukana kuten muukin kohde:
     raportti, raporttiLahde      raporttityyppi (Kirjurin luettelo)
     muokkaus                     kohteen tiedot auki (uusi kohde tai Muokkaa)
     tilat [{id,tunnus,nimi,sivu,pos,alue}]   tilat pohjakuvan sivuilla
     kerrokset [{nimi,sivu}]      pohjakuvan sivujen nimet
     huomiot, aiemmat, kysyttavaa lähtötietopaketista
     ohitetut                     paketin epävarmat tiedot tarkistettaviksi
     muistio, yleiskuvat, lampo   muistiinpanot, yleiskuvat, LK-merkinnät
     seuranta                     olosuhdeseurannan mittalaitteet (kl-seuranta.js)
     viety                        raportointipaketin vientiaika
   Kirjauksen lisäarvot (entry.values):
     __tila (tilan id), __rakenne (vanha: tutkittu rakenne, ennen versiota 2.3), __auto (sanelusta täytetyt)
   ========================================================================= */
(function () {
  "use strict";

  function d() {
    const k = (project.kl = project.kl || {});
    ["tilat", "kerrokset", "huomiot", "aiemmat", "kysyttavaa", "ohitetut", "muistio", "yleiskuvat", "liitteet", "seuranta"].forEach((x) => { if (!Array.isArray(k[x])) k[x] = []; });
    if (!k.lampo || typeof k.lampo !== "object") k.lampo = { pisteet: [], olot: {} };
    if (!Array.isArray(k.lampo.pisteet)) k.lampo.pisteet = [];
    if (!k.lampo.olot) k.lampo.olot = {};
    return k;
  }
  const uid = (p) => (p || "") + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const norm = (s) => String(s || "").toLowerCase().normalize("NFC").replace(/\s+/g, " ").trim();
  const tunnusNorm = (s) => String(s || "").toUpperCase().replace(/\s+/g, "");

  /* ---------- Raporttityypit (Kirjurin luettelo) ---------- */
  const RAPORTIT = [
    { id: "katselmus", nimi: "Katselmusraportti" }, { id: "tutkimusseloste", nimi: "Tutkimusseloste" },
    { id: "kuntoarvio", nimi: "Kuntoarvio" }, { id: "asuntokauppa", nimi: "Asuntokaupan kuntotarkastus" },
    { id: "rh", nimi: "Rakenteiden kosteusmittaukset", menetelma: "rh" }, { id: "markatila", nimi: "Märkätilakartoitus" },
    { id: "kalvopaksuus", nimi: "Kalvopaksuusmittaus", menetelma: "kalvopaksuus" }, { id: "vetokoe", nimi: "Vetokokeet", menetelma: "vetokoe" },
    { id: "merkkiaine", nimi: "Merkkiainekokeet", menetelma: "merkkiaine" }, { id: "vss", nimi: "VSS-tarkastus", menetelma: "vss" },
    { id: "haittaaine", nimi: "Haitta-ainetutkimus", menetelma: "nayte" }
  ];
  function tunnistaRaportti(teksti) {
    const t = norm(teksti);
    if (!t) return null;
    const suora = RAPORTIT.find((r) => r.id === t || norm(r.nimi) === t);
    if (suora) return suora.id;
    const s = [["asuntokauppa", /asuntokaup|kuntotarkastu/], ["kuntoarvio", /kuntoarvi|\bpts\b/], ["vss", /väestönsuoj|\bvss\b/], ["kalvopaksuus", /kalvopaksu/],
      ["vetokoe", /vetoko|vetolujuu|tartuntaluju/], ["merkkiaine", /merkkiain/], ["markatila", /märkätilakartoit|märkätilatarkast/], ["rh", /kosteusmittau|rakennekostey|pinnoitettavuu/],
      ["katselmus", /katselmu/], ["tutkimusseloste", /kuntotutkimu|tutkimusselost|sisäilmatekni|kosteustekni/], ["haittaaine", /haitta-?aine|asbesti|pcb|pah-/]].find(([, re]) => re.test(t));
    return s ? s[0] : null;
  }
  const raporttiNimi = (id) => { const r = RAPORTIT.find((x) => x.id === id); return r ? r.nimi : ""; };

  /* ---------- Menetelmät: PBM:n oletukset + Kirjurista puuttuvat ---------- */
  const LISATTY = "kl2.menetelmat.lisatty";
  const OLETUKSET_PAIVITETTY = "kl2.oletukset.v29";
  const sormenjalki = (m) => { const s = JSON.stringify({ id: m.id, name: m.name, short: m.short, fields: m.fields }); let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
  const kirjurinVersio = (m) => (window.KL_KIRJURIN_MENETELMAT || []).find((k) => k.id === m.id) || null;
  const vanhaOletus = (m) => { const V = window.KL_VANHAT_OLETUKSET || {}; return !!V[m.id] && V[m.id] === sormenjalki(m); };
  const muokkaamatonKirjuri = (m) => { const k = kirjurinVersio(m); return !!k && sormenjalki(k) === sormenjalki(m); };
  let poistoEhdokkaat = [];

  /* Laitteella on aiemman version lista: muokkaamattomat vanhat oletukset vaihdetaan PBM:n menetelmiin,
     puuttuvat PBM:n menetelmät lisätään. Tutkijan itse muokkaamiin menetelmiin ei kosketa. (2.9) */
  function paivitaOletukset() {
    let tehty = null; try { tehty = localStorage.getItem(OLETUKSET_PAIVITETTY); } catch (e) { tehty = "1"; }
    if (tehty) return false;
    let tallessa = null; try { tallessa = localStorage.getItem(METHODS_STORAGE_KEY); } catch (e) { tallessa = null; }
    const merkitse = () => { try { localStorage.setItem(OLETUKSET_PAIVITETTY, "1"); } catch (e) { /* ohita */ } };
    if (!tallessa) { merkitse(); return false; }   // uusi laite: oletukset ovat jo PBM:n menetelmät
    const N = DEFAULT_METHODS.filter((m) => (window.KL_OLETUSMENETELMAT || []).some((x) => x.id === m.id));
    const nimet = new Set(N.map((m) => norm(m.name)));
    const automaattinen = (m) => vanhaOletus(m) || muokkaamatonKirjuri(m);
    let muutos = false;
    const lista = METHODS.slice();
    N.forEach((n) => {
      const i = lista.findIndex((m) => m.id === n.id);
      if (i >= 0) { if (vanhaOletus(lista[i])) { lista[i] = JSON.parse(JSON.stringify(n)); muutos = true; } return; }
      if (lista.some((m) => norm(m.name) === norm(n.name) && !automaattinen(m))) return;   // tutkijan oma samanniminen
      lista.push(JSON.parse(JSON.stringify(n))); muutos = true;
    });
    // PBM:n menetelmät ensin samassa järjestyksessä kuin oletuksissa
    const jarj = (m) => { const k = N.findIndex((n) => n.id === m.id); return k < 0 ? N.length : k; };
    const jarjestetty = lista.map((m, i) => [m, i]).sort((a, b) => jarj(a[0]) - jarj(b[0]) || a[1] - b[1]).map((x) => x[0]);
    if (jarjestetty.some((m, i) => m !== METHODS[i]) || jarjestetty.length !== METHODS.length) muutos = true;
    METHODS = jarjestetty;
    // Muokkaamattomat vanhat oletukset ja Kirjurin kaksoiskappaleet poistetaan, jos niitä ei ole käytetty (siivoaOletukset)
    poistoEhdokkaat = METHODS.filter((m) => !N.some((n) => n.id === m.id) && (vanhaOletus(m) || (muokkaamatonKirjuri(m) && nimet.has(norm(m.name))))).map((m) => m.id);
    if (muutos) { try { localStorage.setItem(METHODS_STORAGE_KEY, JSON.stringify(METHODS)); } catch (e) { /* ohita */ } }
    if (!poistoEhdokkaat.length) merkitse();
    return muutos;
  }
  async function siivoaOletukset() {
    if (!poistoEhdokkaat.length) return false;
    const ehd = poistoEhdokkaat; poistoEhdokkaat = [];
    let kaytetyt;
    try {
      if (!window.PaikallinenTallennus) throw new Error("ei tallennusta");
      const rivit = await window.PaikallinenTallennus.lueTaulu("submissions");
      kaytetyt = new Set();
      const lisaa = (lst) => (lst || []).forEach((e) => { if (e && e.methodId) kaytetyt.add(e.methodId); });
      rivit.forEach((r) => lisaa(r && r.data && r.data.entries));
      lisaa(typeof entries !== "undefined" ? entries : []);
      (typeof studyPlan !== "undefined" && studyPlan && studyPlan.items || []).forEach((it) => kaytetyt.add(it.method));
    } catch (e) { return false; }   // käyttöä ei voitu tarkistaa: ei poisteta mitään
    const pois = ehd.filter((id) => !kaytetyt.has(id));
    try { localStorage.setItem(OLETUKSET_PAIVITETTY, "1"); } catch (e) { /* ohita */ }
    if (!pois.length) return false;
    METHODS = METHODS.filter((m) => !pois.includes(m.id));
    try { localStorage.setItem(METHODS_STORAGE_KEY, JSON.stringify(METHODS)); } catch (e) { /* ohita */ }
    return true;
  }

  function taydennaMenetelmat() {
    paivitaOletukset();
    const lisa = window.KL_KIRJURIN_MENETELMAT || [];
    let jo = []; try { jo = JSON.parse(localStorage.getItem(LISATTY) || "[]"); } catch (e) { jo = []; }
    // Kenttälomakkeen oma saman niminen menetelmä voittaa: Kirjurin versiota ei lisätä sen rinnalle (2.8.2)
    const sama = (lst, m) => lst.some((x) => x.id === m.id || (norm(x.name) && norm(x.name) === norm(m.name)));
    lisa.forEach((m) => { if (!sama(DEFAULT_METHODS, m)) DEFAULT_METHODS.push(JSON.parse(JSON.stringify(m))); });
    const uudet = lisa.filter((m) => !jo.includes(m.id) && !sama(METHODS, m));
    if (uudet.length) {
      METHODS = METHODS.concat(JSON.parse(JSON.stringify(uudet)));
      try { localStorage.setItem(METHODS_STORAGE_KEY, JSON.stringify(METHODS)); } catch (e) { /* ohita */ }
    }
    // Kerran lisättyä ei lisätä uudelleen, vaikka tutkija poistaisi sen
    try { localStorage.setItem(LISATTY, JSON.stringify(Array.from(new Set(jo.concat(lisa.map((m) => m.id)))))); } catch (e) { /* ohita */ }
  }
  /* Kirjurin / lähtötietopaketin menetelmätunnus Kenttälomakkeen menetelmäksi: ensin tunnus, sitten nimi (2.9) */
  const NIMET = {
    muu: ["muu menetelmä", "muu"], iv: ["ilmamäärämittaus", "iv / painesuhdemittaus"], ilmamaara: ["ilmamäärämittaus"],
    vetokoe: ["vetokoe", "vetokokeet"], nayte: ["näytteenotto", "näyte"], pintakosteus: ["pintakosteuskartoitus", "pintakosteus kartoitus", "pintakosteuden mittaus"],
    paine: ["paine-eromittaus", "painesuhdemittaus", "iv / painesuhdemittaus"], markatila: ["märkätilakartoitus"], avaus: ["rakenneavaus"], aisti: ["aistinvarainen tarkastelu"],
    rh: ["rakenteen suht. kosteus (rh)", "rakenteen rh-mittaus"], merkkiaine: ["merkkiainekoe"]
  };
  const NAYTTONIMI = { paine: "Paine-eromittaus" };
  function ratkaise(id) {
    if (!id) return null;
    if (METHODS.some((m) => m.id === id)) return id;
    const n = NIMET[id] || [];
    const x = METHODS.find((m) => n.includes(norm(m.name)));
    return x ? x.id : null;
  }
  const muuId = () => ratkaise("muu");
  function menetelmaPaketista(mid, nimi) {
    // Olosuhdeseuranta on oma näkymänsä eikä tavallinen menetelmä (2.8)
    if (mid === "seuranta" || /olosuhdeseuran|olosuhdemittau|seurantamittau|pitkäaikaisseuran|olosuhteiden seuran/.test(norm(nimi || mid))) return "seuranta";
    const r = ratkaise(mid);
    if (r) return r;
    const n = norm(NAYTTONIMI[mid] || nimi || mid);
    const x = METHODS.find((m) => norm(m.name) === n || norm(m.short) === n || norm(m.name).startsWith(n));
    return x ? x.id : null;
  }
  const menetelma = (id) => METHODS.find((m) => m.id === id) || null;
  const sanasto = (id) => { const S = window.KL_SANASTO || {}; return S[id] || S[Object.keys(S).find((k) => ratkaise(k) === id)] || []; };

  /* ---------- Tilat ---------- */
  const tila = (id) => d().tilat.find((t) => t.id === id) || null;
  function tilaNimi(t) {
    if (!t) return "";
    const n = String(t.nimi || "").trim(), tu = String(t.tunnus || "").trim();
    return [tu, n && n.toLowerCase() !== tu.toLowerCase() && n.toLowerCase() !== ("tila " + tu).toLowerCase() ? n : ""].filter(Boolean).join(" ") || n;
  }
  function sisalla(alue, x, y) {
    let s = false;
    for (let i = 0, j = alue.length - 1; i < alue.length; j = i++) {
      const a = alue[i], b = alue[j];
      if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / ((b.y - a.y) || 1e-9) + a.x) s = !s;
    }
    return s;
  }
  /* Tila pohjakuvan kohdasta: alueen sisällä tai lähin tilan merkki (enintään 6 % sivun leveydestä) */
  function tilaKohdassa(sivu, x, y) {
    const l = d().tilat.filter((t) => (t.sivu || 1) === (sivu || 1));
    const a = l.find((t) => Array.isArray(t.alue) && t.alue.length > 2 && sisalla(t.alue, x, y));
    if (a) return a;
    let paras = null, pd = 0.06;
    l.forEach((t) => { if (!t.pos) return; const dd = Math.hypot(t.pos.x - x, (t.pos.y - y) * 0.75); if (dd < pd) { pd = dd; paras = t; } });
    return paras;
  }
  /* Tilatunnus tekstistä ("104", "104 Makuuhuone", "Makuuhuone"): olemassa oleva tai uusi tila */
  function tilaTekstista(txt, luo) {
    txt = String(txt || "").trim();
    if (!txt) return null;
    const n = norm(txt), tl = d().tilat;
    let t = tl.find((x) => norm(tilaNimi(x)) === n) || tl.find((x) => x.tunnus && tunnusNorm(x.tunnus) === tunnusNorm(txt.split(/\s+/)[0])) || tl.find((x) => !x.tunnus && norm(x.nimi) === n);
    if (t || !luo) return t || null;
    const m = txt.match(/^([A-ZÅÄÖa-zåäö]{0,4}\s?\d{1,4}[a-zA-Z]?)(?:\s+(.+))?$/);
    t = { id: uid("t"), tunnus: m ? tunnusNorm(m[1]) : "", nimi: m ? (m[2] ? m[2].charAt(0).toUpperCase() + m[2].slice(1) : "") : txt.charAt(0).toUpperCase() + txt.slice(1), sivu: null, pos: null, kasin: true };
    tl.push(t);
    return t;
  }

  /* ---------- Kirjauksen tunnus, tila ja tarkennus ---------- */
  function tunnusKentta(m) { return m ? (m.fields || []).find((f) => f.type !== "table" && f.type !== "textarea" && (/^(tunnus|nro|numero|piste|purkki)$/i.test(f.id) || /tunnus|numero\b|nro\b/i.test(f.label || ""))) : null; }
  function tunnus(e) { const f = tunnusKentta(menetelma(e.methodId)); const v = f && e.values ? e.values[f.id] : ""; return v ? String(v).trim() : ""; }
  /* Tutkittu rakenne on menetelmän oma kenttä, jos ylläpitäjä on lisännyt sellaisen
     (esim. "Tutkittu rakenne" tai "Rakenneosa"). Vanhoissa kirjauksissa arvo voi olla __rakenne. */
  const RAKENNE_KENTTA = /^(tutkittu rakenne|tutkittava rakenne|rakenneosa|rakenne|rakennusosa)$/i;
  function rakenneKentta(m) { return m ? (m.fields || []).find((f) => f.type !== "table" && (RAKENNE_KENTTA.test(String(f.label || "").replace(/\s*\(.*\)\s*$/, "").trim()) || RAKENNE_KENTTA.test(f.id))) : null; }
  function rakenne(e) { const v = e.values || {}, f = rakenneKentta(menetelma(e.methodId)); return (f && v[f.id] ? String(v[f.id]).trim() : "") || v.__rakenne || ""; }
  /* Menetelmän oma tilakenttä (esim. "Tilatunnus") täytetään Sijainti-kortin tilasta, eikä sitä näytetä lomakkeella kahteen kertaan */
  const TILA_KENTTA = /^(tila|tilatunnus|tilan tunnus|huone|huonetunnus|tila \/ huone|huone \/ tila)$/i;
  function tilaKentat(m) { return m ? (m.fields || []).filter((f) => f.type !== "table" && f.type !== "select" && (TILA_KENTTA.test(String(f.label || "").replace(/\s*\(.*\)\s*$/, "").trim()) || TILA_KENTTA.test(f.id))) : []; }
  function synkTila(e) {
    const v = e.values || (e.values = {}), t = tila(v.__tila);
    tilaKentat(menetelma(e.methodId)).forEach((f) => { if (t) v[f.id] = tilaNimi(t); });
  }
  function tarkennus(e) {
    const v = e.values || {};
    const m = menetelma(e.methodId), kentta = (re) => { const f = m && (m.fields || []).find((x) => re.test(String(x.label || "")) && v[x.id] != null && String(v[x.id]).trim() && typeof v[x.id] !== "object"); return f ? String(v[f.id]).trim() : ""; };
    if (e.methodId === ratkaise("nayte")) return [v.tyyppi, v.materiaali || kentta(/^materiaali/i)].filter(Boolean).join(", ");
    if (e.methodId === muuId()) return v.nimi || kentta(/menetelmän nimi/i) || rakenne(e);
    return rakenne(e);
  }
  function otsikko(e) {
    const m = menetelma(e.methodId), t = tila((e.values || {}).__tila);
    return [(m ? m.name : "Poistettu menetelmä") + (tunnus(e) ? " " + tunnus(e) : ""), t ? tilaNimi(t) : ""].filter(Boolean).join(" · ");
  }

  /* ---------- Tekstin tulkinta (sanelu tai kirjoitus) ---------- */
  const YKS = "(?:mm|millimetri\\w*|milli\\w*|cm|sentti\\w*|%|prosentti\\w*|astetta|aste\\w*|°|pa|pascal\\w*|paskal\\w*|h|tunti\\w*|tuntia|min|minuutti\\w*|ppm|kpl|m|metri\\w*|l\\/s|litraa|vrk|päivä\\w*)";
  const HUONE = /(huone|luokka|wc|pesuhuone|sauna|keittiö|eteinen|käytävä|varasto|aula|toimisto|olohuone|makuuhuone|kellari|tekninen|siivous|kph|ph|mh|oh|tila|porras|ullakko)/;
  function tilaTekstiin(teksti) {
    const t = " " + norm(teksti).replace(/[.,;:!?()]/g, " ") + " ";
    const tl = d().tilat;
    if (!tl.length) return null;
    // Tunnus luvun tai lyhenteen kanssa, ei mittayksikköä perässä
    const re = new RegExp("(?:^|\\s)([a-zåäö]{0,4}-?\\s?\\d{1,4}[a-z]?)(?=\\s)(?!\\s+" + YKS + "\\b)", "g");
    let m, ehdokkaat = [];
    while ((m = re.exec(t))) {
      const raaka = m[1].replace(/\s|-/g, "");
      const osuma = tl.find((x) => x.tunnus && tunnusNorm(x.tunnus) === tunnusNorm(raaka));
      if (osuma) { const ennen = t.slice(Math.max(0, m.index - 24), m.index); ehdokkaat.push({ t: osuma, p: HUONE.test(ennen) || norm(osuma.nimi) && ennen.includes(norm(osuma.nimi).slice(0, 5)) ? 2 : 1 }); }
    }
    if (ehdokkaat.length) return ehdokkaat.sort((a, b) => b.p - a.p)[0].t;
    // Pelkkä nimi, jos se on kohteessa yksiselitteinen ("keittiö")
    const nimet = tl.filter((x) => x.nimi && norm(x.nimi).length >= 4 && t.includes(" " + norm(x.nimi).slice(0, Math.max(4, norm(x.nimi).length - 2))));
    return nimet.length === 1 ? nimet[0] : null;
  }
  /* Tila, jota ei ole listalla (ei pohjakuvaa tai tila puuttuu siitä): luodaan käsin lisätyksi tilaksi,
     kun teksti sanoo sen selvästi: "tila 104 makuuhuone", "makuuhuone 104", "104 makuuhuone", "luokka 110". */
  const HUONESANAT = "(?:makuuhuone|olohuone|pesuhuone|kylpyhuone|työhuone|vierashuone|lastenhuone|huone|luokka|luokkahuone|keittiö|keittiössä|eteinen|käytävä|varasto|aula|toimisto|wc|sauna|kellari|ullakko|kodinhoitohuone|khh|kph|mh|oh|tekninen tila|siivouskomero|porrashuone|tuulikaappi|vaatehuone|kirjasto|ruokala|lepohuone|opettajainhuone)";
  function uusiTilaTekstista(teksti) {
    const t = " " + norm(teksti).replace(/[.,;:!?()]/g, " ") + " ";
    const NRO = "([a-zåäö]{0,3}\\d{1,4}[a-z]?)";
    const eiYks = "(?!\\s+" + YKS + "\\b)";
    const kuviot = [
      new RegExp("\\s(?:tila|tilassa|tilasta|huoneessa|huoneesta)\\s+" + NRO + eiYks + "(?:\\s+(" + HUONESANAT + "))?(?=\\s)"),
      new RegExp("\\s(" + HUONESANAT + ")\\s+" + NRO + eiYks + "(?=\\s)"),
      new RegExp("\\s" + NRO + "\\s+(" + HUONESANAT + ")(?=\\s)")
    ];
    for (let i = 0; i < kuviot.length; i++) {
      const m = t.match(kuviot[i]); if (!m) continue;
      const nro = i === 1 ? m[2] : m[1], nimi = i === 1 ? m[1] : (m[2] || "");
      if (!/\d/.test(nro)) continue;
      return tilaTekstista((nro.toUpperCase() + " " + nimi).trim(), true);
    }
    return null;
  }
  const RAKENTEET = [[/ulkosein/, "Ulkoseinä"], [/välisein/, "Väliseinä"], [/alapohj|lattia/, "Alapohja / lattia"], [/yläpohj|katto|kattoon|katossa/, "Yläpohja / katto"],
    [/välipohj/, "Välipohja"], [/ikkun|ovi\b|oven|karmi/, "Ikkuna / ovi"], [/liittym|nurkka/, "Liittymä"], [/ilmanvaihto|iv-kone|kanava/, "IV / tekniikka"]];
  function rakenneTekstiin(teksti) { const t = norm(teksti); const r = RAKENTEET.find(([re]) => re.test(t)); return r ? r[1] : null; }

  /* Tekstikenttä, johon saneltu teksti kirjoitetaan: menetelmän havaintokenttä tai Lisähuomiot */
  function tekstikentta(m) {
    const f = m && (m.fields || []).find((x) => x.type === "textarea" && /havain|kuvaus/i.test((x.label || "") + " " + x.id));
    return f ? f.id : "huomiot";
  }
  /* Tulkinta kirjaukseen. Palauttaa luettelon tunnistetuista tiedoista. */
  const YKS_RE = { "mm": "(?:mm|millimetri[äa]?|milli[äa]?)", "%": "(?:%|prosentti[a]?)", "°C": "(?:°c|°|astetta|aste)", "Pa": "(?:pa|pascali[a]?|paskali[a]?)", "l/s": "(?:l\\/s|litraa sekunnissa)" };
  function tulkitse(e, uusiTeksti, kirjoitaTekstiin) {
    e.values = e.values || {};
    const v = e.values, m = menetelma(e.methodId);
    const tunnistettu = [];
    if (uusiTeksti && kirjoitaTekstiin !== false) {
      const k = tekstikentta(m), ed = String(v[k] || "").replace(/\s+$/, "");
      v[k] = ed ? ed + (/[.!?]$/.test(ed) ? " " : ". ") + uusiTeksti : uusiTeksti;
    }
    v.__sanelu = uusiTeksti ? [v.__sanelu, uusiTeksti].filter(Boolean).join(". ") : (v.__sanelu || "");
    // Taitojen lyhenteet laajennetaan vain tulkintaa varten; kirjoitettu teksti säilyy sellaisenaan
    const laaj = (x) => (window.KLTaidot ? KLTaidot.laajenna(x) : x);
    const teksti = laaj([v.__sanelu, v[tekstikentta(m)]].filter(Boolean).join(". "));
    v.__auto = v.__auto || {};
    // Tila: vain jos tutkija ei ole valinnut sitä itse
    if (!v.__tila || v.__auto.tila) {
      const t = tilaTekstiin(teksti) || uusiTilaTekstista(laaj(uusiTeksti || "") || teksti);
      if (t && t.id !== v.__tila) { v.__tila = t.id; v.__auto.tila = "sanelu"; tunnistettu.push(tilaNimi(t)); }
    }
    // Kentät Kirjurin kenttätäytöllä (avainsanat ja yksiköt kentän nimestä)
    if (window.FieldFill && m) {
      // Luku ja yksikkö ennen avainsanaa ("30 mm syvyydellä") ennen Kirjurin täyttöä, joka hakee lukua sanan jälkeen
      const km = window.M && M.menetelma(e.methodId), esi = [];
      (km ? km.kentat : []).forEach((f) => {
        if (f.t !== "num" || !f.u || !f.sanat || !YKS_RE[f.u]) return;
        if (v[f.k] != null && v[f.k] !== "" && v.__auto["k:" + f.k] !== "sanelu") return;
        const pieni = teksti.toLowerCase();
        for (const w of f.sanat) {
          const re = new RegExp("(-?\\d+(?:[,.]\\d+)?)\\s?" + YKS_RE[f.u] + "\\s+(?:[a-zåäö]+\\s+)?" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[a-zåäö]*", "u");
          const mm = pieni.match(re);
          if (mm) { const uusi = mm[1].replace(",", "."); if (v[f.k] !== uusi) tunnistettu.push(f.l + " " + mm[1] + " " + f.u); v[f.k] = uusi; v.__auto["k:" + f.k] = "esi"; esi.push(f.k); break; }
        }
      });
      const h = { id: e.id, menetelma: e.methodId, kentat: {}, sanelu: teksti, auto: v.__auto, sijainti: { tilaId: v.__tila || null } };
      (m.fields || []).forEach((f) => {
        const x = v[f.id];
        if (x == null || x === "") return;
        h.kentat[f.id] = f.type === "number" ? String(x).replace(".", ",") : (Array.isArray(x) ? x.map((r) => Object.assign({}, r, Object.fromEntries((f.columns || []).filter((c) => c.type === "number" && r[c.id] != null).map((c) => [c.id, String(r[c.id]).replace(".", ",")])))) : x);
      });
      let muutokset = [];
      try { muutokset = FieldFill.apply(h) || []; } catch (err) { console.warn("Tulkinta", err); }
      (m.fields || []).forEach((f) => {
        const uusi = h.kentat[f.id];
        if (uusi === undefined) return;
        if (f.type === "number") { const n = String(uusi).replace(",", "."); if (String(v[f.id] == null ? "" : v[f.id]) !== n) v[f.id] = n; }
        else if (f.type === "table") {
          v[f.id] = (Array.isArray(uusi) ? uusi : []).map((r) => {
            const o = Object.assign({}, r);
            (f.columns || []).forEach((c) => { if (c.type === "number" && o[c.id] != null && o[c.id] !== "") o[c.id] = String(o[c.id]).replace(",", "."); });
            return o;
          });
        }
        else if (v[f.id] !== uusi) v[f.id] = uusi;
      });
      v.__auto = h.auto;
      esi.forEach((k) => { if (v.__auto["k:" + k] === "esi") v.__auto["k:" + k] = "sanelu"; });
      muutokset.filter((c) => c.kentta === "kenttä" || c.kentta === "taulukko").forEach((c) => tunnistettu.push(String(c.arvo).replace(/:\s*/, " ")));
    }
    return tunnistettu;
  }

  /* ---------- Lähtötietopaketti (kuva-sanelu-lahtotiedot/1) ---------- */
  const MUOTO = "kuva-sanelu-lahtotiedot";
  const arvo = (x) => (x && typeof x === "object" && "arvo" in x ? x.arvo : x);
  const varma = (x) => !(x && typeof x === "object" && x.varmuus === "epävarma");
  const lahde = (x) => (x && typeof x === "object" && x.lahde ? [x.lahde.tiedosto, x.lahde.sivu ? "s. " + x.lahde.sivu : "", x.lahde.ote ? "”" + x.lahde.ote + "”" : ""].filter(Boolean).join(" · ") : "");

  async function lueZip(f) {
    if (!/\.zip$/i.test(f.name) && !/zip/.test(f.type || "")) return { j: JSON.parse(await f.text()), tiedostot: [] };
    const zip = await JSZip.loadAsync(f);
    const kaikki = Object.values(zip.files).filter((x) => !x.dir && !/(^|\/)(__MACOSX|\.)/.test(x.name));
    let j = null;
    for (const x of kaikki.filter((y) => /\.json$/i.test(y.name)).sort((a, b) => (/paketti/i.test(b.name) ? 1 : 0) - (/paketti/i.test(a.name) ? 1 : 0))) {
      const t = await x.async("string");
      if (t.indexOf(MUOTO) >= 0) { j = JSON.parse(t); break; }
    }
    if (!j) throw new Error("ZIP-tiedostosta ei löytynyt lähtötietopakettia (paketti.json)");
    const TYYPIT = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
    const tiedostot = [];
    for (const x of kaikki) {
      const ext = (x.name.split(".").pop() || "").toLowerCase();
      if (TYYPIT[ext]) tiedostot.push(new File([await x.async("blob")], x.name.split("/").pop(), { type: TYYPIT[ext] }));
    }
    return { j, tiedostot };
  }
  const samaNimi = (a, b) => { const x = norm(String(a).replace(/\.[a-z0-9]+$/i, "")), y = norm(String(b).replace(/\.[a-z0-9]+$/i, "")); return x && y && (x === y || x.endsWith(y) || y.endsWith(x)); };

  /* Pohjakuvat yhdeksi PDF:ksi: kerros = sivu (Kenttälomakkeen pohjakuva on yksi PDF) */
  async function pohjakuvaPdf(kerrokset, tiedostot) {
    if (!window.PDFLib) return null;
    const doc = await PDFLib.PDFDocument.create();
    const sivut = [];
    for (const e of kerrokset) {
      const pk = e.pohjakuva || {};
      const f = pk.tiedosto && tiedostot.find((x) => samaNimi(x.name, pk.tiedosto));
      if (!f) continue;
      try {
        if (/pdf/.test(f.type)) {
          const src = await PDFLib.PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
          const [p] = await doc.copyPages(src, [Math.max(0, (parseInt(pk.sivu, 10) || 1) - 1)]);
          doc.addPage(p);
        } else {
          const bytes = await f.arrayBuffer();
          const img = /png/.test(f.type) ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
          const w = 842, h = Math.round(842 * img.height / img.width);
          doc.addPage([w, h]).drawImage(img, { x: 0, y: 0, width: w, height: h });
        }
        sivut.push(e);
      } catch (err) { console.warn("Pohjakuva", pk.tiedosto, err); }
    }
    if (!sivut.length) return null;
    const bytes = await doc.save();
    return { blob: new Blob([bytes], { type: "application/pdf" }), sivut };
  }

  /* Tuonti: varmat tiedot suoraan kohteen tietoihin, epävarmat tarkistettaviksi. */
  async function tuoPaketti(f) {
    const { j, tiedostot } = await lueZip(f);
    if (!j || j.muoto !== MUOTO) throw new Error("Tiedosto ei ole lähtötietopaketti");
    const k = d(), ohitetut = [];
    const ohita = (ryhma, otsikko, huom, raaka) => ohitetut.push({ id: uid("po"), ryhma, otsikko, huom: huom || "", raaka: raaka || null });
    const kt = j.kohde || {};
    [["nimi", "Kohteen nimi"], ["osoite", "Osoite"]].forEach(([kk, nimi]) => {
      const a = String(arvo(kt[kk]) || "").trim();
      if (!a) return;
      if (varma(kt[kk]) && (!project[kk] || k.nimiTilapainen)) project[kk] = a;
      else if (a !== project[kk]) ohita("Kohde", nimi + ": " + a, varma(kt[kk]) ? "Nykyinen: " + project[kk] : "Paketissa epävarma · " + lahde(kt[kk]), { t: "kohde", k: kk, arvo: a });
    });
    // Raporttityyppi
    const r = j.raportti, ra = r ? tunnistaRaportti(arvo(r)) : null;
    if (ra && varma(r) && !k.raportti) { k.raportti = ra; k.raporttiLahde = lahde(r) || "lähtötietopaketti"; }
    else if (ra && ra !== k.raportti) ohita("Raporttityyppi", raporttiNimi(ra), (varma(r) ? "" : "Paketissa epävarma. ") + lahde(r), { t: "raportti", id: ra, lahde: lahde(r) });
    // Tutkimussuunnitelma tarkistuslistaksi
    (j.suunnitelma || []).forEach((p) => {
      const mid = menetelmaPaketista(p.menetelma, NAYTTONIMI[p.menetelma] || p.menetelma) || muuId() || "muu";
      const vaihe = parseInt(p.vaihe, 10) || 1;
      const kuvaus = [String(p.kuvaus || "").trim(), String(p.tila || "").trim()].filter(Boolean).join(", ");
      const nimi = mid === muuId() && p.menetelma !== mid && !NIMET.muu.includes(norm(p.menetelma)) ? String(NAYTTONIMI[p.menetelma] || p.menetelma || "Muu") : studyMethodName(mid);
      const section = vaihe > 1 ? "Vaihe " + vaihe + ", tarvittaessa" + (p.ehto ? " (" + p.ehto + ")" : "") : "Tutkimussuunnitelma";
      const lisaa = (method, text, target) => {
        if (studyPlan.items.some((it) => it.method === method && norm(it.text) === norm(text))) return;
        const ni = { id: "sp" + Date.now() + Math.random().toString(36).slice(2, 6), section, method, text, target: Math.max(1, target || 1), done: false, skip: false, reason: "", lahde: "paketti" };
        touchStudyItem(ni); studyPlan.items.push(ni);
      };
      lisaa(mid, kuvaus ? nimi + ", " + kuvaus : nimi, parseInt(p.maara, 10) || 1);
      if (mid === ratkaise("avaus") && parseInt(p.naytteet, 10) > 0 && ratkaise("nayte")) lisaa(ratkaise("nayte"), studyMethodName(ratkaise("nayte")) + ", avauksista" + (kuvaus ? ": " + kuvaus : ""), parseInt(p.naytteet, 10));
    });
    // Kerrokset, tilat ja pohjakuvat
    const kerrokset = (j.kerrokset || []).filter((e) => String(arvo(e.nimi) || "").trim());
    const pdf = kerrokset.some((e) => e.pohjakuva && e.pohjakuva.tiedosto) ? await pohjakuvaPdf(kerrokset, tiedostot) : null;
    kerrokset.forEach((e) => {
      const nimi = String(arvo(e.nimi)).trim();
      const sivu = pdf ? pdf.sivut.indexOf(e) + 1 || null : null;
      if (sivu && !k.kerrokset.some((x) => x.sivu === sivu)) k.kerrokset.push({ nimi, sivu });
      (e.tilat || []).forEach((t) => {
        const tu = tunnusNorm(t.tunnus), ni = String(t.nimi || "").trim();
        if (!tu && !ni) return;
        if (k.tilat.some((x) => x.sivu === sivu && tunnusNorm(x.tunnus) === tu && norm(x.nimi) === norm(ni))) return;
        const s = t.sijainti || t.pos;
        const pos = sivu && s && Number(s.x) >= 0 && Number(s.x) <= 1 && Number(s.y) >= 0 && Number(s.y) <= 1 ? { x: Number(s.x), y: Number(s.y) } : null;
        const alue = sivu && Array.isArray(t.alue) && t.alue.length > 2 ? t.alue.map((q) => Array.isArray(q) ? { x: +q[0], y: +q[1] } : { x: +q.x, y: +q.y }) : null;
        k.tilat.push({ id: uid("t"), tunnus: tu, nimi: ni, sivu, kerros: nimi, pos, alue: alue && alue.every((q) => q.x >= 0 && q.x <= 1 && q.y >= 0 && q.y <= 1) ? alue : null, arvio: !!(s && s.varmuus === "arvio") });
      });
    });
    if (pdf) await saveFloorPlan(new File([pdf.blob], "pohjakuva.pdf", { type: "application/pdf" }));
    // Huomiot, aiemmat tutkimukset ja katselmuksen kysymykset
    (j.huomiot || []).forEach((h) => { const t = String(arvo(h.teksti != null ? h.teksti : h) || "").trim(); if (t && !k.huomiot.some((x) => x.teksti === t)) k.huomiot.push({ teksti: t, lahde: lahde(h) }); });
    (j.aiemmat || []).forEach((a) => { const t = String(arvo(a.teksti) || "").trim(); if (t) k.aiemmat.push({ raportti: arvo(a.raportti) || "", pvm: arvo(a.pvm) || "", aihe: arvo(a.aihe) || "", teksti: t, tilat: a.tilat || a.tunnukset || [] }); });
    const ks = j.katselmus || {};
    ["kysymykset", "kierros", "aineistopyynnot"].forEach((laji) => (ks[laji] || []).forEach((x) => { const t = String(arvo(x.teksti) || "").trim(); if (t) k.kysyttavaa.push({ laji, teksti: t, tunnukset: x.tilat || x.tunnukset || [] }); }));
    k.lahtotiedostot = (j.tiedostot || []).map((t) => ({ nimi: t.nimi, laji: t.laji || "", kuvaus: t.kuvaus || "" }));
    (j.puuttuu || []).forEach((p) => ohita("Ei löytynyt aineistosta", String(p)));
    k.ohitetut = (k.ohitetut || []).concat(ohitetut).slice(0, 60);
    k.pakettiTuotu = new Date().toISOString();
    delete k.nimiTilapainen;
    projectDirty.nimi = true;
    await autosave(true);
    return { ohitetut: ohitetut.length, kohtia: (j.suunnitelma || []).length, tiloja: k.tilat.length, pohjakuva: !!pdf };
  }
  function otaKayttoon(o) {
    const k = d(), r = o && o.raaka;
    if (!r) return false;
    if (r.t === "kohde") project[r.k] = r.arvo;
    else if (r.t === "raportti") { k.raportti = r.id; k.raporttiLahde = r.lahde || "lähtötietopaketti"; }
    k.ohitetut = k.ohitetut.filter((x) => x.id !== o.id);
    return true;
  }

  window.KLT = { d, uid, norm, RAPORTIT, raporttiNimi, tunnistaRaportti, taydennaMenetelmat, siivoaOletukset, ratkaise, muuId, menetelma, menetelmaPaketista, sanasto,
    tila, tilaNimi, tilaKohdassa, tilaTekstista, tilaTekstiin, rakenneTekstiin, sisalla, tunnus, tunnusKentta, tarkennus, otsikko, rakenne, rakenneKentta, tilaKentat, synkTila,
    tulkitse, tekstikentta, tuoPaketti, otaKayttoon, RAKENNEOSAT: ["Ulkoseinä", "Väliseinä", "Alapohja / lattia", "Yläpohja / katto", "Välipohja", "Ikkuna / ovi", "Märkätila", "Liittymä", "IV / tekniikka", "Muu"] };
})();
