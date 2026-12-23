/* =========================================================================
   kl-msiirto.js – menetelmien siirto laitteelta toiselle (Kenttälomake 2.8.2)

   Menetelmät tallentuvat vain laitteelle (ei pilveä). Vienti tallentaa ne
   JSON-tiedostoon, tuonti yhdistää tiedoston menetelmät tämän laitteen listaan:
   - tiedoston menetelmä korvaa saman tunnisteen tai saman nimisen menetelmän
     (Kenttälomakkeen oma versio voittaa Kirjurista lisätyn); jos korvattava on
     eri tunnisteella, sen tunniste säilyy, jotta vanhat kirjaukset aukeavat
   - tämän laitteen muut menetelmät (esim. Kirjurista lisätyt ilman vastinetta) säilyvät
   Tuonti hyväksyy myös aloitussivun Lomakepohjien varmuuskopion (kenttalomake.methods).
   ========================================================================= */
(function () {
  "use strict";
  const MUOTO = "kenttalomake-menetelmat";
  const norm = (s) => String(s || "").toLowerCase().normalize("NFC").replace(/\s+/g, " ").trim();
  const kirjurinIdt = () => (window.KL_KIRJURIN_MENETELMAT || []).map((m) => m.id);
  const kelpaa = (m) => m && typeof m === "object" && typeof m.id === "string" && m.id && Array.isArray(m.fields);

  function vie() {
    const data = { format: MUOTO, version: 1, exportedAt: new Date().toISOString(), methods: cloneMethods(METHODS) };
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "kenttalomake-menetelmat-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast(METHODS.length + " menetelmää tallennettu tiedostoon");
  }

  function lueMenetelmat(j) {
    if (Array.isArray(j)) return j;
    if (j && j.format === MUOTO && Array.isArray(j.methods)) return j.methods;
    if (j && j.kenttalomake && Array.isArray(j.kenttalomake.methods)) return j.kenttalomake.methods;   // lomakepohjien varmuuskopio
    return null;
  }

  /* Yhdistämissuunnitelma: mitä korvataan, mitä lisätään */
  function suunnitelma(tuodut) {
    const korvaa = [], lisaa = [], kaytetty = new Set();
    tuodut.forEach((m) => {
      let i = METHODS.findIndex((x, k) => !kaytetty.has(k) && x.id === m.id);
      if (i < 0) i = METHODS.findIndex((x, k) => !kaytetty.has(k) && norm(x.name) && norm(x.name) === norm(m.name));
      if (i >= 0) { kaytetty.add(i); korvaa.push({ i, m, vanha: METHODS[i] }); } else lisaa.push(m);
    });
    return { korvaa, lisaa, sailyy: METHODS.length - korvaa.length };
  }

  async function tuo() {
    const i = document.createElement("input"); i.type = "file"; i.accept = ".json,application/json";
    i.onchange = async () => {
      const f = i.files && i.files[0]; if (!f) return;
      let tuodut = null;
      try { tuodut = lueMenetelmat(JSON.parse(await f.text())); } catch (e) { tuodut = null; }
      if (!tuodut || !tuodut.length || !tuodut.every(kelpaa)) { toast("Tiedostossa ei ole Kenttälomakkeen menetelmiä."); return; }
      const s = suunnitelma(tuodut), kir = kirjurinIdt();
      const nimi = (x) => x.name || x.id;
      const korvattavat = s.korvaa.map((r) => nimi(r.m) + (kir.includes(r.vanha.id) && r.vanha.id !== r.m.id ? " (korvaa Kirjurin version)" : ""));
      const teksti = [
        s.korvaa.length ? "Korvataan tiedoston versiolla (" + s.korvaa.length + "): " + korvattavat.join(", ") + "." : "",
        s.lisaa.length ? "Lisätään uusina (" + s.lisaa.length + "): " + s.lisaa.map(nimi).join(", ") + "." : "",
        s.sailyy ? "Tämän laitteen muut " + s.sailyy + " menetelmää säilyvät ennallaan." : ""
      ].filter(Boolean).join("\n\n");
      if (!(await AppUI.confirm({ title: "Tuodaanko " + tuodut.length + " menetelmää?", text: teksti, ok: "Tuo menetelmät", cancel: "Peruuta" }))) return;
      s.korvaa.forEach((r) => {
        const uusi = cloneMethods([r.m])[0];
        if (r.vanha.id !== uusi.id) uusi.id = r.vanha.id;   // vanhat kirjaukset viittaavat tähän tunnisteeseen
        METHODS[r.i] = uusi;
      });
      s.lisaa.forEach((m) => { const u = cloneMethods([m])[0]; if (METHODS.some((x) => x.id === u.id)) u.id = u.id + "_" + Date.now().toString(36); METHODS.push(u); });
      // Kerran tuotua Kirjurin menetelmää ei lisätä uudelleen
      try {
        const jo = JSON.parse(localStorage.getItem("kl2.menetelmat.lisatty") || "[]");
        localStorage.setItem("kl2.menetelmat.lisatty", JSON.stringify(Array.from(new Set(jo.concat(kir)))));
      } catch (e) { /* ohita */ }
      await persistMethods();
      toast("Menetelmät tuotu: " + s.korvaa.length + " korvattu, " + s.lisaa.length + " lisätty");
      render();
    };
    i.click();
  }

  /* Menetelmät-sivun kortti */
  function kortti() {
    const c = el(`<div class="card"><h2>Menetelmien siirto</h2>
      <div class="hint">Vie menetelmät tiedostoon ja tuo tiedosto toisella laitteella. Tiedoston menetelmä korvaa saman nimisen menetelmän, muut säilyvät.</div>
      <div class="footer-row" style="margin-top:10px"><button type="button" class="btn btn-outline" data-vie>⬇ Vie menetelmät</button><button type="button" class="btn btn-outline" data-tuo>⬆ Tuo menetelmät</button></div></div>`);
    c.querySelector("[data-vie]").onclick = vie;
    c.querySelector("[data-tuo]").onclick = tuo;
    return c;
  }

  window.KLMSiirto = { vie, tuo, kortti, suunnitelma, lueMenetelmat };
})();
