/* =========================================================================
   kl-nakymat.js – Kenttälomake 2:n näkymät (K6, Teemu 15.12.2026)

   Alkuperäisen Kenttälomakkeen näkymät pysyvät, mutta
   - uusi kohde: ensin lähtötietopaketti (uusiKohde), sitten kohteen tiedot auki:
     raporttityyppi, perustiedot, tarkistuslista ja liitteet
   - kohdesivu: pohjakuva tiloineen (tilan napautus aloittaa kirjauksen siihen
     kohtaan, Piirrä ja merkitse), tehdyt kirjaukset (menetelmä, tunnus ja tila,
     alla tarkennus), Purku ja raportti, Lisää toimintoja, alapalkissa
     Muistiinpanot ja Uusi kirjaus
   - Valitse menetelmä: Yleiskuva, suunnitelman menetelmät ja haku
   - kamera (kl-kamera.js) menetelmän valinnan jälkeen
   - kirjauksen tiedot: sijainti pohjakuvasta ja tilatunnus Osion tilalla,
     valokuvat pikkukuvina, Sijainti pohjakuvalla -kortti pois
   - muistiinpanot, yleiskuvat, pohjakuvan merkinnät, lämpökuvaus, purku
   Asennus: KL_asenna() käynnistyksessä (ennen tietojen lukemista).
   ========================================================================= */
(function () {
  "use strict";
  const T = () => window.KLT;
  const esc = (s) => escapeHtml(s == null ? "" : String(s));
  const ALK = {};
  const UUDET = ["project", "uusiKohde", "methodSelect", "kamera", "entryForm", "muistio", "yleiskuvat", "pohjaMerk", "lampo", "seuranta", "seurantaLaite", "purku"];
  let esivalinta = {};          // uuden kirjauksen tila, kohta pohjakuvassa ja suunnitelman kohta
  let kameraKirjaus = null;      // { entry, uusi, yk }
  let seuraavaksiValinta = null; // Tallenna + uusi: tila seuraavaan kirjaukseen
  let naytaKaikki = false;

  /* ---------- Asennus ---------- */
  function asenna() {
    T().taydennaMenetelmat();
    // Käyttämättömät vanhat oletukset ja Kirjurin kaksoiskappaleet pois (2.9)
    T().siivoaOletukset().then((ch) => { if (ch && ["methodsManage", "methodSelect", "project"].includes(view)) render(); }).catch(() => {});
    ALK.renderView = _renderView; ALK.navBack = navBack; ALK.loadState = loadState; ALK.startEntryForPlanItem = startEntryForPlanItem;
    ALK.saveEntryForm = saveEntryForm;
    _renderView = renderView;
    navBack = takaisin;
    loadState = async function () {
      await ALK.loadState();
      if (editingEntry && editingIsNew && entries.includes(editingEntry)) editingIsNew = false;   // tallennettu kirjaus ei ole uusi
      const k = T().d();
      if (!project.nimi && !entries.length && !k.alustettu && !floorPlanBlob) {
        k.muokkaus = true; k.alustettu = true;
        view = "uusiKohde";
        render();
      } else if (window.KLVarmistus && KLVarmistus.palauta()) render();
    };
    startEntryForPlanItem = async function (it) { aloitaKohdasta(it); };
    commonFieldsFor = function () { return []; };
    ALK.fillTutkijaSelect = fillTutkijaSelect;
    fillTutkijaSelect = function (sel) { ALK.fillTutkijaSelect(sel); if (sel) lisaaUusiTutkija(sel); };
    exportWord = function () { view = "purku"; render(); };
    // Lämpökuvaus ja olosuhdeseuranta omina näkyminään (2.8): suunnitelman kohta lasketaan LK-merkinnöistä ja mittalaitteista
    ALK.studyItemCount = studyItemCount; ALK.studyMethodName = studyMethodName;
    studyItemCount = function (it) {
      if (it && it.method === "lampokuvaus") return T().d().lampo.pisteet.length;
      if (it && it.method === "seuranta") return window.KLSeuranta ? KLSeuranta.maara() : 0;
      return ALK.studyItemCount(it);
    };
    studyMethodName = function (id) { return id === "seuranta" ? "Olosuhdeseuranta" : ALK.studyMethodName(id); };
    // Menetelmät-sivulle menetelmien vienti ja tuonti laitteelta toiselle (2.8.2)
    ALK.renderMethodsManageCard = renderMethodsManageCard;
    renderMethodsManageCard = function () {
      const w = document.createElement("div");
      w.appendChild(ALK.renderMethodsManageCard());
      if (window.KLMSiirto) w.appendChild(KLMSiirto.kortti());
      return w;
    };
    renderEntriesCard = kirjauksetKortti;
    renderAttachmentsCard = liitteetKortti;
    if (window.KLTaidot) KLTaidot.tallennaMenetelmaTiivis();
    ALK.exportFloorPlanPdf = exportFloorPlanPdf;
    exportFloorPlanPdf = pohjaPdf;
    ALK.renderFloorPlanCard = renderFloorPlanCard;
    renderFloorPlanCard = function () {
      const c = ALK.renderFloorPlanCard.apply(this, arguments);
      if (c && floorPlanBlob) {
        const b = el('<button type="button" class="btn btn-outline btn-block kl-kaanna" style="margin-top:8px">↻ Käännä pohjakuvaa</button>');
        b.onclick = () => kaantoValikko(floorPlanPreviewPage || 1);
        c.appendChild(b);
      }
      if (c && !floorPlanBlob && window.KLPohjaKuvasta) {
        const n = KLPohjaKuvasta.napit(); n.style.marginTop = "8px"; c.appendChild(n);
      }
      return c;
    };
  }
  window.KL_asenna = asenna;

  /* ---------- Reititys ---------- */
  function renderView() {
    if (window.KLVarmistus) KLVarmistus.muista();
    if (window.KLTaidot && view === "project") KLTaidot.tallennaMenetelmaTiivis();
    if (window.__klJalkiToast) { const t = window.__klJalkiToast; window.__klJalkiToast = null; setTimeout(() => toast(t), 250); }
    if (!UUDET.includes(view)) {
      document.body.classList.remove("klc-auki", "kl-alapalkki-on");
      if (view === "methodsManage") { ALK.renderView(); topBack = { fn: () => { view = "project"; render(); }, label: "Takaisin kohteeseen" }; return; }
      return ALK.renderView();
    }
    stopDictation();
    const app = document.getElementById("app"), footer = document.getElementById("footer"), title = document.getElementById("topTitle");
    app.innerHTML = ""; footer.innerHTML = "";
    document.body.classList.toggle("klc-auki", view === "kamera");
    document.body.classList.toggle("kl-alapalkki-on", view === "project" && !T().d().muokkaus);
    if (view === "project") return kohdesivu(app, footer, title);
    if (view === "uusiKohde") return uusiKohde(app, footer, title);
    if (view === "methodSelect") return valinta(app, footer, title);
    if (view === "kamera") return window.KLKamera ? KLKamera.nakyma(app, kameraKirjaus) : (view = "entryForm", render());
    if (view === "entryForm") return lomake(app, footer, title);
    if (view === "muistio") return muistio(app, footer, title);
    if (view === "yleiskuvat") return yleiskuvat(app, footer, title);
    if (view === "pohjaMerk") return pohjaMerkinnat(app, footer, title);
    if (view === "lampo") return window.KLLampo ? KLLampo.nakyma(app, footer, title) : null;
    if (view === "seuranta") return window.KLSeuranta ? KLSeuranta.lista(app, footer, title) : null;
    if (view === "seurantaLaite") return window.KLSeuranta ? KLSeuranta.laite(app, footer, title) : null;
    if (view === "purku") return purku(app, footer, title);
  }
  async function takaisin() {
    if (view === "kamera") { if (window.KLKamera) await KLKamera.sulje(true); return; }
    if (view === "seurantaLaite") { view = "seuranta"; render(); return; }
    if (["methodSelect", "muistio", "yleiskuvat", "pohjaMerk", "lampo", "seuranta", "purku"].includes(view)) { view = "project"; render(); return; }
    if (view === "methodsManage") { view = "project"; render(); return; }
    if (view === "uusiKohde") { window.location.href = "index.html"; return; }
    return ALK.navBack();
  }
  const tausta = (fn, label) => { topBack = { fn, label }; };

  /* ---------- Uusi kohde: 1. lähtötietopaketti ---------- */
  function uusiKohde(app, footer, title) {
    title.textContent = "Uusi kohde";
    tausta(() => { window.location.href = "index.html"; }, "Takaisin etusivulle");
    const c = el(`<div class="card"><h2>Lähtötietopaketti</h2>
      <p style="margin:0 0 12px">Jos kohteesta on tehty lähtötietopaketti, tuo se ensin. Raporttityyppi, kohteen tiedot, tarkistuslista, pohjakuva ja tilat täyttyvät siitä, ja voit muokata niitä.</p>
      <label class="btn btn-primary btn-block">⬇ Tuo lähtötietopaketti (.zip)<input type="file" accept=".zip,.json,application/zip,application/json" style="display:none"></label>
      <button type="button" class="btn btn-outline btn-block" style="margin-top:10px" data-ilman>Ei pakettia: syötä tiedot käsin</button></div>`);
    c.querySelector("input").onchange = async (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (f) await tuo(f, true); };
    c.querySelector("[data-ilman]").onclick = () => { view = "project"; render(); };
    app.appendChild(c);
    app.appendChild(el('<p class="hint" style="text-align:center">Paketin voi tuoda myöhemminkin kohteen tiedoista.</p>'));
  }
  async function tuo(f, uusi) {
    setSyncStatus("Luetaan pakettia…");
    try {
      const r = await T().tuoPaketti(f);
      toast("Lähtötietopaketti tuotu: " + r.kohtia + " suunnitelman kohtaa, " + r.tiloja + " tilaa" + (r.pohjakuva ? ", pohjakuva" : ""));
      view = "project"; render();
    } catch (err) { console.error(err); toast("Paketin tuonti epäonnistui: " + (err.message || err)); setSyncStatus("Tallennettu laitteelle", "ok"); }
    void uusi;
  }

  /* ---------- Opit: sovellus ehdottaa, tutkija päättää (kl-taidot.js) ---------- */
  function oppiKortti() {
    if (!window.KLTaidot) return null;
    const l = KLTaidot.ehdotukset(); if (!l.length) return null;
    const e = l[0];
    const c = el(`<div class="card kl-oppi"><div class="kl-oppi-ots">💡 Kenttälomake oppi${l.length > 1 ? ' <span class="badge">' + l.length + "</span>" : ""}</div>
      <p>${esc(e.selitys || e.teksti)}</p>
      <div class="kl-oppi-napit"><button type="button" class="btn btn-primary btn-sm" data-ok>Ota käyttöön</button><button type="button" class="btn btn-outline btn-sm" data-ei>Ei kiitos</button><a class="kl-oppi-linkki" href="taidot.html">Taidot ja opit</a></div></div>`);
    c.querySelector("[data-ok]").onclick = () => { KLTaidot.hyvaksy(e.id); toast("Otettu käyttöön: Omat opit"); render(); };
    c.querySelector("[data-ei]").onclick = () => { KLTaidot.hylkaa(e.id); render(); };
    return c;
  }
  /* ---------- Kohdesivu ---------- */
  function kohdesivu(app, footer, title) {
    const k = T().d();
    title.textContent = (project.nimi || "").trim() || "Kohteen tiedot";
    if (k.muokkaus) {
      app.appendChild(pakettiKortti(k));
      app.appendChild(raporttiKortti(k));
      app.appendChild(kohdeLomake(k));
      app.appendChild(renderStudyPlanCard());
      app.appendChild(liitteetKortti(true));
      app.appendChild(lisaaToimintoja(true));
      return;
    }
    const draft = renderPendingDraftCard(); if (draft) app.appendChild(draft);
    const oppi = oppiKortti(); if (oppi) app.appendChild(oppi);
    app.appendChild(kohdeTiivis(k));
    app.appendChild(renderStudyPlanCard());
    app.appendChild(liitteetKortti(false));
    if (floorPlanBlob) app.appendChild(pohjakuvaKortti());
    else if (window.KLPohjaKuvasta) {
      // Ei PDF-pohjakuvaa: pohjakuvan voi kuvata tai valita kuvana (rajaus ja suoristus)
      const c = el('<div class="card kl-pk"><h2>Pohjakuva</h2><div class="hint" style="margin-bottom:10px">Kohteesta ei ole pohjakuvaa. Ota kuva paperisesta pohjakuvasta tai poistumistiekartasta, tai valitse kuva tai PDF. Kuva rajataan ja suoristetaan ennen käyttöä.</div></div>');
      c.appendChild(KLPohjaKuvasta.napit());
      app.appendChild(c);
    }
    app.appendChild(kirjauksetKortti());
    const puute = entries.filter((e) => { const m = T().menetelma(e.methodId); return m && findMissingRequired(e, m).length; }).length;
    const p = el(`<button type="button" class="card kl-purku"><span class="grow"><b>Purku ja raportti</b><span class="hint" style="display:block;margin:2px 0 0">${esc(puute ? "Täydennettävää " + puute + " kirjauksessa · tee autossa tai toimistolla" : entries.length ? (k.viety ? "Raportointipaketti viety " + new Date(k.viety).toLocaleDateString("fi-FI") : "Kirjaukset valmiina · raportointipaketti") : "Kun kirjaukset on tehty")}</span></span><span class="kl-nuoli">›</span></button>`);
    p.onclick = () => { view = "purku"; render(); };
    app.appendChild(p);
    app.appendChild(lisaaToimintoja(false));
    footer.innerHTML = '<div class="footer-row kl-alapalkki"><button type="button" class="btn btn-outline" id="klMuistio">✎ Muistiinpanot' + (k.muistio.length ? " (" + k.muistio.length + ")" : "") + '</button><button type="button" class="btn btn-primary" id="btnAddMethod">+ Uusi kirjaus</button></div>';
    footer.querySelector("#klMuistio").onclick = () => { view = "muistio"; render(); };
    footer.querySelector("#btnAddMethod").onclick = () => { esivalinta = {}; view = "methodSelect"; render(); };
  }
  function pakettiKortti(k) {
    if (!k.pakettiTuotu) {
      const c = el(`<div class="card"><h2>Lähtötietopaketti</h2><div class="hint" style="margin:0 0 10px">Jos kohteesta on lähtötietopaketti, tuo se. Tiedot täyttyvät alle, ja voit muokata niitä.</div>
        <label class="btn btn-outline btn-block">⬇ Tuo lähtötietopaketti<input type="file" accept=".zip,.json,application/zip,application/json" style="display:none"></label></div>`);
      c.querySelector("input").onchange = async (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (f) await tuo(f); };
      return c;
    }
    const c = el(`<div class="card"><h2>Lähtötietopaketti <span class="kl-ok-t">✓ tuotu ${esc(new Date(k.pakettiTuotu).toLocaleDateString("fi-FI"))}</span></h2></div>`);
    if (!k.ohitetut.length) c.appendChild(el('<div class="hint" style="margin:0">Paketin tiedot otettiin käyttöön. Tarkista ne alla.</div>'));
    else {
      c.appendChild(el('<div class="hint" style="margin:0 0 6px">Näitä ei otettu käyttöön, koska ne olivat paketissa epävarmoja, korvaisivat jo kirjatun tiedon tai puuttuivat aineistosta.</div>'));
      k.ohitetut.forEach((o) => {
        const r = el(`<div class="kl-ohitettu"><div class="grow"><b>${esc(o.ryhma ? o.ryhma + ": " : "")}${esc(o.otsikko)}</b>${o.huom ? '<div class="hint" style="margin:2px 0 0">' + esc(o.huom) + "</div>" : ""}</div>
          ${o.raaka ? '<button type="button" class="btn btn-sm btn-outline" data-ota>Ota käyttöön</button>' : ""}<button type="button" class="kl-pois" data-pois aria-label="Piilota">✕</button></div>`);
        const ota = r.querySelector("[data-ota]");
        if (ota) ota.onclick = () => { if (T().otaKayttoon(o)) { scheduleAutosave(); render(); toast("Otettu käyttöön"); } };
        r.querySelector("[data-pois]").onclick = () => { k.ohitetut = k.ohitetut.filter((x) => x.id !== o.id); scheduleAutosave(); render(); };
        c.appendChild(r);
      });
    }
    const lbl = el('<label class="btn btn-ghost btn-sm" style="margin-top:6px">Tuo paketti uudelleen<input type="file" accept=".zip,.json,application/zip,application/json" style="display:none"></label>');
    lbl.querySelector("input").onchange = async (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (f) await tuo(f); };
    c.appendChild(lbl);
    return c;
  }
  function raporttiKortti(k) {
    const c = el(`<div class="card"><h2>Raporttityyppi</h2><label class="req" for="klRap">Mikä raportti kohteesta tehdään?</label>
      <select id="klRap"><option value="">— valitse —</option>${T().RAPORTIT.map((r) => '<option value="' + r.id + '"' + (r.id === k.raportti ? " selected" : "") + ">" + esc(r.nimi) + "</option>").join("")}</select>
      ${k.raportti && k.raporttiLahde ? '<div class="hint">Lähtötiedoista: ' + esc(k.raporttiLahde) + "</div>" : ""}</div>`);
    c.querySelector("select").onchange = (e) => { k.raportti = e.target.value || ""; k.raporttiLahde = ""; scheduleAutosave(); };
    return c;
  }
  function kohdeLomake(k) {
    const c = el(`<div class="card"><h2>Kohde</h2>
      <label class="req" for="p_nimi">Kohteen nimi / osoite</label><input type="text" id="p_nimi" autocomplete="off" placeholder="esim. Asunto Oy Kotikuja 3">
      <label for="p_osoite">Osoite</label><input type="text" id="p_osoite" autocomplete="off" placeholder="Katuosoite, postinumero ja kunta">
      <label for="p_tilaaja">Tilaaja</label><input type="text" id="p_tilaaja" autocomplete="off" placeholder="Tilaajan nimi">
      <label for="p_yhteys">Tilaajan yhteyshenkilö</label><input type="text" id="p_yhteys" autocomplete="off" placeholder="Nimi, titteli, puhelin">
      <label for="p_projnro">Projektinumero</label><input type="text" id="p_projnro" autocomplete="off" placeholder="esim. 26XXXX">
      <label class="req" for="p_tutkija">Tutkijan nimi</label><select id="p_tutkija"></select>
      <label for="p_pvm">Päivämäärä</label><input type="date" id="p_pvm" autocomplete="off">
      <button type="button" class="btn btn-primary btn-block" id="p_done" style="margin-top:14px">Valmis</button></div>`);
    [["p_nimi", "nimi"], ["p_osoite", "osoite"], ["p_tilaaja", "tilaaja"], ["p_yhteys", "yhteyshenkilo"], ["p_projnro", "projektinumero"], ["p_tutkija", "tutkija"], ["p_pvm", "pvm"]].forEach(([id, kk]) => {
      const i = c.querySelector("#" + id);
      if (id === "p_tutkija") { if (!project.tutkija && window.AppUsers && AppUsers.getActive()) project.tutkija = AppUsers.getActive(); fillTutkijaSelect(i); }
      i.value = project[kk] || "";
      const aseta = (e) => {
        if (kk === "tutkija" && e.target.value === "__uusi") { uusiTutkija(e.target); return; } project[kk] = e.target.value; projectDirty[kk] = true; if (kk === "nimi") document.getElementById("topTitle").textContent = project.nimi || "Kohteen tiedot"; scheduleAutosave(); };
      i.oninput = aseta; i.onchange = aseta;
    });
    c.querySelector("#p_done").onclick = () => {
      const puuttuu = [!k.raportti ? "raporttityyppi" : "", !(project.nimi || "").trim() ? "kohteen nimi" : "", !(project.tutkija || "").trim() ? "tutkijan nimi" : ""].filter(Boolean);
      if (puuttuu.length) { toast("Täytä vielä: " + puuttuu.join(", ")); return; }
      k.muokkaus = false; autosave(); render(); window.scrollTo(0, 0);
    };
    return c;
  }
  /* Tutkijan voi lisätä suoraan kohteen tiedoista, jos käyttäjälista on tyhjä tai nimi puuttuu */
  function lisaaUusiTutkija(sel) {
    if (sel.querySelector('option[value="__uusi"]')) return;
    const o = document.createElement("option"); o.value = "__uusi"; o.textContent = "＋ Lisää uusi tutkija…"; sel.appendChild(o);
  }
  function uusiTutkija(sel) {
    if (document.querySelector(".kl-uusi-tutkija")) return;
    const ov = document.createElement("div");
    ov.className = "kl-tilakysely kl-uusi-tutkija";
    ov.innerHTML = '<div class="kl-tilakysely-l"><b>Uusi tutkija</b><label for="klUusiT">Etu- ja sukunimi</label><input type="text" id="klUusiT" autocomplete="name">' +
      '<div class="footer-row" style="margin-top:12px"><button type="button" class="btn btn-outline" data-p>Peruuta</button><button type="button" class="btn btn-primary" data-o>Lisää</button></div></div>';
    document.body.appendChild(ov);
    const inp = ov.querySelector("input"); setTimeout(() => inp.focus(), 50);
    const peru = () => { ov.remove(); fillTutkijaSelect(sel); sel.value = project.tutkija || ""; };
    ov.querySelector("[data-p]").onclick = peru;
    const ok = async () => {
      const n = inp.value.replace(/\s+/g, " ").trim(); if (!n) { inp.focus(); return; }
      try { if (window.AppUsers && !AppUsers.names().some((x) => x.toLowerCase() === n.toLowerCase())) await AppUsers.add(n); if (window.AppUsers) AppUsers.setActive(n); } catch (err) { console.warn(err); }
      project.tutkija = n; projectDirty.tutkija = true; scheduleAutosave();
      ov.remove(); fillTutkijaSelect(sel); sel.value = n;
    };
    ov.querySelector("[data-o]").onclick = ok;
    inp.onkeydown = (e) => { if (e.key === "Enter") ok(); };
  }
  function kohdeTiivis(k) {
    const pv = project.pvm ? project.pvm.split("-").reverse().map((x) => String(+x)).join(".") : "";
    const s = el(`<div class="card kohde-summary"><div class="txt"><h2 style="margin:0 0 2px;justify-content:flex-start">Kohde <span class="ok">✓</span></h2>
      ${k.raportti ? "<div><b>" + esc(T().raporttiNimi(k.raportti)) + "</b></div>" : ""}
      ${project.osoite ? "<div>" + esc(project.osoite) + "</div>" : ""}${project.tilaaja ? "<div>" + esc(project.tilaaja) + "</div>" : ""}
      <div>${esc(project.tutkija || "")}${pv ? " · " + esc(pv) : ""}${project.projektinumero ? " · " + esc(project.projektinumero) : ""}</div></div>
      <button type="button" class="linkbtn">Muokkaa</button></div>`);
    s.querySelector(".linkbtn").onclick = () => { k.muokkaus = true; scheduleAutosave(); render(); window.scrollTo(0, 0); };
    return s;
  }
  /* Liitteet: tutkimussuunnitelma, pohjakuva ja lähtötiedot */
  let liitteetAuki = null;
  function liitteetKortti(muokkaus) {
    const k = T().d();
    const chips = [researchPlanBlob ? "📄 Tutkimussuunnitelma ✓" : "📄 Ei tutkimussuunnitelmaa", floorPlanBlob ? "🗺 Pohjakuva ✓" + (k.tilat.length ? " · " + k.tilat.length + " tilaa" : "") : "🗺 Ei pohjakuvaa",
      k.huomiot.length ? "⚠ " + k.huomiot.length + " huomiota" : ""].filter(Boolean);
    const open = liitteetAuki === null ? (muokkaus && !(researchPlanBlob && floorPlanBlob)) : liitteetAuki;
    const dd = el(`<details class="card att"${open ? " open" : ""}><summary><span>Liitteet<span class="att-chips">${chips.map((c) => "<span>" + esc(c) + "</span>").join("")}</span></span></summary><div class="att-body"></div></details>`);
    dd.querySelector("summary").addEventListener("click", () => setTimeout(() => { liitteetAuki = dd.open; }, 0));
    const body = dd.querySelector(".att-body");
    if (k.huomiot.length) body.appendChild(el('<div class="card"><h2>Huomioitavaa kentällä</h2><ul class="kl-huom">' + k.huomiot.map((h) => "<li>" + esc(h.teksti) + "</li>").join("") + "</ul></div>"));
    if (k.kysyttavaa.length) body.appendChild(el('<div class="card"><h2>Kysyttävää ja katsottavaa</h2><ul class="kl-huom">' + k.kysyttavaa.map((h) => "<li>" + esc(h.teksti) + (h.tunnukset && h.tunnukset.length ? " (" + esc(h.tunnukset.join(", ")) + ")" : "") + "</li>").join("") + "</ul></div>"));
    if (k.aiemmat.length) body.appendChild(el('<div class="card"><h2>Aiemmat tutkimukset</h2><ul class="kl-huom">' + k.aiemmat.map((a) => "<li><b>" + esc([a.raportti, a.pvm].filter(Boolean).join(" ")) + "</b> " + esc(a.teksti) + "</li>").join("") + "</ul></div>"));
    body.appendChild(renderResearchPlanCard());
    if (muokkaus || !floorPlanBlob) body.appendChild(renderFloorPlanCard());
    else body.appendChild(el('<div class="card"><h2>Pohjakuva (PDF)</h2><div class="hint" style="margin:0">Pohjakuva on alla omassa kortissaan. Vaihto ja poisto: Lisää toimintoja → Pohjakuvan merkinnät.</div></div>'));
    if ((k.lahtotiedostot || []).length) body.appendChild(el('<div class="card"><h2>Lähtötietojen asiakirjat</h2><ul class="kl-huom">' + k.lahtotiedostot.map((t) => "<li>" + esc(t.nimi) + (t.laji ? " · " + esc(t.laji) : "") + "</li>").join("") + "</ul></div>"));
    return dd;
  }
  function lisaaToimintoja(muokkaus) {
    const yp = isAdminUser();
    const dd = el(`<details class="card more-menu"><summary>Lisää toimintoja</summary><div class="more-body">
      ${muokkaus ? "" : '<button type="button" class="btn btn-outline btn-block" data-a="pohja">🗺 Pohjakuvan merkinnät</button>'}
      ${yp ? '<button type="button" class="btn btn-outline btn-block" data-a="menetelmat">⚙ Muokkaa menetelmiä</button>' : ""}
      <button type="button" class="btn btn-danger btn-block" data-a="poista" style="margin-top:10px">Poista kohde ja kaikki sen tiedot…</button></div></details>`);
    dd.querySelectorAll("[data-a]").forEach((b) => b.onclick = () => {
      const a = b.dataset.a;
      if (a === "pohja") { view = "pohjaMerk"; render(); }
      else if (a === "menetelmat") { view = "methodsManage"; render(); }
      else if (a === "poista") poistaKohde();
    });
    return dd;
  }
  async function poistaKohde() {
    if (!(await AppUI.confirm({ title: "Poistetaanko kohde pysyvästi?", text: "Kaikki kohteen kirjaukset, kuvat ja muistiinpanot poistetaan tästä laitteesta. Vie raportointipaketti ensin, jos tarvitset aineistoa.", ok: "Jatka poistoa…", cancel: "Säilytä", danger: true }))) return;
    if (!(await AppUI.confirm({ title: "Viimeinen vahvistus", text: "Poistoa ei voi perua.", ok: "Poista pysyvästi", cancel: "Säilytä", danger: true }))) return;
    try { await window.SubmissionSync.deleteSubmission(SUBMISSION_ID); } catch (e) { try { await SubmissionSync.poistaKohteenTietokanta(SUBMISSION_ID); await SubmissionSync.forgetLocalDraft(SUBMISSION_ID); } catch (e2) { /* ohita */ } }
    autosave = async () => {};            // ei tallenneta poistettua kohdetta uudelleen
    window.location.href = "index.html";
  }

  /* ---------- Pohjakuva tiloineen ---------- */
  function sivunNimi(sivu) { const kk = T().d().kerrokset.find((x) => x.sivu === sivu); return kk ? kk.nimi : "Sivu " + sivu; }
  async function piirraPohja(host, o) {
    o = o || {};
    host.innerHTML = '<div class="kl-pkz"><div class="klp"><canvas></canvas><div class="klp-kerros"></div></div></div>';
    const zk = host.querySelector(".kl-pkz"), wrap = host.querySelector(".klp"), cv = host.querySelector("canvas");
    const leveys = o.leveys || Math.max(240, host.clientWidth || 360);
    let res;
    try { res = await renderPdfPageAtCssWidth(floorPlanBlob, cv, leveys, o.sivu || 1); } catch (err) { host.innerHTML = '<div class="hint">Pohjakuvaa ei saatu näytettyä.</div>'; return null; }
    const kerros = host.querySelector(".klp-kerros");
    kerros.style.width = res.width + "px"; kerros.style.height = res.height + "px";
    if (o.merkinnat !== false) await overlayPlanMarkup(wrap, res.pageNum);
    let html = "";
    const k = T().d();
    if (o.tilat !== false) k.tilat.filter((t) => (t.sivu || 0) === res.pageNum && t.pos).forEach((t) => {
      const n = entries.filter((e) => e.values && e.values.__tila === t.id).length;
      html += '<span class="klp-tila' + (n ? " on" : "") + (k.tilat.length > 30 ? " pieni" : "") + '" style="left:' + (t.pos.x * 100) + "%;top:" + (t.pos.y * 100) + '%">' + esc(t.tunnus || t.nimi) + "</span>";
    });
    if (o.pinnit !== false) entries.forEach((e, i) => {
      if (!e.marker || (e.marker.page || 1) !== res.pageNum) return;
      html += '<button type="button" class="klp-pin" data-e="' + esc(e.id) + '" style="left:' + (e.marker.x * 100) + "%;top:" + (e.marker.y * 100) + '%">' + (i + 1) + "</button>";
    });
    if (o.lisa) html += o.lisa(res.pageNum);
    kerros.innerHTML = html;
    if (o.zoom && window.KLZoom) {
      const perus = { w: cv.width, h: cv.height };
      let piirretty = 1, kaynnissa = null;
      // Zoomattuna pohjakuva piirretään PDF:stä uudelleen tarkemmaksi (enintään noin 12 Mpx)
      const terava = async (z) => {
        const tavoite = Math.min(Math.max(1, z), Math.sqrt(12e6 / (perus.w * perus.h)));
        if (Math.abs(tavoite - piirretty) < 0.25 && !(tavoite <= 1.01 && piirretty > 1.01)) return;
        const nro = {}; kaynnissa = nro;
        try {
          const doc = await getPdfDocument(floorPlanBlob), page = await doc.getPage(res.pageNum);
          const vp0 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: perus.w * tavoite / vp0.width });
          const c2 = document.createElement("canvas"); c2.width = Math.round(vp.width); c2.height = Math.round(vp.height);
          const g = c2.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c2.width, c2.height);
          await page.render({ canvasContext: g, viewport: vp }).promise;
          if (kaynnissa !== nro || !cv.isConnected) return;
          cv.width = c2.width; cv.height = c2.height; cv.getContext("2d").drawImage(c2, 0, 0);
          piirretty = tavoite;
        } catch (err) { /* jää perustarkkuuteen */ }
      };
      // Korkea pohjakuva-alue (lämpökuvaus): pohjakuva alkaa suurennettuna niin, että se täyttää alueen korkeuden
      if (o.korkeus && res.height < o.korkeus) zk.style.height = o.korkeus + "px";
      o.zoomApi = KLZoom.liita(zk, wrap, { avain: o.zoom + ":" + res.pageNum, terava });
      if (o.korkeus && !o.zoomApi.oli && res.height < o.korkeus) {
        const z = Math.min(4, o.korkeus / res.height);
        if (z > 1.15) o.zoomApi.kohdista(0.5, 0.5, z);
      }
    }
    wrap.addEventListener("click", (ev) => {
      const pin = ev.target.closest(".klp-pin");
      if (pin && o.avaa) { const e = entries.find((x) => x.id === pin.dataset.e); if (e) o.avaa(e); return; }
      const lk = ev.target.closest("[data-lk]");
      if (lk && o.lk) { o.lk(lk.dataset.lk); return; }
      const mir = ev.target.closest("[data-mir]");
      if (mir && o.mir) { o.mir(mir.dataset.mir); return; }
      const b = cv.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (ev.clientX - b.left) / b.width)), y = Math.min(1, Math.max(0, (ev.clientY - b.top) / b.height));
      if (o.klik) o.klik({ x, y, sivu: res.pageNum, tila: T().tilaKohdassa(res.pageNum, x, y) });
    });
    return res;
  }
  let pkSivu = 1;
  function pohjakuvaKortti() {
    const k = T().d();
    const c = el(`<div class="card kl-pk"><h2 style="margin-bottom:6px">Pohjakuva <span class="kl-pk-napit"><button type="button" class="btn btn-sm btn-outline" data-kaanna aria-label="Käännä pohjakuvaa">↻ Käännä</button><button type="button" class="btn btn-sm btn-outline" data-iso aria-label="Suurenna pohjakuva">⤢ Suurenna</button></span></h2><div class="kl-sivut"></div><div class="kl-pk-host"></div>
      <div class="hint">Napauta tilaa, niin uusi kirjaus tulee siihen kohtaan. Merkinnän napautus avaa sen.</div>
      <button type="button" class="btn btn-outline btn-block" data-piirra style="margin-top:8px">✏ Piirrä ja merkitse${planMarkup.shapes.length ? " (" + planMarkup.shapes.length + ")" : ""}</button>
      <button type="button" class="btn btn-outline btn-block" data-pdf style="margin-top:8px">⬇ Pohjakuva merkintöineen (PDF)</button></div>`);
    const host = c.querySelector(".kl-pk-host");
    const klik = (p) => uusiKohtaan(p);
    const avaa = (e) => { editingEntry = e; editingIsNew = false; view = "entryForm"; render(); };
    // Kaikki merkinnät näkyviin: kirjaukset, lämpökuvien LK-merkit ja olosuhdeseurannan laitteet (2.8)
    const lisa = (s) => (window.KLLampo ? KLLampo.merkitHtml(s) : "") + (window.KLSeuranta ? KLSeuranta.merkitHtml(s) : "");
    const lk = () => { view = "lampo"; render(); };
    const mir = (id) => KLSeuranta.avaa(id);
    const piirra = () => piirraPohja(host, { sivu: pkSivu, klik, avaa, lisa, lk, mir, zoom: "kohde" }).then((res) => {
      if (!res) return;
      const sv = c.querySelector(".kl-sivut");
      if (res.numPages > 1) {
        sv.innerHTML = Array.from({ length: res.numPages }, (_, i) => '<button type="button" class="kl-sivu" aria-pressed="' + (i + 1 === res.pageNum) + '" data-s="' + (i + 1) + '">' + esc(sivunNimi(i + 1)) + "</button>").join("");
        sv.querySelectorAll("[data-s]").forEach((b) => b.onclick = () => { pkSivu = +b.dataset.s; piirra(); });
      }
    });
    requestAnimationFrame(piirra);
    c.querySelector("[data-piirra]").onclick = async () => { floorPlanPreviewPage = pkSivu; await openPlanMarkup(); };
    c.querySelector("[data-iso]").onclick = () => isoPohja({ sivu: pkSivu, klik, avaa, lisa, lk, mir, otsikko: "Napauta kohtaa, johon kirjaus tulee" });
    c.querySelector("[data-kaanna]").onclick = () => kaantoValikko(pkSivu);
    c.querySelector("[data-pdf]").onclick = async (ev) => { const b = ev.currentTarget; b.disabled = true; try { await exportFloorPlanPdf(); } finally { b.disabled = false; } };
    void k;
    return c;
  }
  /* ---------- Pohjakuvan kääntö (Kirjurin K4.3) ----------
     Sivu käännetään PDF:n Rotate-tiedolla (pdf-lib), joten pohjakuva pysyy vektorina ja
     merkinnät tallentuvat PDF:ään oikein. Kaikki saman sivun koordinaatit käännetään mukana:
     kirjausten kohdat, tilat ja niiden alueet, lämpökuvien merkit ja suunnat sekä piirretyt merkinnät. */
  async function kaannaPohja(sivu, aste) {
    if (!floorPlanBlob || !window.PDFLib) { toast("Pohjakuvaa ei voi kääntää"); return false; }
    sivu = sivu || 1; aste = ((aste % 360) + 360) % 360;
    if (!aste) return false;
    toast("Käännetään pohjakuvaa…");
    try {
      const vanha = await getPdfDocument(floorPlanBlob);
      const vp = (await vanha.getPage(Math.min(sivu, vanha.numPages))).getViewport({ scale: 1 });
      const W = vp.width, H = vp.height;
      const doc = await PDFLib.PDFDocument.load(await floorPlanBlob.arrayBuffer(), { ignoreEncryption: true });
      const page = doc.getPage(Math.min(sivu, doc.getPageCount()) - 1);
      page.setRotation(PDFLib.degrees((((page.getRotation().angle || 0) + aste) % 360 + 360) % 360));
      const blob = new Blob([await doc.save()], { type: "application/pdf" });
      // Suhteelliset (0–1) ja pistekoordinaatit myötäpäivään käännettynä
      const s01 = (x, y) => aste === 90 ? [1 - y, x] : aste === 180 ? [1 - x, 1 - y] : [y, 1 - x];
      const spt = (x, y) => aste === 90 ? [H - y, x] : aste === 180 ? [W - x, H - y] : [y, W - x];
      entries.forEach((e) => { if (e.marker && (e.marker.page || 1) === sivu) { const q = s01(e.marker.x, e.marker.y); e.marker.x = q[0]; e.marker.y = q[1]; } });
      const k = T().d();
      k.tilat.forEach((t) => {
        if ((t.sivu || 0) !== sivu) return;
        if (t.pos) { const q = s01(t.pos.x, t.pos.y); t.pos = Object.assign({}, t.pos, { x: q[0], y: q[1] }); }
        if (Array.isArray(t.alue)) t.alue = t.alue.map((a) => { const q = s01(a.x, a.y); return { x: q[0], y: q[1] }; });
      });
      (k.lampo.pisteet || []).forEach((p) => {
        if ((p.sivu || 0) !== sivu || p.x == null) return;
        const q = s01(p.x, p.y); p.x = q[0]; p.y = q[1];
        if (p.suunta != null) p.suunta = (p.suunta + aste) % 360;
      });
      (k.seuranta || []).forEach((x) => { if ((x.sivu || 1) === sivu && x.x != null) { const q = s01(x.x, x.y); x.x = q[0]; x.y = q[1]; } });
      (k.kerrokset || []).forEach((x) => { if (x.sivu === sivu && x.pohjoinen != null) x.pohjoinen = (x.pohjoinen + aste) % 360; });
      (planMarkup.shapes || []).forEach((sh) => { if (sh.page === sivu && Array.isArray(sh.pts)) sh.pts = sh.pts.map((pt) => spt(pt[0], pt[1])); });
      floorPlanBlob = blob;
      _pdfDocCache = null; _pdfDocCacheBlob = null;
      try { await idbSet(floorPlanKey(), blob); } catch (err) { console.warn("Pohjakuvan tallennus", err); }
      if (window.KLZoom) KLZoom.unohda();
      await autosave(true);
      render();
      toast("Pohjakuva käännetty");
      return true;
    } catch (err) {
      console.error(err); toast("Kääntö ei onnistunut: " + (err.message || err)); return false;
    }
  }
  /* ---------- Pohjakuva merkintöineen PDF:nä ----------
     Kenttälomakkeen oma vienti (kirjausten numerot muokattavina huomautuksina ja piirretyt
     merkinnät). Käännetyt sivut suoristetaan ensin näkyvään asentoon, jotta merkinnät ja
     tekstit ovat oikein päin kaikissa PDF-ohjelmissa. Lämpökuvien LK-merkit ja suunnat
     lisätään merkintöinä. */
  async function suorista(blob) {
    const src = await PDFLib.PDFDocument.load(await blob.arrayBuffer(), { ignoreEncryption: true });
    const kierto = src.getPages().map((p) => (((p.getRotation().angle || 0) % 360) + 360) % 360);
    if (!kierto.some((r) => r)) return blob;
    const uusi = await PDFLib.PDFDocument.create();
    const upotetut = await uusi.embedPages(src.getPages());
    upotetut.forEach((emb, i) => {
      const r = kierto[i], w = emb.width, h = emb.height;
      const sivu = uusi.addPage(r === 90 || r === 270 ? [h, w] : [w, h]);
      const asento = r === 90 ? { x: 0, y: w, rotate: PDFLib.degrees(-90) } : r === 180 ? { x: w, y: h, rotate: PDFLib.degrees(-180) } : r === 270 ? { x: h, y: 0, rotate: PDFLib.degrees(90) } : { x: 0, y: 0 };
      sivu.drawPage(emb, Object.assign({ width: w, height: h }, asento));
    });
    return new Blob([await uusi.save()], { type: "application/pdf" });
  }
  async function pohjaPdf() {
    if (!floorPlanBlob || !window.PDFLib) { toast("Pohjakuvaa ei ole"); return; }
    const alkup = floorPlanBlob, alkupMuodot = planMarkup.shapes;
    try {
      const suora = await suorista(alkup);
      // LK-merkit väliaikaisina merkintöinä (sivun pistekoordinaateissa)
      const lisat = [];
      const k = T().d();
      if ((k.lampo.pisteet || []).length) {
        const doc = await getPdfDocument(alkup);
        const ryhmat = KLLampo.ryhmat(k.lampo.pisteet.filter((p) => p.sivu && p.x != null && p.sivu <= doc.numPages));
        for (const jasenet of ryhmat.values()) {
          const a0 = jasenet[0], vp = (await doc.getPage(a0.sivu)).getViewport({ scale: 1 });
          const x = a0.x * vp.width, y = a0.y * vp.height, R = Math.max(vp.width, vp.height) / 110;
          jasenet.forEach((p) => {
            if (p.suunta == null) return;
            const a = (p.suunta - 90) * Math.PI / 180, x2 = x + Math.cos(a) * R * 3.5, y2 = y + Math.sin(a) * R * 3.5;
            lisat.push({ id: "lk-n-" + p.id, page: a0.sivu, type: "arrow", pts: [[x, y], [x2, y2]], stroke: "#B5179E", width: Math.max(1, R / 6), dash: "solid", arrowEnd: true, author: "Kenttälomake" });
            if (jasenet.length > 1) lisat.push({ id: "lk-k-" + p.id, page: a0.sivu, type: "stamp", kind: "#", num: p.nro, pts: [[x2 + Math.cos(a) * R * 1.3, y2 + Math.sin(a) * R * 1.3]], size: R * 0.6, stroke: "#B5179E", author: "Kenttälomake" });
          });
          const n = jasenet.map((p) => p.nro), perakkain = n.every((v, i) => i === 0 || v === n[i - 1] + 1);
          lisat.push({ id: "lk-" + a0.id, page: a0.sivu, type: "stamp", kind: "LK", num: n.length === 1 ? n[0] : (perakkain ? n[0] + "–" + n[n.length - 1] : n.join(",")), pts: [[x, y]], size: R, author: "Kenttälomake" });
        }
      }
      if (window.KLSeuranta && (k.seuranta || []).some((x) => x.nro && x.x != null)) {
        const doc = await getPdfDocument(alkup);
        for (let s = 1; s <= doc.numPages; s++) lisat.push(...KLSeuranta.pdfMerkinnat(s, (await doc.getPage(s)).getViewport({ scale: 1 })));
      }
      floorPlanBlob = suora; _pdfDocCache = null; _pdfDocCacheBlob = null;
      if (lisat.length) planMarkup.shapes = alkupMuodot.concat(lisat);
      await ALK.exportFloorPlanPdf();
    } catch (err) {
      console.error(err); toast("Pohjakuvan vienti epäonnistui: " + (err.message || err));
    } finally {
      floorPlanBlob = alkup; planMarkup.shapes = alkupMuodot; _pdfDocCache = null; _pdfDocCacheBlob = null;
    }
  }
  function kaantoValikko(sivu) {
    const k = T().d();
    AppUI.sheet("Käännä pohjakuva" + (k.kerrokset.length > 1 ? " · " + sivunNimi(sivu) : ""), [
      { label: "90° myötäpäivään", icon: "↻", onSelect: () => kaannaPohja(sivu, 90) },
      { label: "90° vastapäivään", icon: "↺", onSelect: () => kaannaPohja(sivu, 270) },
      { label: "Ylösalaisin (180°)", icon: "⇅", onSelect: () => kaannaPohja(sivu, 180) }
    ]);
  }
  /* Pohjakuva koko näytöllä (suurennettuna, vieritettävä) */
  function isoPohja(o) {
    const ov = el(`<div class="kl-iso"><div class="kl-iso-top"><span>${esc(o.otsikko || "Pohjakuva")}</span><button type="button" aria-label="Sulje">✕</button></div><div class="kl-iso-alue"><div class="kl-iso-host"></div></div>
      <div class="kl-iso-ohje">Zoomaa kahdella sormella tai ＋-painikkeella. Zoomattuna kuvaa siirretään yhdellä sormella.</div></div>`);
    document.body.appendChild(ov);
    const sulje = () => ov.remove();
    ov.querySelector(".kl-iso-top button").onclick = sulje;
    const host = ov.querySelector(".kl-iso-host"), alue = ov.querySelector(".kl-iso-alue");
    // Pohjakuva sovitetaan näyttöön kokonaan; tarkempi katselu zoomaamalla
    requestAnimationFrame(async () => {
      let leveys = alue.clientWidth - 8;
      try { const doc = await getPdfDocument(floorPlanBlob), vp = (await doc.getPage(o.sivu || 1)).getViewport({ scale: 1 }); leveys = Math.min(leveys, Math.round((alue.clientHeight - 8) * vp.width / vp.height)); } catch (e) { /* oletusleveys */ }
      const oo = Object.assign({}, o, { leveys: Math.max(200, leveys), zoom: "iso", klik: (p) => { sulje(); o.klik && o.klik(p); }, avaa: (e) => { sulje(); o.avaa && o.avaa(e); },
        lk: o.lk ? (a) => { sulje(); o.lk(a); } : null, mir: o.mir ? (id) => { sulje(); o.mir(id); } : null });
      const res = await piirraPohja(host, oo);
      if (!oo.zoomApi || !res) return;
      if (o.alkuZoom) oo.zoomApi.kohdista(o.alkuZoom.x, o.alkuZoom.y, o.alkuZoom.z || 2.5);
      else {
        // Pystyasennossa vaakapohja täyttää näytön korkeudesta suurimman osan; sivuille pääsee vetämällä
        const z = Math.min(4, (alue.clientHeight * 0.85) / res.height);
        if (z > 1.2) oo.zoomApi.kohdista(0.5, 0.5, z);
      }
    });
  }
  function uusiKohtaan(p) {
    esivalinta = { tilaId: p.tila ? p.tila.id : null, marker: { x: p.x, y: p.y, page: p.sivu } };
    view = "methodSelect"; render();
  }

  /* ---------- Tehdyt kirjaukset ---------- */
  function kirjauksetKortti() {
    const k = T().d();
    const c = el(`<div class="card"><h2>Tehdyt kirjaukset <span class="badge">${entries.length}</span></h2></div>`);
    const seurRivi = window.KLSeuranta ? KLSeuranta.kohdeRivi() : null;
    if (!entries.length && !k.yleiskuvat.length && !k.lampo.pisteet.length && !seurRivi) { c.appendChild(el('<div class="empty">Ei vielä kirjauksia.<br>Aloita alhaalta: ”+ Uusi kirjaus”.</div>')); return c; }
    entries.forEach((entry, idx) => {
      const m = T().menetelma(entry.methodId);
      const tark = T().tarkennus(entry);
      const card = el(`<div class="entry-card kl-kirjaus"><div class="entry-main tappable" role="button" tabindex="0"><div class="entry-title">${idx + 1}. ${esc(T().otsikko(entry))}</div>${tark ? '<div class="entry-sub">' + esc(tark) + "</div>" : ""}</div>
        <button type="button" class="entry-more" aria-label="Kirjauksen toiminnot">⋯</button></div>`);
      const avaa = () => { editingEntry = entry; editingIsNew = false; view = "entryForm"; render(); };
      card.querySelector(".entry-main").onclick = avaa;
      card.querySelector(".entry-more").onclick = (e) => {
        e.stopPropagation();
        const siirra = (d) => { const from = entries.indexOf(entry), to = from + d; if (to < 0 || to >= entries.length) return; const r = entries.slice(); const [x] = r.splice(from, 1); r.splice(to, 0, x); entries = r; entryOrderDirty = true; scheduleAutosave(); render(); };
        AppUI.sheet((idx + 1) + ". " + T().otsikko(entry), [
          { label: "Avaa", icon: "✏", onSelect: avaa },
          { label: "Lisää kuvia kameralla", icon: "📷", onSelect: () => avaaKamera(entry, false) },
          { label: "Kopioi kirjaus", icon: "⧉", onSelect: () => duplicateEntry(entry) },
          { label: "Siirrä ylös", icon: "↑", disabled: idx === 0, onSelect: () => siirra(-1) },
          { label: "Siirrä alas", icon: "↓", disabled: idx === entries.length - 1, onSelect: () => siirra(1) },
          { label: "Poista kirjaus…", icon: "🗑", danger: true, onSelect: () => { editingEntry = entry; editingIsNew = false; deleteCurrentEntry(true); } }
        ]);
      };
      void m;
      c.appendChild(card);
    });
    if (k.yleiskuvat.length) {
      const y = el(`<div class="entry-card kl-kirjaus kl-yk"><div class="entry-main tappable" role="button" tabindex="0"><div class="entry-title">Yleiskuvat</div><div class="entry-sub">${k.yleiskuvat.length} ${k.yleiskuvat.length === 1 ? "kuva" : "kuvaa"}</div></div></div>`);
      y.querySelector(".entry-main").onclick = () => { view = "yleiskuvat"; render(); };
      c.appendChild(y);
    }
    if (k.lampo.pisteet.length) {
      const lp = k.lampo, o = lp.olot || {};
      const sub = lp.pisteet.length + (lp.pisteet.length === 1 ? " LK-merkintä" : " LK-merkintää") + (o.sisa && o.ulko ? " · sisä " + o.sisa + " °C, ulko " + o.ulko + " °C" : " · kuvausolosuhteet kirjaamatta");
      const r = el(`<div class="entry-card kl-kirjaus kl-erikoisrivi"><div class="entry-main tappable" role="button" tabindex="0"><div class="entry-title">🌡 Lämpökuvaus</div><div class="entry-sub">${esc(sub)}</div></div></div>`);
      r.querySelector(".entry-main").onclick = () => { view = "lampo"; render(); };
      c.appendChild(r);
    }
    if (seurRivi) c.appendChild(seurRivi);
    return c;
  }

  /* ---------- Valitse menetelmä ---------- */
  const nrm = (s) => String(s || "").toLowerCase().replace(/[-_/().,]/g, " ").replace(/\s+/g, " ").trim();
  function haeMenetelma(q) {
    q = nrm(q);
    if (!q) return [];
    const sanat = q.split(" ");
    return METHODS.map((m) => {
      const n = nrm(m.name), l = nrm(m.short), sa = T().sanasto(m.id).map(nrm);
      let p = 0;
      if (n.startsWith(q) || l.startsWith(q)) p = 100; else if (n.split(" ").concat(l.split(" ")).some((w) => w.startsWith(q))) p = 80; else if (n.includes(q) || l.includes(q)) p = 60;
      else if (sanat.every((w) => n.includes(w) || l.includes(w) || sa.some((x) => x.startsWith(w) || (w.length > 3 && w.startsWith(x))))) p = 40;
      else if (sa.some((x) => x.includes(q))) p = 25;
      return { m, p };
    }).filter((x) => x.p > 0).sort((a, b) => b.p - a.p).map((x) => x.m);
  }
  function valinta(app, footer, title) {
    title.textContent = "Valitse menetelmä";
    tausta(() => { view = "project"; render(); }, "Takaisin kohteeseen");
    const t = esivalinta.tilaId ? T().tila(esivalinta.tilaId) : null;
    if (t || esivalinta.marker) app.appendChild(el('<div class="kl-esivalinta">📍 ' + esc(t ? T().tilaNimi(t) : "Kohta pohjakuvassa") + "</div>"));
    const yk = el('<button type="button" class="kl-yk-nappi"><span class="i">📷</span><span><b>Yleiskuva</b><small>Julkisivut ja tilojen yleisnäkymät, ei kirjaukseen</small></span></button>');
    yk.onclick = () => { kameraKirjaus = { yk: true, sijainti: { tilaId: esivalinta.tilaId || null } }; view = "kamera"; render(); };
    app.appendChild(yk);
    app.appendChild(erikoisNappi("lampokuvaus")); app.appendChild(erikoisNappi("seuranta"));
    const kohdat = studyPlan.items.filter((it) => it.method && !it.skip && (METHODS.some((m) => m.id === it.method) || it.method === "seuranta"));
    if (kohdat.length) {
      app.appendChild(el('<div class="section-label">Tutkimussuunnitelmasta</div>'));
      const avoimet = kohdat.filter((it) => studyItemCount(it) < it.target), tehdyt = kohdat.filter((it) => studyItemCount(it) >= it.target);
      avoimet.concat(tehdyt).forEach((it) => {
        const b = el(`<button type="button" class="kl-mrivi${studyItemCount(it) >= it.target ? " tehty" : ""}"><span class="kl-mrivi-t"><b>${esc(studyMethodName(it.method))}</b>${it.text && it.text !== studyMethodName(it.method) ? "<small>" + esc(it.text.replace(studyMethodName(it.method) + ", ", "")) + "</small>" : ""}</span><span class="sp-cnt">${studyItemCount(it)}/${it.target}</span></button>`);
        b.onclick = () => aloita(it.method, it.id);
        app.appendChild(b);
      });
    } else {
      // Tämän kohteen viimeisimmät ja eri kohteista opitut usein käytetyt
      const viim = []; entries.slice().reverse().forEach((e) => { if (!viim.includes(e.methodId) && viim.length < 3 && METHODS.some((m) => m.id === e.methodId)) viim.push(e.methodId); });
      (window.KLTaidot ? KLTaidot.useinKaytetyt(6) : []).forEach((id) => { if (!viim.includes(id) && viim.length < 5 && METHODS.some((m) => m.id === id)) viim.push(id); });
      if (viim.length) { app.appendChild(el('<div class="section-label">' + (entries.length ? "Viimeksi ja usein käytetyt" : "Usein käytetyt") + "</div>")); viim.forEach((id) => app.appendChild(mRivi(T().menetelma(id)))); }
    }
    app.appendChild(el('<div class="section-label">Hae menetelmä</div>'));
    const inp = el('<input type="search" class="kl-haku" placeholder="Kirjoita, esim. RH, näyte, paine" autocomplete="off" enterkeyhint="search" aria-label="Hae menetelmää">');
    const tulos = el('<div class="kl-tulokset"></div>');
    app.appendChild(inp); app.appendChild(tulos);
    const paivita = () => {
      tulos.innerHTML = "";
      if (!inp.value.trim()) { const b = el('<button type="button" class="btn btn-ghost btn-block">Näytä kaikki menetelmät (' + METHODS.length + ")</button>"); b.onclick = () => { tulos.innerHTML = ""; METHODS.forEach((m) => tulos.appendChild(mRivi(m))); }; tulos.appendChild(b); return; }
      const l = haeMenetelma(inp.value);
      if (/seuran|olosuh|logger|mir\b|mir\d|paine-?ero|mittalait/i.test(inp.value)) tulos.appendChild(erikoisNappi("seuranta"));
      if (!l.length) tulos.appendChild(el('<div class="hint">Ei osumia. Valitse ”Muu menetelmä”, jos menetelmää ei ole listalla.</div>'));
      (l.length ? l : METHODS.filter((m) => m.id === T().muuId())).forEach((m) => tulos.appendChild(mRivi(m)));
    };
    inp.oninput = paivita;
    inp.onkeydown = (e) => { if (e.key === "Enter") { const f = tulos.querySelector(".kl-mrivi"); if (f) { e.preventDefault(); f.click(); } } };
    paivita();
  }
  /* Lämpökuvaus ja olosuhdeseuranta ovat omia näkymiään, eivät tavallisia kirjauksia (2.8) */
  function erikoisNappi(id) {
    const k = T().d(), n = id === "lampokuvaus" ? k.lampo.pisteet.length : (window.KLSeuranta ? KLSeuranta.maara() : 0);
    const tiedot = id === "lampokuvaus"
      ? { i: "🌡", t: "Lämpökuvaus", s: "Kuvauspaikat ja -suunnat pohjakuvaan (LK), kuvausolosuhteet" + (n ? " · " + n + " merkintää" : "") }
      : { i: "📟", t: "Olosuhdeseuranta", s: "Mittalaitteet: tunnus, sijainti, paine-eron suunta ja kuva" + (n ? " · " + n + (n === 1 ? " laite" : " laitetta") : "") };
    const b = el(`<button type="button" class="kl-yk-nappi kl-erikois"><span class="i">${tiedot.i}</span><span><b>${tiedot.t}</b><small>${esc(tiedot.s)}</small></span></button>`);
    b.onclick = () => aloitaErikois(id);
    return b;
  }
  function aloitaErikois(id) {
    const esi = esivalinta; esivalinta = {};
    if (id === "lampokuvaus") { view = "lampo"; render(); return; }
    if (window.KLSeuranta) {
      if (esi.marker || esi.tilaId) KLSeuranta.aloita({ sivu: esi.marker ? esi.marker.page : null, x: esi.marker ? esi.marker.x : null, y: esi.marker ? esi.marker.y : null, tilaId: esi.tilaId || null });
      else if (KLSeuranta.maara()) { view = "seuranta"; render(); }
      else KLSeuranta.aloita(null);
    }
  }
  function mRivi(m) { const b = el(`<button type="button" class="kl-mrivi"><span class="kl-mrivi-t"><b>${esc(m.name)}</b></span></button>`); b.onclick = () => aloita(m.id, null); return b; }
  /* Uusi kirjaus menetelmälle → kamera */
  async function aloita(methodId, kohtaId) {
    if (methodId === "lampokuvaus" || methodId === "seuranta") { aloitaErikois(methodId); return; }
    if (!(await confirmReplacePendingDraft())) return;
    const values = {};
    const avoimet = studyOpenFor(methodId);
    if (kohtaId) values[PLAN_KEY] = kohtaId;
    else if (avoimet.length === 1) values[PLAN_KEY] = avoimet[0].id;
    if (esivalinta.tilaId) values.__tila = esivalinta.tilaId;
    else if (!esivalinta.marker && T().d().viimeisin && T().d().viimeisin.tilaId && T().d().viimeisin.methodId === methodId) { values.__tila = T().d().viimeisin.tilaId; values.__auto = { tila: "edellinen" }; }
    const e = { id: "e" + Date.now() + Math.random().toString(36).slice(2, 7), methodId, author: currentUserName(), values, photos: [], marker: esivalinta.marker ? Object.assign({ color: MARKER_COLORS[0], label: "" }, esivalinta.marker) : null };
    // Näytetyyppi suunnitelman kohdasta ("Näyte, VOC-ilmanäyte")
    const it = values[PLAN_KEY] && studyItemById(values[PLAN_KEY]), m = T().menetelma(methodId);
    const tyyppi = m && (m.fields || []).find((f) => f.id === "tyyppi" && f.type === "select");
    if (it && tyyppi) { const n = T().norm(it.text); const o = (tyyppi.options || []).find((x) => n.includes(T().norm(x).split(/[ ,(]/)[0])); if (o) values.tyyppi = o; }
    esivalinta = {};
    values.__alku = Date.now();
    if (window.KLTaidot) { const o = KLTaidot.oletuksetUuteen(e); if (o.length) KLTaidot.mittari("oletuksia_kaytetty", o.length); }
    editingEntry = e; editingIsNew = true;
    avaaKamera(e, true);
  }
  function aloitaKohdasta(it) { esivalinta = {}; aloita(it.method, it.id); }
  function avaaKamera(entry, uusi) {
    kameraKirjaus = { entry, uusi: !!uusi, paluu: view === "kamera" ? "project" : view };
    if (!uusi) { editingEntry = entry; editingIsNew = false; }
    view = "kamera"; autosave(true); render();
  }
  window.KLNakymat = { tallenna, avaaKamera, piirraPohja, isoPohja, sivunNimi, kaannaPohja, kaantoValikko, get kameraKirjaus() { return kameraKirjaus; } };

  /* ---------- Kirjauksen tiedot ---------- */
  function lomake(app, footer, title) {
    const m = METHODS.find((x) => x.id === editingEntry.methodId);
    if (!m) { view = "project"; editingEntry = null; editingIsNew = false; render(); return; }
    title.textContent = m.name;
    tausta(async () => { if (await leaveEntryForm()) render(); }, "Takaisin kirjauksiin");
    if (window.KLTaidot) { const mu = KLTaidot.muistutukset(m.id); if (mu.length) app.appendChild(el('<div class="kl-muistutus">🔔 ' + mu.map(esc).join("<br>🔔 ") + "</div>")); }
    app.appendChild(lomakeSisalto(m));
    const voi = editingIsNew || canEditEntry(editingEntry);
    footer.innerHTML = '<div class="footer-row">' + (voi ? '<button type="button" class="btn btn-outline kl-cambtn" aria-label="Lisää kuvia kameralla">📷</button>' : "") +
      '<button class="btn btn-primary" id="btnSaveEntry">' + (editingIsNew ? "Tallenna" : voi ? "Valmis" : "Sulje") + "</button>" +
      (voi ? '<button class="btn btn-outline" id="klSeuraava">Tallenna + uusi</button>' : "") + "</div>";
    footer.querySelector("#btnSaveEntry").onclick = () => tallenna(false);
    const s = footer.querySelector("#klSeuraava"); if (s) s.onclick = () => tallenna(true);
    const cam = footer.querySelector(".kl-cambtn"); if (cam) cam.onclick = () => avaaKamera(editingEntry, editingIsNew);
  }
  function lomakeSisalto(m) {
    const e = editingEntry, v = e.values = e.values || {};
    const c = el("<div></div>");
    const tyhjennaVirhe = (ev) => { const h = ev.target.closest && ev.target.closest(".has-error"); if (h) { h.classList.remove("has-error"); h.querySelectorAll(".field-error-msg").forEach((n) => n.remove()); } };
    c.addEventListener("input", tyhjennaVirhe); c.addEventListener("change", tyhjennaVirhe);
    const pb = renderPlanOpenButton(); if (pb) c.appendChild(pb);
    const pl = renderEntryPlanLink(); if (pl) c.appendChild(pl);
    c.appendChild(sijaintiKortti(e));
    // Menetelmän kentät (alkuperäinen kenttien piirto, näyttöehdot ja kenttäohjeet)
    const spec = el(`<div class="card"><h2>${esc(m.name)}</h2></div>`);
    const kaarit = {};
    T().synkTila(editingEntry);
    const piilossa = new Set(T().tilaKentat(m).map((f) => f.id));   // tila tulee Sijainti-kortista
    if (window.KLTaidot) KLTaidot.piilotettavat(m).forEach((id) => piilossa.add(id));   // taidon "älä kysy"
    m.fields.forEach((f) => { const w = renderField(f, v); kaarit[f.id] = w; attachFieldGuide(w, f); spec.appendChild(w); });
    let hyppy = [];
    const nakyvyys = () => {
      if (!editingEntry || !editingEntry.values) return;
      const info = { jumps: {} }, vis = computeFieldVisibility(m.fields, editingEntry.values, info);
      m.fields.forEach((f) => { const w = kaarit[f.id]; if (w) w.style.display = vis[f.id] === false || piilossa.has(f.id) ? "none" : ""; });
      hyppy.forEach((n) => n.remove()); hyppy = [];
      m.fields.forEach((f, i) => { const j = info.jumps[f.id], w = kaarit[f.id]; if (!j || !w || vis[f.id] === false) return; const n = j.to - i - 1; if (n <= 0) return; const note = el(`<div class="jump-note">↷ Vastauksen perusteella ohitetaan ${n} kenttä${n === 1 ? "" : "ä"}</div>`); w.after(note); hyppy.push(note); });
    };
    nakyvyys();
    spec.addEventListener("input", nakyvyys); spec.addEventListener("change", nakyvyys);
    // Sanelusta täytetyt korostetaan; tutkijan muutos tekee arvosta hänen omansa
    const auto = v.__auto || {};
    Object.keys(auto).filter((x) => x.startsWith("k:") && (auto[x] === "sanelu" || auto[x] === "kuva")).forEach((x) => { const w = kaarit[x.slice(2)]; if (w) w.classList.add("kl-saneltu"); });
    spec.addEventListener("input", (ev) => { const id = ev.target.id || ""; if (id.startsWith("fld_") && v.__auto) { delete v.__auto["k:" + id.slice(4)]; const w = ev.target.closest(".kl-saneltu"); if (w) w.classList.remove("kl-saneltu"); } });
    c.appendChild(spec);
    // Lisähuomiot: kirjoitettu ja saneltu teksti tulkitaan
    const note = el('<div class="card"><h2>Lisähuomiot</h2></div>');
    const hw = renderField({ id: "huomiot", label: "Vapaa huomio (valinnainen)", type: "textarea" }, v);
    note.appendChild(hw);
    c.appendChild(note);
    const tulkintaKentat = [T().tekstikentta(m)];
    tulkintaKentat.forEach((id) => {
      const i = c.querySelector("#fld_" + CSS.escape(id));
      if (!i) return;
      i.addEventListener("change", () => {
        v[id] = i.value;
        const l = T().tulkitse(editingEntry, "", false);
        if (l.length) { toast("Täytettiin: " + l.slice(0, 4).join(", ")); scheduleAutosave(); const y = window.scrollY; render(); window.scrollTo(0, y); }
      });
    });
    // Valokuvat: vain pikkukuvat; napautus suurentaa, piirrä tai poista
    const rakenna = () => {
      const pc = el(`<div class="card"><h2>Valokuvat <span class="badge">${e.photos.length}</span></h2></div>`);
      if (!e.photos.length) pc.appendChild(el('<div class="hint" style="margin:0">Ei kuvia. Lisää kuvia alapalkin kamerasta 📷.</div>'));
      else {
        const g = el('<div class="kl-kuvat"></div>');
        e.photos.forEach((p, i) => {
          const t = el(`<button type="button" class="kl-kuva thumb" aria-label="Avaa kuva ${i + 1}"></button>`);
          appendPhotoToThumb(t, p);
          t.appendChild(el('<span class="kl-kuva-n">' + (i + 1) + "</span>"));
          t.onclick = () => openPhotoViewer(e, p, afterPhotoChange);
          g.appendChild(t);
        });
        pc.appendChild(g);
      }
      return pc;
    };
    let pcEl = rakenna();
    c.appendChild(pcEl);
    refreshPhotoCard = () => { const n = rakenna(); pcEl.replaceWith(n); pcEl = n; };
    if (!editingIsNew && !canEditEntry(e)) {
      const n = el(`<div class="card" role="note" style="background:#fff7e0;border-color:#e5c76b;">Tämän merkinnän on tehnyt <strong>${esc(e.author || "")}</strong>. Vain tekijä voi muokata tai poistaa sen.</div>`);
      c.insertBefore(n, c.firstChild); c.inert = true; n.inert = false; return c;
    }
    if (!editingIsNew) { const del = el('<div class="card"><button type="button" class="btn btn-danger btn-block">Poista kirjaus…</button></div>'); del.querySelector("button").onclick = () => deleteCurrentEntry(false); c.appendChild(del); }
    return c;
  }
  /* Sijainti: Valitse sijainti pohjakuvasta + tilatunnus (ilman pohjakuvaa vain tilatunnus) */
  function sijaintiKortti(e) {
    const v = e.values, k = T().d(), t = T().tila(v.__tila);
    const c = el(`<div class="card kl-sijainti"><h2>Sijainti</h2>
      ${floorPlanBlob ? '<button type="button" class="kl-tilanappi' + (t || e.marker ? "" : " kl-puuttuu") + '" data-pohja><span class="i">📍</span><span class="grow"><small>Valitse sijainti pohjakuvasta</small>' + esc(e.marker ? (t ? T().tilaNimi(t) + " · " : "") + "kohta merkitty" + (k.kerrokset.length > 1 ? " (" + sivunNimi(e.marker.page || 1) + ")" : "") : t ? T().tilaNimi(t) + " · kohta merkitsemättä" : "Ei valittu") + '</span><span class="kl-nuoli">›</span></button>' : ""}
      <label for="klTila">Tilatunnus${v.__auto && v.__auto.tila === "sanelu" ? ' <span class="kl-tag">sanelusta</span>' : ""}</label>
      <input type="text" id="klTila" list="klTilat" autocomplete="off" placeholder="esim. 104 tai 104 Makuuhuone" value="${esc(t ? T().tilaNimi(t) : "")}">
      <datalist id="klTilat">${k.tilat.slice(0, 500).map((x) => '<option value="' + esc(T().tilaNimi(x)) + '">').join("")}</datalist></div>`);
    const pohja = c.querySelector("[data-pohja]");
    if (pohja) pohja.onclick = () => isoPohja({ sivu: (e.marker && e.marker.page) || pkSivu, otsikko: "Napauta kirjauksen kohta", alkuZoom: e.marker ? { x: e.marker.x, y: e.marker.y, z: 2.5 } : null, klik: (p) => {
      e.marker = Object.assign({ color: (e.marker && e.marker.color) || MARKER_COLORS[0], label: (e.marker && e.marker.label) || "" }, { x: p.x, y: p.y, page: p.sivu });
      if (p.tila) { v.__tila = p.tila.id; if (v.__auto) delete v.__auto.tila; }
      scheduleAutosave(); render();
    }, avaa: () => {} });
    const ti = c.querySelector("#klTila");
    ti.onchange = () => {
      const tt = T().tilaTekstista(ti.value, true);
      v.__tila = tt ? tt.id : ""; if (v.__auto) delete v.__auto.tila;
      if (tt && tt.kasin && !tt.pos) toast("Uusi tila: " + T().tilaNimi(tt));
      scheduleAutosave(); render();
    };
    return c;
  }
  /* Tallennus: puuttuvat pakolliset tiedot eivät estä tallennusta (täydennetään Purussa) */
  async function tallenna(seuraava) {
    const e = editingEntry; if (!e) return;
    if (!editingIsNew && !canEditEntry(e)) { view = "project"; editingEntry = null; render(); return; }
    const m = METHODS.find((x) => x.id === e.methodId);
    if (studyPlanLinkMissing()) { toast("Valitse, mihin suunnitelman kohtaan kirjaus kuuluu, tai ”Ei suunnitelmassa”"); const lc = document.getElementById("spLinkCard"); if (lc) { lc.classList.add("has-error"); lc.scrollIntoView({ behavior: "smooth", block: "center" }); } return; }
    if (window.LukulaiteOcr) {
      const oc = LukulaiteOcr.checkBeforeSave(m.fields, e.values || {});
      if (oc.pending) { toast("Odota hetki – " + oc.pending + (oc.pending === 1 ? " kuva" : " kuvaa") + " vielä luettavana"); return; }
    }
    T().synkTila(e);
    const piilotetut = new Set(T().tilaKentat(m).map((f) => f.id));
    const taidonPiilot = window.KLTaidot ? KLTaidot.piilotettavat(m) : new Set();
    taidonPiilot.forEach((id) => piilotetut.add(id));
    const puuttuu = findMissingRequired(e, m).filter((f) => !piilotetut.has(f.id));
    if (puuttuu.length) {
      showFieldErrors(puuttuu.map((f) => [f, "Pakollinen tieto puuttuu"]));
      const ok = await AppUI.confirm({ title: "Puuttuu: " + puuttuu.map((f) => f.label).slice(0, 4).join(", "), text: "Voit täydentää puuttuvat tiedot myöhemmin Purku ja raportti -kohdassa.", ok: "Tallenna silti", cancel: "Täydennä nyt" });
      if (!ok) return;
    }
    clearFieldErrors();
    const oliUusi = editingIsNew && !entries.includes(e);
    if (window.KLTaidot && oliUusi) {
      try { KLTaidot.kirjausTallennettu(e, { puuttuvat: puuttuu, silti: puuttuu.length > 0, kestoMs: e.values.__alku ? Date.now() - e.values.__alku : 0, piilotetut: taidonPiilot }); } catch (err) { console.warn("Opit", err); }
    }
    if (editingIsNew && !entries.includes(e)) entries.push(e);
    T().d().viimeisin = { tilaId: e.values.__tila || null, methodId: e.methodId };
    const nro = entries.indexOf(e) + 1;
    autosave();
    view = "project"; editingEntry = null; editingIsNew = false;
    if (seuraava) { esivalinta = { tilaId: e.values.__tila || null }; toast(nro + ". kirjaus tallennettu"); view = "methodSelect"; }
    else window.__klJalkiToast = nro + ". kirjaus tallennettu";
    render();
  }

  /* ---------- Muistiinpanot ---------- */
  function muistio(app, footer, title) {
    const k = T().d();
    title.textContent = "Muistiinpanot";
    tausta(() => { view = "project"; render(); }, "Takaisin kohteeseen");
    const c = el(`<div class="card"><h2>Uusi muistiinpano</h2><div class="kl-sanelukentta"><textarea id="klMuistioTxt" rows="4" placeholder="Kirjoita tai sanele muistiinpano"></textarea></div>
      <label class="setting-row"><input type="checkbox" id="klKuultu"> Tilaaja tai käyttäjä kertoi</label>
      <label for="klMuistioTila">Tila (valinnainen)</label><input type="text" id="klMuistioTila" list="klTilat2" autocomplete="off" placeholder="esim. 104">
      <datalist id="klTilat2">${k.tilat.slice(0, 500).map((x) => '<option value="' + esc(T().tilaNimi(x)) + '">').join("")}</datalist>
      <button type="button" class="btn btn-primary btn-block" style="margin-top:12px" id="klMuistioTallenna">Tallenna muistiinpano</button>
      <div class="hint">Ei henkilöiden nimiä eikä yksilöityjä terveystietoja.</div></div>`);
    app.appendChild(c);
    const ta = c.querySelector("#klMuistioTxt");
    attachDictation(ta.parentElement, ta);
    c.querySelector("#klMuistioTallenna").onclick = () => {
      const teksti = ta.value.trim();
      if (!teksti) { toast("Kirjoita ensin muistiinpano"); return; }
      const tt = T().tilaTekstista(c.querySelector("#klMuistioTila").value, true);
      k.muistio.unshift({ id: T().uid("n"), teksti, kuultu: c.querySelector("#klKuultu").checked, tilaId: tt ? tt.id : null, aika: new Date().toISOString(), tekija: currentUserName() });
      autosave(); toast("Muistiinpano tallennettu"); render();
    };
    if (k.muistio.length) {
      const l = el(`<div class="card"><h2>Muistiinpanot <span class="badge">${k.muistio.length}</span></h2></div>`);
      k.muistio.forEach((n) => {
        const t = T().tila(n.tilaId), d = new Date(n.aika);
        const r = el(`<div class="kl-muistio"><div class="hint" style="margin:0">${esc(d.toLocaleDateString("fi-FI") + " " + d.getHours() + "." + String(d.getMinutes()).padStart(2, "0") + (t ? " · " + T().tilaNimi(t) : ""))}${n.kuultu ? ' · <span class="kl-kuultu">Tilaaja kertoi</span>' : ""}</div><div>${esc(n.teksti)}</div></div>`);
        r.onclick = () => AppUI.sheet("Muistiinpano", [{ label: "Poista muistiinpano", icon: "🗑", danger: true, onSelect: async () => { if (await AppUI.confirm({ title: "Poistetaanko muistiinpano?", text: n.teksti.slice(0, 120), ok: "Poista", cancel: "Peruuta", danger: true })) { k.muistio = k.muistio.filter((x) => x !== n); autosave(); render(); } } }]);
        l.appendChild(r);
      });
      app.appendChild(l);
    }
  }

  /* ---------- Yleiskuvat ---------- */
  const ykUrl = new Map();
  function urlYk(y) { if (!ykUrl.has(y.id) && y.blob instanceof Blob) ykUrl.set(y.id, URL.createObjectURL(y.blob)); return ykUrl.get(y.id) || ""; }
  function yleiskuvat(app, footer, title) {
    const k = T().d();
    title.textContent = "Yleiskuvat";
    tausta(() => { view = "project"; render(); }, "Takaisin kohteeseen");
    const c = el(`<div class="card"><h2>Yleiskuvat <span class="badge">${k.yleiskuvat.length}</span></h2><div class="kl-kuvat"></div></div>`);
    const g = c.querySelector(".kl-kuvat");
    k.yleiskuvat.forEach((y, i) => {
      const t = T().tila(y.tilaId);
      const b = el(`<button type="button" class="kl-kuva"><img src="${urlYk(y)}" alt="Yleiskuva ${i + 1}"><span class="kl-kuva-n">${esc(t ? t.tunnus || t.nimi : String(i + 1))}</span></button>`);
      b.onclick = () => AppUI.sheet("Yleiskuva " + (i + 1) + (t ? " · " + T().tilaNimi(t) : ""), [
        { label: "Avaa suurena", icon: "🔍", onSelect: () => window.open(urlYk(y), "_blank") },
        { label: "Poista yleiskuva", icon: "🗑", danger: true, onSelect: async () => { if (await AppUI.confirm({ title: "Poistetaanko yleiskuva?", text: "Kuvaa ei voi palauttaa.", ok: "Poista", cancel: "Peruuta", danger: true })) { k.yleiskuvat.splice(i, 1); autosave(); render(); } } }
      ]);
      g.appendChild(b);
    });
    app.appendChild(c);
    footer.innerHTML = '<button type="button" class="btn btn-primary btn-block">📷 Ota yleiskuvia</button>';
    footer.querySelector("button").onclick = () => { kameraKirjaus = { yk: true, sijainti: {}, paluu: "yleiskuvat" }; view = "kamera"; render(); };
  }

  /* ---------- Pohjakuvan merkinnät ---------- */
  function pohjaMerkinnat(app, footer, title) {
    const k = T().d();
    title.textContent = "Pohjakuvan merkinnät";
    tausta(() => { view = "project"; render(); }, "Takaisin kohteeseen");
    app.appendChild(renderFloorPlanCard());
    if (floorPlanBlob && typeof exportFloorPlanPdf === "function") {
      const b = el('<button type="button" class="btn btn-outline btn-block" style="margin-bottom:12px">⬇ Pohjakuva merkintöineen (PDF)</button>');
      b.onclick = () => exportFloorPlanPdf(); app.appendChild(b);
    }
    if (k.tilat.length) {
      const c = el(`<div class="card"><h2>Tilat <span class="badge">${k.tilat.length}</span></h2></div>`);
      k.tilat.forEach((t) => {
        const n = entries.filter((e) => e.values && e.values.__tila === t.id).length;
        c.appendChild(el(`<div class="kl-tilarivi"><span class="grow">${esc(T().tilaNimi(t))}${t.sivu && k.kerrokset.length > 1 ? ' <span class="hint">· ' + esc(sivunNimi(t.sivu)) + "</span>" : ""}</span><span class="sp-cnt">${n ? n + " kirjausta" : "–"}</span></div>`));
      });
      app.appendChild(c);
    }
  }

  /* ---------- Purku ja raportti ---------- */
  function purku(app, footer, title) {
    const k = T().d();
    title.textContent = "Purku ja raportti";
    tausta(() => { view = "project"; render(); }, "Takaisin kohteeseen");
    const puut = entries.map((e, i) => {
      const m = T().menetelma(e.methodId); if (m) T().synkTila(e);
      const tk = new Set(T().tilaKentat(m).map((f) => f.id));
      if (window.KLTaidot && m) KLTaidot.piilotettavat(m).forEach((id) => tk.add(id));
      let p = m ? findMissingRequired(e, m).filter((f) => !tk.has(f.id)) : [];
      // Taidon "kysy": ei pakollinen, mutta raporttia varten pyydetty
      if (window.KLTaidot && m) { const ky = KLTaidot.kysyttavat(m); m.fields.forEach((f) => { const x = (e.values || {})[f.id]; if (ky.has(f.id) && !tk.has(f.id) && !p.includes(f) && (x == null || String(x).trim() === "" || (Array.isArray(x) && !x.length))) p.push(f); }); }
      return { e, i, m, p };
    });
    const kesken = puut.filter((x) => x.p.length || !x.e.values.__tila && !x.e.marker);
    const perus = [!k.raportti ? "raporttityyppi" : "", !project.projektinumero ? "projektinumero" : "", !project.tutkija ? "tutkija" : ""].filter(Boolean);
    const avoimet = studyPlan.items.filter((it) => { const s = studyItemState(it); return s === "open" || s === "part"; });
    app.appendChild(el(`<div class="card"><div class="sp-head"><h2 style="margin:0">Valmiina</h2><span class="sp-big">${entries.length - kesken.length}/${entries.length}</span></div>
      <div class="sp-progress"><span style="width:${entries.length ? Math.round(100 * (entries.length - kesken.length) / entries.length) : 0}%"></span></div>
      <div class="hint">Täydennä kesken jääneet kirjaukset ja vie aineisto raportointipakettina. Paketista tehdään raporttiluonnos.</div></div>`));
    if (perus.length) { const c = el(`<div class="card"><h2>Kohteen tiedot</h2><div>Puuttuu: ${esc(perus.join(", "))}</div><button type="button" class="btn btn-outline btn-sm" style="margin-top:8px">Täydennä</button></div>`); c.querySelector("button").onclick = () => { k.muokkaus = true; view = "project"; render(); }; app.appendChild(c); }
    if (kesken.length) {
      const c = el(`<div class="card"><h2>Täydennettävät kirjaukset <span class="badge">${kesken.length}</span></h2></div>`);
      kesken.forEach((x) => {
        const r = el(`<button type="button" class="kl-mrivi"><span class="kl-mrivi-t"><b>${x.i + 1}. ${esc(T().otsikko(x.e))}</b><small>Puuttuu: ${esc(x.p.map((f) => f.label).concat(!x.e.values.__tila && !x.e.marker ? ["tila"] : []).join(", "))}</small></span><span class="kl-nuoli">›</span></button>`);
        r.onclick = () => { editingEntry = x.e; editingIsNew = false; view = "entryForm"; render(); };
        c.appendChild(r);
      });
      app.appendChild(c);
    }
    if (avoimet.length) app.appendChild(el(`<div class="card"><h2>Tarkistuslistan avoimet kohdat <span class="badge">${avoimet.length}</span></h2><ul class="kl-huom">${avoimet.map((it) => "<li>" + esc(it.text) + (it.method ? " · " + studyItemCount(it) + "/" + it.target : "") + "</li>").join("")}</ul><div class="hint">Avoimet kohdat listataan pakettiin raportoinnissa täydennettäviksi tai rajauksiksi.</div></div>`));
    if (!kesken.length && !perus.length && entries.length) app.appendChild(el('<div class="card" style="background:#eef6ee;border-color:#cfe3cf">✓ Ei puutteita. Aineisto on valmis vietäväksi.</div>'));
    footer.innerHTML = '<button type="button" class="btn btn-primary btn-block" id="klVie">⬇ Vie raportointipaketti (ZIP)</button>';
    footer.querySelector("#klVie").onclick = async () => {
      if (!entries.length && !k.yleiskuvat.length && !k.muistio.length && !k.lampo.pisteet.length && !(window.KLSeuranta && KLSeuranta.maara())) { toast("Kohteessa ei ole vielä kirjauksia"); return; }
      if (window.KLVienti) await KLVienti.vie();
    };
  }
})();
