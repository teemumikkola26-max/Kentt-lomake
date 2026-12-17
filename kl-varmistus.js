/* =========================================================================
   kl-varmistus.js – tietojen säilyminen (K6.1, 16.12.2026)

   1. Pysyvä tallennus: selainta pyydetään olemaan poistamatta sovelluksen
      tietoja tilan vähetessä (navigator.storage.persist).
   2. Sivun päivitys (tai selaimen taustalla sulkema välilehti) palaa samaan
      näkymään: kamera ja kirjaus avautuvat kirjauksen tietoihin, joissa kuvat
      ja teksti näkyvät. Muistetaan välilehden ajan (sessionStorage), joten
      kohteen avaus aloitussivulta alkaa edelleen kohdesivulta.
   3. Kohteesta poistuttaessa muistutus, jos uusia kirjauksia, kuvia tai
      muistiinpanoja ei ole viety raportointipakettiin (Kirjurin K4.0).
   ========================================================================= */
(function () {
  "use strict";
  const T = () => window.KLT;
  const PALAUTETTAVAT = ["methodSelect", "muistio", "yleiskuvat", "pohjaMerk", "lampo", "seuranta", "seurantaLaite", "purku", "studyPlan", "methodsManage"];
  const avain = () => "kl2.nakyma." + (new URLSearchParams(location.search).get("submission") || (typeof SUBMISSION_ID !== "undefined" && SUBMISSION_ID) || "x");
  // Edellinen näkymä luetaan heti sivun latautuessa, ennen kuin ensimmäinen piirto korvaa sen
  let edellinen = null;
  try { edellinen = JSON.parse(sessionStorage.getItem(avain()) || "null"); } catch (e) { edellinen = null; }

  /* 1. Pysyvä tallennus */
  async function pysyva() {
    try {
      if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
    } catch (e) { /* ei tukea */ }
  }

  /* 2. Näkymän muistaminen ja palautus */
  function muista() {
    try {
      const v = view;
      if (v === "uusiKohde") return;
      const kirjaus = (v === "entryForm" || v === "kamera") && editingEntry ? editingEntry.id : null;
      const yk = v === "kamera" && window.KLNakymat && KLNakymat.kameraKirjaus && KLNakymat.kameraKirjaus.yk;
      sessionStorage.setItem(avain(), JSON.stringify({ view: yk ? "yleiskuvat" : v, kirjaus, aika: Date.now() }));
    } catch (e) { /* yksityinen tila tms. */ }
  }
  /* Palauttaa true, jos näkymä palautettiin. Kutsutaan loadStaten jälkeen. */
  function palauta() {
    const s = edellinen; edellinen = null;
    if (!s || !s.view || s.view === "project" || Date.now() - (s.aika || 0) > 12 * 3600e3) return false;
    let uusi = null;
    if (s.view === "entryForm" || s.view === "kamera") {
      if (editingEntry && editingIsNew && entries.indexOf(editingEntry) < 0) uusi = "entryForm";        // tallentamaton uusi kirjaus säilyi
      else if (s.kirjaus) {
        const e = entries.find((x) => x.id === s.kirjaus);
        if (e) { editingEntry = e; editingIsNew = false; uusi = "entryForm"; }
      }
    } else if (PALAUTETTAVAT.includes(s.view)) {
      if (s.view === "methodsManage" && typeof isAdminUser === "function" && !isAdminUser()) return false;
      uusi = s.view;
    }
    if (!uusi) return false;
    // Kamerassa kirjoitettu teksti, jota ei ehditty vahvistaa ennen päivitystä
    try {
      const kt = JSON.parse(sessionStorage.getItem("kl2.kesken.teksti") || "null");
      if (kt && editingEntry && kt.id === editingEntry.id && kt.t && T()) { T().tulkitse(editingEntry, kt.t); scheduleAutosave(); }
      sessionStorage.removeItem("kl2.kesken.teksti");
    } catch (e) { /* ohita */ }
    view = uusi;
    window.__klJalkiToast = uusi === "entryForm" ? "Kirjaus palautettiin. Kuvat ja tiedot ovat tallessa." : "Palattiin kohtaan, jossa olit.";
    return true;
  }

  /* 3. Vientimuistutus */
  function tunniste() {
    const k = T() ? T().d() : {};
    const kuvia = entries.reduce((a, e) => a + ((e.photos || []).length), 0);
    return [entries.length, kuvia, (k.yleiskuvat || []).length, (k.muistio || []).length, ((k.lampo || {}).pisteet || []).length, (k.seuranta || []).length].join(".");
  }
  function sisaltoa() { const k = T() ? T().d() : {}; return entries.length || (k.yleiskuvat || []).length || (k.muistio || []).length || ((k.lampo || {}).pisteet || []).length || (k.seuranta || []).length; }
  function viety() { const k = T().d(); return !!k.viety && k.vietyTunniste === tunniste(); }
  function merkitseViety() { const k = T().d(); k.vietyTunniste = tunniste(); }
  async function ennenPoistumista() {
    if (!T() || !sisaltoa() || viety()) return true;
    const ohitettu = "kl2.vientiohitettu." + avain();
    try { if (sessionStorage.getItem(ohitettu) === tunniste()) return true; } catch (e) { /* ohita */ }
    const k = T().d();
    const v = await AppUI.choose({
      title: k.viety ? "Uusia tietoja ei ole viety" : "Raportointipakettia ei ole viety",
      text: "Kirjaukset ja kuvat ovat vain tässä puhelimessa. Raportointipaketti toimii myös varmuuskopiona, josta kohteen voi palauttaa.",
      actions: [{ label: "Vie nyt", value: "vie", kind: "primary" }, { label: "Poistu viemättä", value: "pois" }, { label: "Peruuta", value: null }]
    });
    if (v === "vie") { const r = window.KLVienti ? await KLVienti.vie() : null; return !!r; }
    if (v === "pois") { try { sessionStorage.setItem(ohitettu, tunniste()); } catch (e) { /* ohita */ } return true; }
    return false;
  }
  // Yläpalkin paluunuoli kohdesivulla: muistutus ennen aloitussivulle siirtymistä
  document.addEventListener("click", async (ev) => {
    const b = ev.target.closest && ev.target.closest("#tbBack");
    if (!b || typeof view === "undefined" || view !== "project" || (window.AppUI && AppUI.isOpen())) return;
    if (!T() || !sisaltoa() || viety()) return;
    ev.stopImmediatePropagation(); ev.preventDefault();
    if (await ennenPoistumista()) { try { await autosave(true); } catch (e) { /* ohita */ } window.location.href = "index.html"; }
  }, true);

  pysyva();
  window.KLVarmistus = { muista, palauta, merkitseViety, viety, tunniste, ennenPoistumista };
})();
