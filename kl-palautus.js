/* =========================================================================
   kl-palautus.js – kohteen palautus raportointipaketista (K6.1, 16.12.2026)

   Raportointipaketin kansiossa kenttalomake/ on kohteen koko tila (kohde.json,
   pohjakuva ja tutkimussuunnitelma). Palautus tekee siitä uuden kohteen tähän
   puhelimeen: kirjaukset kuvineen, yleiskuvat, tilat, tarkistuslista,
   pohjakuvan merkinnät, lämpökuvaus ja muistiinpanot.
   Käytetään aloitussivulla (index.html): Asetukset ja ylläpito.
   ========================================================================= */
(function () {
  "use strict";
  const KEY = "kenttalomake_state";
  const STORE = "state";

  function avaaTietokanta(nimi) {
    return new Promise((ok, virhe) => {
      const r = indexedDB.open(nimi, 1);
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE); };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => virhe(r.error);
    });
  }
  async function kirjoita(nimi, arvot) {
    const db = await avaaTietokanta(nimi);
    await new Promise((ok, virhe) => {
      const tx = db.transaction(STORE, "readwrite");
      Object.keys(arvot).forEach((k) => tx.objectStore(STORE).put(arvot[k], k));
      tx.oncomplete = ok; tx.onerror = () => virhe(tx.error);
    });
    db.close();
  }
  const tyyppi = (polku) => (/\.png$/i.test(polku) ? "image/png" : /\.pdf$/i.test(polku) ? "application/pdf" : "image/jpeg");
  async function tiedosto(zip, polku) {
    if (!polku) return null;
    const f = zip.file(polku);
    if (!f) return null;
    const ab = await f.async("arraybuffer");
    return new Blob([ab], { type: tyyppi(polku) });
  }

  async function palauta(file) {
    if (!window.JSZip) throw new Error("Pakkauskirjasto puuttuu.");
    const zip = await JSZip.loadAsync(file);
    const kf = zip.file("kenttalomake/kohde.json");
    if (!kf) throw new Error("Paketissa ei ole varmuuskopiota. Kohteen voi palauttaa vain Kenttälomakkeen 2.1 tai uudemman raportointipaketista.");
    const k = JSON.parse(await kf.async("string"));
    if (k.muoto !== "kenttalomake-kohde") throw new Error("Tuntematon varmuuskopion muoto.");
    const puuttuvat = [];
    const entries = [];
    for (const e of k.entries || []) {
      const photos = [];
      for (const p of e.photos || []) {
        const blob = await tiedosto(zip, p.tiedosto);
        if (!blob) { puuttuvat.push(p.tiedosto); continue; }
        photos.push({ id: p.id, url: null, blob, path: null, caption: p.caption || "" });
      }
      entries.push({ id: e.id, author: e.author || "", methodId: e.methodId, values: e.values || {}, photos, marker: e.marker || null });
    }
    const kl = Object.assign({}, k.kl || {});
    const yk = [];
    for (const y of kl.yleiskuvat || []) {
      const blob = await tiedosto(zip, y.tiedosto);
      if (blob) yk.push({ id: y.id, blob, tilaId: y.tilaId || null, aika: y.aika || null }); else puuttuvat.push(y.tiedosto);
    }
    kl.yleiskuvat = yk;
    // Olosuhdeseurannan mittalaitteiden sijoittelukuvat (2.8)
    for (const x of kl.seuranta || []) {
      const kuvat = [];
      for (const kk of x.kuvat || []) { const blob = kk.tiedosto ? await tiedosto(zip, kk.tiedosto) : null; if (blob) kuvat.push({ id: kk.id, blob }); else if (kk.tiedosto) puuttuvat.push(kk.tiedosto); }
      x.kuvat = kuvat;
    }
    kl.alustettu = true; kl.muokkaus = false;
    const project = Object.assign({}, k.project || {}, { kl });
    const id = window.SubmissionSync && SubmissionSync.newId ? SubmissionSync.newId() : "local-" + Date.now() + "-" + Math.random().toString(36).slice(2, 10);
    const arvot = {};
    arvot[KEY] = {
      project, planMarkup: k.planMarkup || { shapes: [] }, markupSyncedSig: null,
      studyPlan: k.studyPlan || { items: [] }, studyPlanSyncedSig: null,
      entrySyncSig: {}, projectDirty: {}, entries, deletedEntryIds: [], entryOrderDirty: false,
      view: "project", editingEntry: null, editingIsNew: false
    };
    const pk = await tiedosto(zip, k.pohjakuva);
    if (pk) arvot["kenttalomake_floorplan_" + id] = pk;
    if (k.tutkimussuunnitelma) {
      const ts = await tiedosto(zip, k.tutkimussuunnitelma.tiedosto);
      if (ts) arvot["kenttalomake_researchplan_" + id] = { blob: ts, name: k.tutkimussuunnitelma.nimi || "tutkimussuunnitelma.pdf", path: null };
    }
    // Sama kohde voi olla jo tässä puhelimessa: erotetaan palautettu kopio nimellä
    let nimi = project.nimi || "Kohde";
    try { const olemassa = await window.SubmissionSync.listLocalDrafts(); if ((olemassa || []).some((d) => (d.title || "") === nimi)) nimi += " (palautettu)"; } catch (e) { /* ohita */ }
    project.nimi = nimi;
    await kirjoita("kenttasub_" + id.replace(/-/g, "") + "_db", arvot);
    await window.SubmissionSync.rememberLocalDraft({
      id, formKey: "kenttalomake", formLabel: "Kosteus- ja sisäilmatekninen kuntotutkimus", title: nimi,
      inspectorName: project.tutkija || "", meta: { kirjauksia: entries.length, viety: k.viety ? new Date(k.viety).toLocaleDateString("fi-FI") : null }
    });
    return { id, nimi, kirjauksia: entries.length, kuvia: entries.reduce((a, e) => a + e.photos.length, 0) + yk.length, puuttuvat };
  }

  function liita() {
    const b = document.getElementById("btnPalautaKohde"), f = document.getElementById("palautaKohdeFile");
    if (!b || !f) return;
    b.onclick = () => f.click();
    f.onchange = async () => {
      const file = f.files && f.files[0]; f.value = "";
      if (!file) return;
      b.disabled = true; const teksti = b.textContent; b.textContent = "Palautetaan…";
      try {
        const r = await palauta(file);
        const ok = await window.AppUI.confirm({
          title: "Kohde palautettu",
          text: "”" + r.nimi + "”: " + r.kirjauksia + " kirjausta ja " + r.kuvia + " kuvaa." + (r.puuttuvat.length ? " Paketista puuttui " + r.puuttuvat.length + " kuvaa." : "") + " Kohde näkyy kesken olevissa.",
          ok: "Avaa kohde", cancel: "Sulje"
        });
        if (typeof window.renderDrafts === "function") window.renderDrafts();
        if (ok) window.location.href = "kenttalomake.html?submission=" + encodeURIComponent(r.id);
      } catch (err) {
        console.error(err);
        window.AppUI.confirm({ title: "Palautus ei onnistunut", text: err.message || String(err), ok: "OK", cancel: "Sulje" });
      } finally { b.disabled = false; b.textContent = teksti; }
    };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", liita); else liita();
  window.KLPalautus = { palauta };
})();
