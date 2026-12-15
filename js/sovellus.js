/* =========================================================================
   sovellus.js – Kenttälomakkeen näkymät
   Rakenne kuten alkuperäisessä Kenttälomakkeessa:
     Etusivu → Kohde → Uusi kirjaus (menetelmä) → Kirjauslomake
   Nopeutus Kirjurista:
     - sanelu täyttää menetelmän, tilan ja kentät (myös kamerassa)
     - kamera lomakkeen päällä: kuvat peräkkäin poistumatta lomakkeelta
     - Kuva ensin: kuvaa ja sanele, menetelmä tunnistetaan jälkikäteen
     - tarkistuslistan rivi avaa suoraan oikean lomakkeen
     - Tallenna + uusi: sama menetelmä ja tila, seuraava tunnus (RH2, MIK3 …)
     - lähtötietopaketti: kohde, tarkistuslista, tilat ja pohjakuva valmiina
     - raportointipaketti (ZIP) raporttiluonnosta varten
   ========================================================================= */
(function () {
  "use strict";
  const { esc, toast, panel, pvm } = UI;
  const app = () => document.getElementById("app");
  const footer = () => document.getElementById("footer");
  const PIILOSSA = (m) => m.piilotettu || m.seuranta || m.kuntoarvio || m.akk || m.lomake;
  let luonnos = null;          // tallentamaton uusi kirjaus (ei numeroa ennen ensimmäistä sisältöä)
  let paluuUusi = null;        // menetelmävalinnan esitäyttö (Kuva ensin / sanelu)

  /* ---------------- Yläpalkki ---------------- */
  function yla(otsikko, paluu) {
    document.getElementById("topTitle").textContent = otsikko;
    const b = document.getElementById("tbBack");
    b.style.visibility = paluu ? "visible" : "hidden";
    b.onclick = paluu ? () => { location.hash = paluu; } : null;
    document.getElementById("tbLogo").style.display = paluu ? "none" : "";
  }
  function tilaChip() {
    const s = document.getElementById("syncStatus");
    s.className = "sync-status ok"; s.textContent = "✓ Tallessa laitteella";
    s.onclick = () => window.AppUI.choose({ title: "Tallennus", text: "Kaikki tiedot tallentuvat heti tähän puhelimeen, myös ilman verkkoyhteyttä. Vie raportointipaketti kohteen lopuksi (Vie).", actions: [{ label: "Selvä", value: 1, primary: true }] });
  }

  /* ---------------- Etusivu ---------------- */
  async function etusivu() {
    yla("Kenttälomakkeet", null);
    const kohteet = (await DB.all("kohteet")).sort((a, b) => (b.updated || 0) - (a.updated || 0));
    const nimi = String(Asetukset.get("tutkija.nimi") || "");
    const lkm = {};
    for (const k of kohteet) lkm[k.id] = (await DB.byKohde("havainnot", k.id)).length;
    app().innerHTML =
      (kohteet.length ? '<div class="kl-osio">Kesken olevat</div>' + kohteet.map((k) =>
        '<div class="entry-card tappable kl-kohde" data-k="' + k.id + '"><div class="entry-main"><div class="entry-title">' + esc(k.nimi || "Nimetön kohde") + "</div>" +
        '<div class="entry-sub">' + esc([pvm(k.pvm), k.tutkija].filter(Boolean).join(" · ")) + '</div><div class="entry-meta">' + lkm[k.id] + " kirjausta" +
        (k.suunnitelma.length ? " · tarkistuslista " + k.suunnitelma.length + " kohtaa" : "") + '</div></div><button type="button" class="entry-more" data-kmore="' + k.id + '" aria-label="Kohteen toiminnot">⋯</button></div>').join("") : "") +
      '<div class="kl-osio">Aloita uusi</div>' +
      '<button type="button" class="card kl-aloita" data-uusi><span class="kl-ikoni">💧</span><span><b>Kosteus- ja sisäilmatekninen kuntotutkimus</b><small>Kenttätutkimus</small></span><span class="kl-nuoli">›</span></button>' +
      '<button type="button" class="card kl-aloita" data-paketti><span class="kl-ikoni">📦</span><span><b>Tuo lähtötietopaketti</b><small>Kohde, tarkistuslista, tilat ja pohjakuva valmiiksi</small></span><span class="kl-nuoli">›</span></button>' +
      '<details class="card more-menu"><summary><h2 style="margin:0">Asetukset</h2></summary><div class="more-body">' +
        '<label for="asNimi">Tutkijan nimi</label><input type="text" id="asNimi" value="' + esc(nimi) + '" placeholder="Etunimi Sukunimi">' +
        '<label>Mikrofonipainike</label><div class="chip-group" data-tapa>' + [["pida", "Pidä pohjassa"], ["napauta", "Napauta päälle ja pois"]].map(([v, l]) => '<button type="button" class="chip" data-v="' + v + '" aria-checked="' + (Asetukset.get("sanelu.tapa") === v) + '">' + l + "</button>").join("") + "</div>" +
        '<p class="hint">Demoversio: tiedot ovat vain tässä puhelimessa. Ei kirjautumista eikä pilveä.</p></div></details>';
    footer().innerHTML = "";
    const r = app();
    r.onclick = async (e) => {
      const more = e.target.closest("[data-kmore]");
      if (more) {
        const k = kohteet.find((x) => x.id === more.dataset.kmore);
        window.AppUI.sheet(k.nimi || "Kohde", [{ label: "Avaa", icon: "›", onSelect: () => { location.hash = "#/k/" + k.id; } },
          { label: "Poista kohde tältä laitteelta", icon: "🗑", danger: true, onSelect: async () => {
            if (!(await UI.confirmSheet({ title: "Poistetaanko kohde?", text: "Kohde, sen kirjaukset ja kuvat poistetaan tästä puhelimesta. Vie raportointipaketti ensin, jos tiedot tarvitaan.", ok: "Poista kohde", cancel: "Peruuta", danger: true }))) return;
            for (const h of await DB.byKohde("havainnot", k.id)) await DB.del("havainnot", h.id);
            for (const f of await DB.byKohde("tiedostot", k.id)) await DB.del("tiedostot", f.id);
            await DB.del("kohteet", k.id); if (S.kohde && S.kohde.id === k.id) S.kohde = null;
            etusivu();
          } }]);
        return;
      }
      const kk = e.target.closest("[data-k]");
      if (kk) { location.hash = "#/k/" + kk.dataset.k; return; }
      if (e.target.closest("[data-uusi]")) {
        const k = Model.newKohde({}); await DB.put("kohteet", k); location.hash = "#/k/" + k.id; return;
      }
      if (e.target.closest("[data-paketti]")) { const k = await Paketti.valitseJaTuo(null); if (k) location.hash = "#/k/" + k.id; return; }
      const t = e.target.closest("[data-tapa] [data-v]");
      if (t) { Asetukset.set("sanelu.tapa", t.dataset.v); r.querySelectorAll("[data-tapa] [data-v]").forEach((x) => x.setAttribute("aria-checked", String(x === t))); }
    };
    const ni = document.getElementById("asNimi");
    ni.onchange = () => { Asetukset.set("tutkija.nimi", ni.value.trim()); toast("Nimi tallennettu"); };
  }

  /* ---------------- Kohde ---------------- */
  function kohdeKortti(k, muokkaa) {
    const valmis = k.nimi && k.tutkija && !muokkaa;
    if (valmis) return '<div class="card kl-tiivis"><div class="kl-tiivis-r"><div><h2 style="margin:0 0 2px">Kohde</h2><div class="entry-title">' + esc(k.nimi) + "</div>" +
      '<div class="entry-sub">' + esc([k.osoite, k.tilaaja && "tilaaja " + k.tilaaja, k.projektinro && "projekti " + k.projektinro].filter(Boolean).join(" · ")) + "</div>" +
      '<div class="entry-meta">' + esc([k.tutkija, pvm(k.pvm)].filter(Boolean).join(" · ")) + '</div></div><button type="button" class="btn btn-sm btn-outline" data-a="muokkaa">Muokkaa</button></div></div>';
    const f = (id, l, v, ph, req, type) => '<label for="' + id + '">' + l + (req ? ' <span class="req">*</span>' : "") + '</label><input type="' + (type || "text") + '" id="' + id + '" data-kf="' + id.slice(1) + '" value="' + esc(v || "") + '" placeholder="' + esc(ph || "") + '">';
    return '<div class="card"><h2>Kohde</h2>' + f("knimi", "Kohteen nimi", k.nimi, "esim. As Oy Esimerkki, A 3", true) +
      f("kosoite", "Osoite", k.osoite, "Katuosoite, postinumero ja kunta") + f("ktilaaja", "Tilaaja", k.tilaaja, "Tilaajan nimi") +
      f("kprojektinro", "Projektinumero", k.projektinro, "esim. 26XXXX") + f("ktutkija", "Tutkijan nimi", k.tutkija, "Etunimi Sukunimi", true) +
      f("kpvm", "Päivämäärä", k.pvm, "", false, "date") + '<button type="button" class="btn btn-outline btn-block" data-a="kvalmis" style="margin-top:12px">Valmis</button></div>';
  }
  function tarkistuslista(k) {
    if (!k.suunnitelma.length) return '<div class="card"><h2>Tutkimussuunnitelman tarkistuslista</h2><p class="hint">Kokoa tutkimussuunnitelmasta tarkistuslista tai tuo lähtötietopaketti. Rivin napautus aloittaa kirjauksen suoraan oikealla lomakkeella.</p>' +
      '<div class="kl-rivi2"><button type="button" class="btn btn-outline" data-a="kokoa">Kokoa tarkistuslista</button><button type="button" class="btn btn-outline" data-a="paketti">Tuo lähtötietopaketti</button></div></div>';
    const e = Model.edistyminen();
    // Kentällä näkyvät avoimet kohdat; valmiit ja loput avautuvat Näytä kaikki -painikkeesta
    const kaikki = tarkistuslista.kaikki === k.id;
    const avoimet = k.suunnitelma.filter((p) => !Model.kohtaValmis(p));
    const nayta = kaikki ? k.suunnitelma : avoimet.slice(0, 5);
    return '<div class="card"><div class="sp-head"><h2 style="margin:0">Tarkistuslista</h2><span class="sp-big">' + e.done + "/" + e.all + "</span></div>" +
      '<div class="sp-progress"><div class="sp-bar" style="width:' + (e.all ? Math.round(e.done / e.all * 100) : 0) + '%"></div></div>' +
      (!nayta.length ? '<p class="hint">Kaikki tarkistuslistan kohdat on tehty.</p>' : "") +
      nayta.map((p) => {
        const ok = Model.kohtaValmis(p), od = Model.kohtaOdottaa(p);
        return '<button type="button" class="sp-item' + (ok ? " kl-ok" : "") + '" data-p="' + p.id + '"><span class="sp-st">' + (ok ? "✓" : od ? "…" : "") + '</span><span class="sp-body"><span class="sp-t">' + esc(M.menetelma(p.menetelma).nimi) + "</span>" +
          (p.kuvaus ? '<span class="sp-m">' + esc(p.kuvaus) + "</span>" : "") + (od ? '<span class="sp-reason">Vaihe ' + p.vaihe + ": " + esc(p.odottaa.ehto) + "</span>" : "") + "</span>" +
          '<span class="sp-cnt">' + Model.kohtaTehty(p) + "/" + (p.maara || 1) + (p.naytteet ? "<br>näytt. " + Model.kohtaNaytteet(p) + "/" + p.naytteet : "") + "</span></button>";
      }).join("") + '<div class="kl-rivi2">' + (nayta.length < k.suunnitelma.length ? '<button type="button" class="btn btn-ghost" data-a="kaikki">Näytä kaikki (' + k.suunnitelma.length + ")</button>" : kaikki ? '<button type="button" class="btn btn-ghost" data-a="kaikki">Näytä vain avoimet</button>' : "") +
      '<button type="button" class="btn btn-ghost" data-a="kokoa">Muokkaa listaa</button></div></div>';
  }
  function liitteet(k) {
    const pohjat = k.kerrokset.filter((e) => e.pohja);
    const chips = [k.lahtotiedot ? "📦 Lähtötiedot" : "📦 Ei lähtötietoja", pohjat.length ? "🗺 Pohjakuva" : "🗺 Ei pohjakuvaa", k.tilat.length ? k.tilat.length + " tilaa" : ""].filter(Boolean);
    return '<details class="card att"' + (!k.lahtotiedot && !pohjat.length ? " open" : "") + '><summary><span><b>Lähtötiedot ja pohjakuva</b><span class="att-chips">' + chips.map((c) => "<span>" + esc(c) + "</span>").join("") + '</span></span></summary><div class="att-body">' +
      (k.huomiot.length ? '<div class="kl-label">Huomioitavaa (' + k.huomiot.length + ')</div><ul class="kl-huom">' + k.huomiot.map((h) => "<li>" + esc(h.teksti) + "</li>").join("") + "</ul>" : "") +
      (k.aiemmat.length ? '<div class="kl-label">Aiemmat tutkimukset (' + k.aiemmat.length + ')</div><ul class="kl-huom">' + k.aiemmat.map((a) => "<li><b>" + esc([a.raportti, a.pvm].filter(Boolean).join(" ")) + "</b> " + esc(a.teksti) + (a.tilat && a.tilat.length ? " (" + esc(a.tilat.join(", ")) + ")" : "") + "</li>").join("") + "</ul>" : "") +
      pohjat.map((e) => '<div class="kl-label">Pohjakuva · ' + esc(e.nimi) + '</div><img class="kl-pohja-esikatselu" src="' + Model.url(e.pohja) + '" alt="">').join("") +
      '<div class="kl-rivi2" style="margin-top:10px"><button type="button" class="btn btn-outline" data-a="paketti">Tuo lähtötietopaketti</button><button type="button" class="btn btn-outline" data-a="pohja">Lisää pohjakuva</button></div></div></details>';
  }
  function kirjausRivi(h) {
    const m = M.menetelma(h.menetelma), t = Model.tila(h.sijainti.tilaId), puute = Vienti.puuttuvat(h);
    const p = Model.kohta(h.suunnitelmaId), emo = h.emo && Model.havainto(h.emo);
    const meta = [h.kuvat.length ? "📷 " + h.kuvat.length : "", h.sijainti.piste ? "📍" : "", emo ? "↳ " + UI.nro(emo) : "", p ? "📋 tarkistuslista" : ""].filter(Boolean).join("  ·  ");
    return '<div class="entry-card tappable" data-h="' + h.id + '">' + (h.kuvat[0] ? '<img class="kl-th" src="' + Model.url(h.kuvat[0]) + '" alt="">' : "") +
      '<div class="entry-main"><div class="entry-title">' + UI.nro(h) + ". " + esc(m.nimi) + (h.kentat.tunnus ? " – " + esc(h.kentat.tunnus) : "") + "</div>" +
      '<div class="entry-sub">' + esc(Model.sijaintiTeksti(h.sijainti) || "Tila valitsematta") + "</div>" +
      (h.sanelu ? '<div class="entry-meta kl-sanelu-rivi">' + esc(h.sanelu.slice(0, 90)) + (h.sanelu.length > 90 ? "…" : "") + "</div>" : "") +
      (meta ? '<div class="entry-meta">' + esc(meta) + "</div>" : "") +
      (puute.length ? '<span class="entry-warn">⚠ Puuttuu: ' + esc(puute.join(", ")) + "</span>" : "") +
      '</div><button type="button" class="entry-more" data-hmore="' + h.id + '" aria-label="Kirjauksen toiminnot">⋯</button></div>';
  }
  async function kohde(id) {
    if (!(await Model.loadKohde(id))) { location.hash = "#/"; return; }
    const k = S.kohde;
    luonnos = null; paluuUusi = null;
    await Model.ensureUrls(S.havainnot.map((h) => h.kuvat[0]).concat(k.kerrokset.map((e) => e.pohja), k.yleiskuvat.slice(-4).map((y) => y.kuva)).filter(Boolean));
    yla(k.nimi || "Kohteen tiedot", "#/");
    const muokkaa = kohde.muokkaa === k.id;
    app().innerHTML = kohdeKortti(k, muokkaa) + tarkistuslista(k) + liitteet(k) +
      '<div class="card"><h2>Tehdyt kirjaukset <span class="badge">' + S.havainnot.length + "</span></h2>" +
      (S.havainnot.length ? S.havainnot.map(kirjausRivi).join("") : '<div class="empty">Ei vielä kirjauksia.<br>Aloita painamalla ”+ Uusi kirjaus” tai kuvaa ensin 📷.</div>') + "</div>" +
      '<div class="card"><h2>Yleiskuvat <span class="badge">' + k.yleiskuvat.length + "</span></h2>" +
      (k.yleiskuvat.length ? '<div class="kl-yk-rivi" data-a="ykn">' + k.yleiskuvat.slice(-4).map((y) => '<img src="' + Model.url(y.kuva) + '" alt="">').join("") + "</div>" : '<p class="hint">Julkisivut ja tilojen yleisnäkymät ilman kirjausta.</p>') +
      '<div class="kl-rivi2"><button type="button" class="btn btn-outline" data-a="yk">📷 Ota yleiskuvia</button>' + (k.yleiskuvat.length ? '<button type="button" class="btn btn-outline" data-a="ykn">Näytä kaikki</button>' : "") + "</div></div>" +
      '<div class="card"><h2>Muistiinpanot <span class="badge">' + (k.muistiinpanot || []).length + "</span></h2>" +
      (k.muistiinpanot || []).map((n) => '<div class="kl-muistio" data-n="' + n.id + '">' + (n.lahde === "tilaaja" ? '<span class="kl-kuultu">Tilaaja kertoi</span> ' : "") + esc(n.teksti) + "</div>").join("") +
      '<button type="button" class="btn btn-outline btn-block" data-a="muistio">+ Muistiinpano tai tilaajan kertoma</button></div>' +
      '<details class="card more-menu"><summary><h2 style="margin:0">Lisää toimintoja</h2></summary><div class="more-body">' +
        '<button type="button" class="btn btn-outline btn-block" data-a="vie">⬇ Raportointipaketti (ZIP)</button>' +
        '<button type="button" class="btn btn-ghost btn-block" data-a="poista" style="margin-top:8px">Poista kohde tältä laitteelta</button></div></details>';
    footer().innerHTML = '<div class="footer-row"><button type="button" class="btn btn-primary" data-f="uusi">+ Uusi kirjaus</button>' +
      '<button type="button" class="btn btn-outline cam" data-f="kuva" aria-label="Kuva ensin">📷</button>' +
      (S.havainnot.length ? '<button type="button" class="btn btn-outline" data-f="vie">⬇ Vie</button>' : "") + "</div>";
    footer().onclick = (e) => {
      const f = e.target.closest("[data-f]"); if (!f) return;
      if (f.dataset.f === "uusi") location.hash = "#/k/" + k.id + "/uusi";
      if (f.dataset.f === "kuva") kuvaEnsin();
      if (f.dataset.f === "vie") vie();
    };
    const r = app();
    r.oninput = (e) => { const t = e.target.closest("[data-kf]"); if (t) { k[t.dataset.kf] = t.value; tallennaKohde(); if (t.dataset.kf === "nimi") yla(k.nimi || "Kohteen tiedot", "#/"); } };
    r.onclick = async (e) => {
      const hm = e.target.closest("[data-hmore]");
      if (hm) { kirjausValikko(Model.havainto(hm.dataset.hmore)); return; }
      const h = e.target.closest("[data-h]");
      if (h) { location.hash = "#/k/" + k.id + "/h/" + h.dataset.h; return; }
      const p = e.target.closest("[data-p]");
      if (p) { aloitaKohdasta(Model.kohta(p.dataset.p)); return; }
      const n = e.target.closest("[data-n]");
      if (n) { muistio((k.muistiinpanot || []).find((x) => x.id === n.dataset.n)); return; }
      const a = e.target.closest("[data-a]"); if (!a) return;
      const act = a.dataset.a;
      if (act === "muokkaa") { kohde.muokkaa = k.id; render(); }
      else if (act === "kvalmis") {
        if (!k.nimi || !k.tutkija) { toast("Täytä kohteen nimi ja tutkija"); return; }
        if (k.tutkija && !Asetukset.get("tutkija.nimi")) Asetukset.set("tutkija.nimi", k.tutkija);
        kohde.muokkaa = null; await Model.saveKohde(); render();
      }
      else if (act === "kokoa") location.hash = "#/k/" + k.id + "/lista";
      else if (act === "kaikki") { tarkistuslista.kaikki = tarkistuslista.kaikki === k.id ? null : k.id; S.eiVieritysta = true; await render(); S.eiVieritysta = false; }
      else if (act === "paketti") { await Paketti.valitseJaTuo(k); render(); }
      else if (act === "pohja") lisaaPohja();
      else if (act === "yk") yleiskuvat();
      else if (act === "ykn") location.hash = "#/k/" + k.id + "/yk";
      else if (act === "muistio") muistio(null);
      else if (act === "vie") vie();
      else if (act === "poista") {
        if (!(await UI.confirmSheet({ title: "Poistetaanko kohde?", text: "Kohde, sen kirjaukset ja kuvat poistetaan tästä puhelimesta.", ok: "Poista kohde", cancel: "Peruuta", danger: true }))) return;
        for (const x of S.havainnot) await DB.del("havainnot", x.id);
        for (const f of await DB.byKohde("tiedostot", k.id)) await DB.del("tiedostot", f.id);
        await DB.del("kohteet", k.id); S.kohde = null; location.hash = "#/";
      }
    };
  }
  const tallennaKohde = UI.debounce(() => Model.saveKohde(), 400);
  async function vie() {
    const puute = S.havainnot.filter((h) => Vienti.puuttuvat(h).length);
    if (puute.length) {
      const v = await window.AppUI.choose({ title: "Puuttuvia tietoja " + puute.length + " kirjauksessa", text: puute.slice(0, 6).map((h) => UI.nro(h) + ": " + Vienti.puuttuvat(h).join(", ")).join("\n") + (puute.length > 6 ? "\n…" : ""),
        actions: [{ label: "Vie silti", value: "vie", primary: true }, { label: "Täydennä ensin", value: null }] });
      if (v !== "vie") return;
    }
    await Vienti.run();
  }
  function kirjausValikko(h) {
    window.AppUI.sheet(UI.nro(h) + ". " + M.menetelma(h.menetelma).nimi, [
      { label: "Avaa", icon: "✏", onSelect: () => { location.hash = "#/k/" + S.kohde.id + "/h/" + h.id; } },
      { label: "Uusi samanlainen (sama menetelmä ja tila)", icon: "⧉", onSelect: () => uusiKirjaus({ menetelma: h.menetelma, kerrosId: h.sijainti.kerrosId, tilaId: h.sijainti.tilaId, suunnitelmaId: h.suunnitelmaId }) },
      { label: "Poista kirjaus", icon: "🗑", danger: true, onSelect: async () => {
        if (!(await UI.confirmSheet({ title: "Poistetaanko " + UI.nro(h) + "?", text: "Kirjaus ja sen kuvat poistetaan.", ok: "Poista", cancel: "Peruuta", danger: true }))) return;
        await Model.deleteHavainto(h); render();
      } }]);
  }
  async function lisaaPohja() {
    const f = (await UI.pickFile("image/*,application/pdf"))[0];
    if (!f) return;
    const k = S.kohde, e = await Tilat.varmistaKerros();
    let blob = f;
    if (/pdf/.test(f.type) || /\.pdf$/i.test(f.name)) { toast("Luetaan PDF…"); blob = await Paketti.pdfKuvaksi(f, 1); }
    e.pohja = await DB.putFile(k.id, blob, { kind: "pohja", nimi: f.name }); e.pohjaNimi = f.name;
    await Model.saveKohde(); toast("Pohjakuva lisätty"); render();
  }

  /* ---------------- Muistiinpano ---------------- */
  function muistio(n) {
    const k = S.kohde, uusi = !n;
    n = n || { id: DB.uid("m_"), teksti: "", lahde: null, luotu: Date.now() };
    let dict = null;
    panel("<h3>" + (uusi ? "Uusi muistiinpano" : "Muistiinpano") + '</h3><div class="kl-sanelukentta"><textarea data-t rows="4" placeholder="Kirjoita tai sanele">' + esc(n.teksti) + '</textarea><button type="button" class="kl-mic" data-mic aria-label="Sanele">🎤</button></div>' +
      '<div class="chip-group" style="margin-top:10px"><button type="button" class="chip" data-kuultu aria-checked="' + (n.lahde === "tilaaja") + '">Tilaaja tai käyttäjä kertoi</button></div>' +
      '<p class="hint">Ei henkilöiden nimiä eikä yksilöityjä terveystietoja.</p>' +
      '<div class="kl-panel-acts"><button type="button" class="btn btn-primary" data-ok>Tallenna</button>' + (!uusi ? '<button type="button" class="btn btn-ghost" data-pois>Poista</button>' : "") + "</div>",
    (el, close) => {
      const ta = el.querySelector("[data-t]");
      dict = sanelija(ta, (t) => { ta.value = liita(ta.value, t); });
      DictButton.bind(el.querySelector("[data-mic]"), dict, { idle: "🎤", holding: "●", locked: "■" });
      el.querySelector("[data-kuultu]").addEventListener("click", (e) => { const b = e.currentTarget; b.setAttribute("aria-checked", String(b.getAttribute("aria-checked") !== "true")); });
      el.querySelector("[data-ok]").addEventListener("click", async () => {
        n.teksti = ta.value.trim(); n.lahde = el.querySelector("[data-kuultu]").getAttribute("aria-checked") === "true" ? "tilaaja" : null; n.muokattu = Date.now();
        if (!n.teksti) { close(); return; }
        k.muistiinpanot = (k.muistiinpanot || []).filter((x) => x.id !== n.id).concat(n);
        await Model.saveKohde(); close(); render();
      });
      const p = el.querySelector("[data-pois]");
      if (p) p.addEventListener("click", async () => { k.muistiinpanot = k.muistiinpanot.filter((x) => x.id !== n.id); await Model.saveKohde(); close(); render(); });
    }, { onClose: () => { if (dict && dict.active) dict.stop(); } });
  }

  /* ---------------- Sanelu ---------------- */
  const liita = (vanha, uusi) => (window.DictButton ? DictButton.appendText(vanha || "", uusi) : [vanha, uusi].filter(Boolean).join(" "));
  function sanelija(previewEl, onCommit, onAudio) {
    let pohja = "";
    return new Dictation({
      onPreview: (t) => { if (!previewEl) return; if (!pohja && pohja !== "") pohja = previewEl.value; previewEl.classList.add("kl-kuuntelee"); previewEl.placeholder = t || "Kuunnellaan…"; },
      onCommit: (t) => { if (previewEl) { previewEl.classList.remove("kl-kuuntelee"); previewEl.placeholder = ""; } if (t) onCommit(t); },
      onState: (s, msg) => { if (s === "stopped" && previewEl) previewEl.classList.remove("kl-kuuntelee"); if (s === "error" && msg) toast(msg, 3500); },
      onAudio: (b) => { if (onAudio) onAudio(b); }
    });
  }
  /* Sanelu kirjaukseen: teksti kuvaukseen ja tunnistetut tiedot kenttiin (Kirjurin Auto + FieldFill) */
  async function saneleKirjaukseen(h, teksti) {
    h.sanelu = liita(h.sanelu, teksti);
    return tulkitse(h);
  }
  /* Sanelun tai kirjoitetun tekstin tulkinta. Sanelun tunnistus voi tehdä samasta lukemasta kaksi riviä
     (esim. "30 mm … 82 % … lämpötila 20,5"): rivi, jonka arvot sisältyvät toiseen riviin, poistetaan. */
  async function tulkitse(h) {
    const muutokset = await Auto.apply(h);
    // Paine-ero: "ulkoilmaan nähden", "käytävään 130 verrattuna" -> Verrattuna (mitattava tila on kirjauksen tila)
    if (h.menetelma === "paine" && (!h.kentat.verrattuna || (h.auto && h.auto["k:verrattuna"] === "sanelu"))) {
      const t = String(h.sanelu || "").toLowerCase();
      const q = t.match(/([a-zåäö0-9-]+(?:\s+[a-zåäö0-9-]+)?)\s+(?:nähden|verrattuna)/);
      if (q) {
        const sanat = q[1].split(/\s+/);
        let v = null;
        if (sanat.some((x) => /^ulko/.test(x))) v = "Ulkoilma";
        else {
          const tt = S.kohde.tilat.find((x) => sanat.some((w) => (x.tunnus && w === String(x.tunnus).toLowerCase()) || (x.nimi && w.startsWith(String(x.nimi).toLowerCase().slice(0, 5)))));
          if (tt) v = Model.tilaNimi(tt);
        }
        if (v && v !== h.kentat.verrattuna) { h.kentat.verrattuna = v; h.auto = Object.assign({}, h.auto, { "k:verrattuna": "sanelu" }); muutokset.push({ kentta: "verrattuna", arvo: v }); }
      }
    }
    M.kentat(h).filter((f) => f.t === "table").forEach((f) => {
      const rows = M.rivit(h, f), cols = (f.sarakkeet || []).map((c) => c.k);
      const arvot = (r) => cols.filter((c) => r[c] != null && String(r[c]) !== "");
      const pois = rows.filter((a) => a._sanelu && rows.some((b) => b !== a && b._sanelu && arvot(b).length > arvot(a).length && arvot(a).every((c) => String(b[c]) === String(a[c]))));
      if (pois.length) h.kentat[f.k] = rows.filter((r) => !pois.includes(r));
    });
    M.laske(h);
    return muutokset || [];
  }
  const muutosTeksti = (c) => c.filter((x) => !["suunnitelma", "tunnus", "rakenneosa"].includes(x.kentta))
    .map((x) => x.kentta === "kenttä" ? String(x.arvo).replace(/:\s*/, " ") : x.kentta + " " + x.arvo).slice(0, 4).join(", ");

  /* ---------------- Uusi kirjaus ---------------- */
  function oletusTila() { const v = S.kohde.viimeisin || {}; return { kerrosId: v.kerrosId || null, tilaId: v.tilaId || null }; }
  /* Uusi kirjaus: edellisen kirjauksen tila on oletus, jonka sanelu saa vaihtaa (Kirjurin markCarried) */
  function uusiH(preset) {
    preset = preset || {};
    const periytyy = preset.tilaId === undefined;
    const h = Model.newHavainto(S.kohde, Object.assign(oletusTila(), preset));
    if (periytyy && h.sijainti.tilaId) h.auto = Object.assign({}, h.auto, { tila: true });
    return h;
  }
  function uusiKirjaus(preset) {
    const h = uusiH(preset);
    if (h.menetelma) aloitaMenetelma(h);
    luonnos = h;
    location.hash = "#/k/" + S.kohde.id + "/h/uusi";
  }
  function aloitaMenetelma(h) {
    const emo = h.emo && Model.havainto(h.emo);
    if (emo && h.menetelma === "nayte" && emo.menetelma === "avaus" && emo.kentat.tunnus && !h.kentat.avaus) h.kentat.avaus = emo.kentat.tunnus;
    if (h.menetelma === "nayte" && !h.kentat.tyyppi) {
      const pika = Asetukset.lista ? Asetukset.lista("nayte.tyypit") : [];
      h.kentat.tyyppi = (S.kohde.viimeisinNayte) || pika[0] || "Mikrobi, materiaali";
    }
    if (window.Auto) { h.auto = h.auto || {}; Auto.autoKohta(h); Auto.autoTunnus(h); }
    M.taytaMuisti(h, Model); M.laske(h);
  }
  function aloitaKohdasta(p) {
    if (!p) return;
    const pre = { menetelma: p.menetelma, suunnitelmaId: p.id };
    // Rakenneavaus näytteineen: kun avauksia on tehty, seuraava voi olla näyte
    uusiKirjaus(pre);
  }
  /* Kuva ensin: kamera heti, menetelmä sanelusta tai valitaan kuvien jälkeen */
  function kuvaEnsin(preset) {
    const h = uusiH(preset);
    if (h.menetelma) aloitaMenetelma(h);
    luonnos = h;
    avaaKamera(h, async () => {
      if (!h.kuvat.length && !h.sanelu) { luonnos = null; return; }
      if (h.menetelma) { await Model.saveHavainto(h); luonnos = null; location.hash = "#/k/" + S.kohde.id + "/h/" + h.id; }
      else { paluuUusi = h; location.hash = "#/k/" + S.kohde.id + "/uusi"; }
    });
  }

  /* Menetelmän valinta (alkuperäisen ruudukko) + sanelu ja tarkistuslista */
  async function menetelmaValinta(id) {
    if (!(await Model.loadKohde(id))) { location.hash = "#/"; return; }
    const k = S.kohde, odottava = paluuUusi;
    yla("Valitse menetelmä", "#/k/" + k.id);
    await Model.ensureUrls(odottava ? odottava.kuvat : []);
    const viimeksi = S.havainnot.length ? S.havainnot.slice().sort((a, b) => (b.updated || 0) - (a.updated || 0))[0].menetelma : null;
    const avoinna = (mid) => k.suunnitelma.filter((p) => Model.kohtaSopii(p, mid) && !Model.kohtaValmis(p) && !Model.kohtaOdottaa(p)).length;
    const avoimet = k.suunnitelma.filter((p) => !Model.kohtaValmis(p) && !Model.kohtaOdottaa(p) && !p.pois);
    const lista = M.MENETELMAT.filter((m) => !PIILOSSA(m));
    app().innerHTML =
      (odottava ? '<div class="card kl-odottaa"><div class="kl-odottaa-kuvat">' + odottava.kuvat.slice(0, 4).map((x) => '<img src="' + Model.url(x) + '" alt="">').join("") + "</div>" +
        "<div><b>Kirjauksessa " + odottava.kuvat.length + " kuvaa" + (odottava.sanelu ? " ja sanelu" : "") + "</b><div class=\"hint\">" + (odottava.sanelu ? "”" + esc(odottava.sanelu.slice(0, 80)) + "”. " : "") + "Valitse menetelmä.</div></div></div>" :
        '<div class="card kl-sanelukortti"><button type="button" class="kl-isomic" data-mic><span class="i">🎤</span><span data-ml>Pidä pohjassa ja sanele</span></button>' +
        '<p class="hint" data-ohje>Sano menetelmä, tila ja lukemat, esim. ”RH-mittaus luokka 110, syvyys 30 mm, 82 prosenttia, 20,5 astetta”. Lomake avautuu valmiiksi täytettynä.</p></div>') +
      (avoimet.length ? '<div class="kl-osio">Tarkistuslistalta</div><div class="kl-kohdat">' + avoimet.slice(0, 6).map((p) => '<button type="button" class="kl-kohta" data-p="' + p.id + '"><b>' + esc(M.menetelma(p.menetelma).nimi) + "</b>" +
        (p.kuvaus ? "<small>" + esc(p.kuvaus) + "</small>" : "") + '<span class="sp-cnt">' + Model.kohtaTehty(p) + "/" + (p.maara || 1) + "</span></button>").join("") + "</div>" : "") +
      '<div class="kl-osio">Kaikki menetelmät</div><div class="method-grid">' + lista.map((m, i) => '<button type="button" class="method-tile" data-m="' + m.id + '"><span class="num">' + String(i + 1).padStart(2, "0") + "</span>" + esc(m.nimi) +
        (m.id === viimeksi ? '<span class="mt-last">Viimeksi</span>' : "") + (avoinna(m.id) ? '<span class="mt-plan">' + avoinna(m.id) + " avoinna suunnitelmassa</span>" : "") + "</button>").join("") + "</div>";
    footer().innerHTML = "";
    const valitse = (mid, suunnitelmaId) => {
      const h = odottava || uusiH();
      h.menetelma = mid; if (h.auto) delete h.auto.menetelma;
      if (suunnitelmaId) h.suunnitelmaId = suunnitelmaId;
      aloitaMenetelma(h);
      if (h.sanelu && window.FieldFill) { FieldFill.apply(h); M.laske(h); }
      paluuUusi = null;
      if (odottava) { Model.saveHavainto(h).then(() => { location.hash = "#/k/" + k.id + "/h/" + h.id; }); return; }
      luonnos = h; location.hash = "#/k/" + k.id + "/h/uusi";
    };
    app().onclick = (e) => {
      const m = e.target.closest("[data-m]"); if (m) { valitse(m.dataset.m); return; }
      const p = e.target.closest("[data-p]"); if (p) { const q = Model.kohta(p.dataset.p); valitse(q.menetelma, q.id); }
    };
    const mic = app().querySelector("[data-mic]");
    if (mic) {
      const ohje = app().querySelector("[data-ohje]");
      const dict = new Dictation({
        onPreview: (t) => { ohje.textContent = t || "Kuunnellaan…"; ohje.classList.add("kl-kuuntelee"); },
        onCommit: async (t) => {
          ohje.classList.remove("kl-kuuntelee");
          if (!t) return;
          const h = uusiH();
          const c = await saneleKirjaukseen(h, t);
          if (h.menetelma) {
            aloitaMenetelma(h); if (window.FieldFill) FieldFill.apply(h); M.laske(h);
            await Model.saveHavainto(h);
            toast("Tunnistettiin: " + (muutosTeksti(c) || M.menetelma(h.menetelma).nimi), 3500);
            location.hash = "#/k/" + k.id + "/h/" + h.id;
          } else {
            paluuUusi = h; ohje.textContent = "”" + t + "”. Menetelmää ei tunnistettu: valitse alta.";
            menetelmaValinta(k.id);
          }
        },
        onState: (s, msg) => { if (s === "error" && msg) toast(msg, 3500); }
      });
      DictButton.bind(mic, dict, { labelEl: mic.querySelector("[data-ml]"), idle: "Pidä pohjassa ja sanele", holding: "Vapauta, kun valmis", locked: "Lopeta sanelu" });
      S.cleanup = () => { if (dict.active) dict.stop(); };
    }
  }

  /* ---------------- Kirjauslomake ---------------- */
  const tyhja = (v) => v == null || String(v).trim() === "";
  function kenttaHtml(h, f) {
    const v = h.kentat[f.k], arvo = v == null ? "" : String(v);
    const saneltu = h.auto && (h.auto["k:" + f.k] === "sanelu" || h.auto["t:" + f.k] === "sanelu");
    const laskettu = f.t === "calc" || f.kaava || f.laske;
    const puuttuu = f.req && !laskettu && (f.t === "table" ? !M.rivit(h, f).length : tyhja(v));
    const lab = '<label for="fld_' + f.k + '">' + esc(f.l) + (f.u ? " (" + esc(f.u) + ")" : "") + (f.req && !laskettu ? ' <span class="req">*</span>' : "") +
      (saneltu ? ' <span class="kl-tag">sanelusta</span>' : "") + "</label>";
    let ih;
    if (laskettu) ih = '<input type="text" id="fld_' + f.k + '" value="' + esc(arvo) + '" readonly class="kl-laskettu" placeholder="lasketaan">' + (M.kaavaSelite(f) ? '<div class="hint">' + esc(M.kaavaSelite(f)) + "</div>" : "");
    else if (f.t === "table") ih = taulukkoHtml(h, f);
    else if (f.t === "textarea") ih = '<textarea id="fld_' + f.k + '" data-f="' + f.k + '" rows="3" placeholder="' + esc(f.ph || "") + '">' + esc(arvo) + "</textarea>";
    else if (f.t === "select" && (f.o || []).length <= 4 && (f.o || []).every((o) => String(o).length <= 26) && !f.ow)
      ih = '<div class="chip-group">' + f.o.map((o) => '<button type="button" class="chip" data-chip="' + f.k + '" data-v="' + esc(o) + '" aria-checked="' + (o === arvo) + '">' + esc(o) + "</button>").join("") + "</div>";
    else if (f.t === "select") {
      const opts = (f.o || []).concat(arvo && !(f.o || []).includes(arvo) ? [arvo] : []);
      ih = f.ow ? '<input type="text" id="fld_' + f.k + '" data-f="' + f.k + '" list="dl_' + f.k + '" value="' + esc(arvo) + '" placeholder="Kirjoita tai valitse…"><datalist id="dl_' + f.k + '">' + opts.map((o) => "<option value=\"" + esc(o) + "\">").join("") + "</datalist>"
        : '<select id="fld_' + f.k + '" data-f="' + f.k + '"><option value="">— valitse —</option>' + opts.map((o) => "<option" + (o === arvo ? " selected" : "") + ">" + esc(o) + "</option>").join("") + "</select>";
    }
    else if (f.t === "multi") { const sel = arvo.split(/\s*;\s*/).filter(Boolean); ih = '<div class="chip-group">' + (f.o || []).map((o) => '<button type="button" class="chip" data-multi="' + f.k + '" data-v="' + esc(o) + '" aria-checked="' + sel.includes(o) + '">' + esc(o) + "</button>").join("") + "</div>"; }
    else if (f.t === "time") ih = '<div class="kl-aika"><input type="time" id="fld_' + f.k + '" data-f="' + f.k + '" value="' + esc(arvo) + '"><button type="button" class="btn btn-outline btn-sm" data-nyt="' + f.k + '">Nyt</button></div>';
    else if (f.t === "date") ih = '<input type="date" id="fld_' + f.k + '" data-f="' + f.k + '" value="' + esc(arvo) + '">';
    else ih = '<input type="text" id="fld_' + f.k + '" data-f="' + f.k + '"' + (f.t === "num" ? ' inputmode="decimal"' : "") + ' value="' + esc(arvo) + '" placeholder="' + esc(f.ph || "") + '">';
    return '<div class="kl-kentta' + (puuttuu ? " has-error" : "") + (saneltu ? " kl-saneltu" : "") + '" data-kw="' + f.k + '">' + lab + ih + (f.ohje ? '<div class="hint">' + esc(f.ohje) + "</div>" : "") + "</div>";
  }
  function taulukkoHtml(h, f) {
    const rows = M.rivit(h, f), cols = f.sarakkeet || [];
    return '<div class="kl-taulu">' + rows.map((r, i) => '<div class="kl-taulurivi"><div class="kl-taulurivi-h">Rivi ' + (i + 1) + (r._sanelu ? ' <span class="kl-tag">sanelusta</span>' : "") +
      '<button type="button" class="kl-pois" data-rpois="' + f.k + ":" + i + '" aria-label="Poista rivi">✕</button></div><div class="kl-taulurivi-k">' +
      cols.map((c) => '<label class="kl-solu"><span>' + esc(c.l) + (c.u ? " (" + esc(c.u) + ")" : "") + "</span>" +
        '<input type="' + (c.t === "date" ? "date" : "text") + '"' + (c.t === "num" ? ' inputmode="decimal"' : "") + ' data-r="' + f.k + ":" + i + ":" + c.k + '" value="' + esc(r[c.k] == null ? "" : r[c.k]) + '"></label>').join("") +
      "</div></div>").join("") + '<button type="button" class="btn btn-outline btn-block" data-rlisaa="' + f.k + '">+ Lisää rivi</button></div>';
  }
  function kuvaus(h) {
    const m = M.menetelma(h.menetelma);
    const otsikko = h.menetelma === "aisti" ? "Silmämääräiset havainnot" : h.menetelma === "muu" ? "Kuvaus ja havainnot" : "Havainnot ja sanelu";
    return '<div class="card"><h2>' + otsikko + '</h2><div class="kl-sanelukentta"><textarea id="fld_sanelu" data-sanelu rows="4" placeholder="Kirjoita tai sanele: mitä näet, missä, lukemat ja mittalaite">' + esc(h.sanelu) + "</textarea>" +
      '<button type="button" class="kl-mic" data-mic aria-label="Sanele">🎤</button></div>' +
      '<p class="hint">Sanele kerralla tila, havainnot ja lukemat. ' + (m.kentat.length ? "Tunnistetut tiedot täyttyvät alla oleviin kenttiin keltaisella." : "") + "</p></div>";
  }
  async function lomake(kid, hid) {
    if (!(await Model.loadKohde(kid))) { location.hash = "#/"; return; }
    const k = S.kohde;
    let h = hid === "uusi" ? luonnos : Model.havainto(hid);
    if (!h) { location.hash = "#/k/" + k.id; return; }
    const uusi = !h.nro;
    await Model.ensureUrls(h.kuvat.concat(k.kerrokset.map((e) => e.pohja)).filter(Boolean));
    const m = M.menetelma(h.menetelma);
    yla((uusi ? "" : UI.nro(h) + " ") + m.nimi, "#/k/" + k.id);
    const t = Model.tila(h.sijainti.tilaId), p = Model.kohta(h.suunnitelmaId), emo = h.emo && Model.havainto(h.emo);
    const kentat = M.kentat(h).filter((f) => !f.okv);
    const vihje = M.vihje(h);
    const pohjaa = k.kerrokset.some((e) => e.pohja);
    const lapset = S.havainnot.filter((x) => x.emo === h.id);
    app().innerHTML =
      '<div class="card kl-sijainti"><button type="button" class="kl-tilanappi' + (t ? "" : " kl-puuttuu") + '" data-a="tila"><span class="i">📍</span><span><small>Tila</small>' + esc(t ? Model.sijaintiTeksti(h.sijainti) : "Valitse tila") +
        (h.auto && h.auto.tila === "sanelu" ? ' <span class="kl-tag">sanelusta</span>' : "") + '</span><span class="kl-nuoli">▾</span></button>' +
        (pohjaa ? '<button type="button" class="btn btn-outline btn-sm" data-a="piste">' + (h.sijainti.piste ? "📍 Kohta merkitty" : "Kohta pohjakuvaan") + "</button>" : "") +
        (p ? '<div class="kl-kohtatieto">📋 ' + esc(Model.kohtaNimi(p)) + "</div>" : "") + (emo ? '<div class="kl-kohtatieto">↳ Osa kirjausta ' + esc(UI.nro(emo) + " " + M.menetelma(emo.menetelma).nimi + (emo.kentat.tunnus ? " " + emo.kentat.tunnus : "")) + "</div>" : "") + "</div>" +
      kuvaus(h) +
      (kentat.length ? '<div class="card" data-kentat><h2>' + esc(m.nimi) + "</h2>" + kentat.map((f) => kenttaHtml(h, f)).join("") + (vihje ? '<p class="kl-muista"><b>Muista:</b> ' + esc(vihje) + "</p>" : "") + "</div>" : "") +
      '<div class="card"><h2>Valokuvat <span class="badge">' + h.kuvat.length + "</span></h2>" +
        (h.kuvat.length ? '<div class="kl-kuvat">' + h.kuvat.map((x, i) => '<button type="button" class="kl-kuva" data-kuva="' + i + '"><img src="' + Model.url(x) + '" alt="Kuva ' + (i + 1) + '"></button>').join("") + "</div>" : "") +
        '<div class="photo-add-row"><button type="button" class="btn btn-outline" data-a="kamera">📷 Kamera</button><button type="button" class="btn btn-outline" data-a="galleria">🖼 Galleria</button></div></div>' +
      (["avaus", "rh", "pintakosteus", "aisti"].includes(h.menetelma) ? '<div class="card"><h2>Tee samassa kohdassa</h2>' +
        (lapset.length ? lapset.map((x) => '<div class="kl-lapsi" data-h="' + x.id + '">' + esc(UI.nro(x) + " " + M.menetelma(x.menetelma).nimi + (x.kentat.tunnus ? " " + x.kentat.tunnus : "")) + "</div>").join("") : "") +
        '<div class="kl-rivi2"><button type="button" class="btn btn-outline" data-ali="nayte">+ Näyte</button><button type="button" class="btn btn-outline" data-ali="' + (h.menetelma === "rh" ? "pintakosteus" : "rh") + '">+ ' + (h.menetelma === "rh" ? "Pintakosteus" : "RH-mittaus") + "</button></div></div>" : "") +
      '<div class="card"><h2>Lisähuomiot ja alustava tulkinta</h2><textarea data-tulkinta rows="2" placeholder="Vapaa huomio (valinnainen)">' + esc(h.tulkinta || "") + "</textarea></div>" +
      (!uusi ? '<button type="button" class="btn btn-ghost btn-block kl-poista" data-a="poista">Poista kirjaus</button>' : "");
    footer().innerHTML = '<div class="footer-row"><button type="button" class="btn btn-outline cam" data-f="kamera" aria-label="Kamera">📷</button>' +
      '<button type="button" class="btn btn-primary" data-f="tallenna">Tallenna</button><button type="button" class="btn btn-outline" data-f="seuraava">Tallenna + uusi</button></div>';
    const r = app();
    // Tallennus: uusi kirjaus saa numeron vasta, kun siihen on kirjattu jotain
    const onSisaltoa = () => h.kuvat.length || String(h.sanelu || "").trim() || Object.keys(h.kentat).some((x) => x !== "tunnus" && x !== "tyyppi" && !tyhja(h.kentat[x]) && !(Array.isArray(h.kentat[x]) && !h.kentat[x].length)) || h.sijainti.piste || (h.tulkinta || "").trim();
    const talleta = async () => {
      if (!h.nro && !onSisaltoa()) return;
      const oliUusi = !h.nro;
      await Model.saveHavainto(h); if (luonnos === h) luonnos = null;
      if (oliUusi && /\/h\/uusi$/.test(location.hash)) { history.replaceState(null, "", "#/k/" + kid + "/h/" + h.id); yla(UI.nro(h) + " " + M.menetelma(h.menetelma).nimi, "#/k/" + kid); }
    };
    const talletaPian = UI.debounce(talleta, 500);
    const paivitaKentat = () => {
      const c = r.querySelector("[data-kentat]");
      if (!c) { lomake(kid, h.nro ? h.id : "uusi"); return; }
      const fs = M.kentat(h).filter((f) => !f.okv);
      c.innerHTML = "<h2>" + esc(M.menetelma(h.menetelma).nimi) + "</h2>" + fs.map((f) => kenttaHtml(h, f)).join("") + (M.vihje(h) ? '<p class="kl-muista"><b>Muista:</b> ' + esc(M.vihje(h)) + "</p>" : "");
    };
    const aseta = (key, v, uudelleen) => {
      h.kentat[key] = v; Auto.manual(h, "k:" + key);
      const f = M.kentta(h, key);
      if (f && f.muista && !tyhja(v)) Model.muistiSet(M.muistiAvain(h, f), v);
      if (key === "tyyppi" && h.menetelma === "nayte") { k.viimeisinNayte = v; if (h.auto && h.auto.tunnus) Auto.autoTunnus(h); M.taytaMuisti(h, Model); uudelleen = true; }
      const mu = M.laske(h);
      const w = r.querySelector('[data-kw="' + key + '"]');
      if (w) w.classList.remove("has-error", "kl-saneltu");
      mu.forEach((x) => { const i = r.querySelector("#fld_" + x); if (i) i.value = h.kentat[x] == null ? "" : h.kentat[x]; });
      if (uudelleen || (f && M.kentat(h).some((g) => g.kun && g.kun.k === key))) paivitaKentat();
      talletaPian();
    };
    const sanele = async (teksti) => {
      const vanhaMen = h.menetelma, vanhaTila = h.sijainti.tilaId;
      const c = await saneleKirjaukseen(h, teksti);
      await talleta();
      if (c.length) toast("Täytettiin: " + muutosTeksti(c), 3500);
      if (h.menetelma !== vanhaMen || h.sijainti.tilaId !== vanhaTila || c.length) lomake(kid, h.nro ? h.id : "uusi");
      else { const ta = r.querySelector("[data-sanelu]"); if (ta) ta.value = h.sanelu; }
    };
    const dict = sanelija(r.querySelector("[data-sanelu]"), sanele, async (b) => { const id = await DB.putFile(k.id, b, { kind: "aani", havaintoId: h.id }); h.aanitteet = (h.aanitteet || []).concat(id); await talleta(); toast("Sanelu tallennettiin äänitteenä"); });
    DictButton.bind(r.querySelector("[data-mic]"), dict, { idle: "🎤", holding: "●", locked: "■" });
    S.cleanup = () => { if (dict.active) dict.stop(); talletaPian.flush(); };
    r.oninput = (e) => {
      const el = e.target;
      if (el.matches("[data-sanelu]")) { h.sanelu = el.value; talletaPian(); return; }
      if (el.matches("[data-tulkinta]")) { h.tulkinta = el.value; talletaPian(); return; }
      if (el.matches("input[data-f]:not([type=time]):not([type=date]), textarea[data-f]")) { aseta(el.dataset.f, el.value); return; }
      if (el.matches("[data-r]")) {
        const [fk, i, ck] = el.dataset.r.split(":"); const rows = M.rivit(h, M.kentta(h, fk));
        rows[+i][ck] = el.value; delete rows[+i]._sanelu; h.kentat[fk] = rows; Auto.manual(h, "t:" + fk); talletaPian();
      }
    };
    r.onchange = async (e) => {
      const el = e.target;
      // Kirjoitettu teksti tulkitaan kuten sanelu, kun kentästä poistutaan
      if (el.matches("[data-sanelu]")) {
        h.sanelu = el.value;
        const c = await tulkitse(h); await talleta();
        if (c.length) { toast("Täytettiin: " + muutosTeksti(c), 3500); S.eiVieritysta = true; await lomake(kid, h.nro ? h.id : "uusi"); S.eiVieritysta = false; }
        return;
      }
      if (el.matches("select[data-f], input[type=time][data-f], input[type=date][data-f]")) aseta(el.dataset.f, el.value);
      else if (el.matches("input[list][data-f]")) aseta(el.dataset.f, el.value, true);
    };
    r.onclick = async (e) => {
      const ch = e.target.closest("[data-chip]");
      if (ch) { const v = ch.getAttribute("aria-checked") === "true" ? "" : ch.dataset.v; ch.parentElement.querySelectorAll(".chip").forEach((x) => x.setAttribute("aria-checked", String(x === ch && !!v))); aseta(ch.dataset.chip, v); return; }
      const mu = e.target.closest("[data-multi]");
      if (mu) { const key = mu.dataset.multi, sel = String(h.kentat[key] || "").split(/\s*;\s*/).filter(Boolean), i = sel.indexOf(mu.dataset.v); if (i >= 0) sel.splice(i, 1); else sel.push(mu.dataset.v); mu.setAttribute("aria-checked", String(i < 0)); aseta(key, sel.join("; ")); return; }
      const ny = e.target.closest("[data-nyt]");
      if (ny) { const d = new Date(), v = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); r.querySelector("#fld_" + ny.dataset.nyt).value = v; aseta(ny.dataset.nyt, v); return; }
      const rl = e.target.closest("[data-rlisaa]");
      if (rl) { const f = M.kentta(h, rl.dataset.rlisaa); const rows = M.rivit(h, f).slice(); const ed = rows[rows.length - 1] || {}; const uusiR = { id: DB.uid("r_") }; (f.sarakkeet || []).forEach((c) => { if (c.ryhma && ed[c.k]) uusiR[c.k] = ed[c.k]; if (c.t === "date") uusiR[c.k] = new Date().toISOString().slice(0, 10); }); rows.push(uusiR); h.kentat[f.k] = rows; await talleta(); paivitaKentat(); return; }
      const rp = e.target.closest("[data-rpois]");
      if (rp) { const [fk, i] = rp.dataset.rpois.split(":"); const rows = M.rivit(h, M.kentta(h, fk)).slice(); rows.splice(+i, 1); h.kentat[fk] = rows; await talleta(); paivitaKentat(); return; }
      const kv = e.target.closest("[data-kuva]");
      if (kv) { kuvaIkkuna(h, +kv.dataset.kuva, () => lomake(kid, h.nro ? h.id : "uusi"), talleta); return; }
      const lp = e.target.closest(".kl-lapsi[data-h]");
      if (lp) { await talleta(); location.hash = "#/k/" + k.id + "/h/" + lp.dataset.h; return; }
      const al = e.target.closest("[data-ali]");
      if (al) { await Model.saveHavainto(h); luonnos = null; uusiKirjaus({ menetelma: al.dataset.ali, kerrosId: h.sijainti.kerrosId, tilaId: h.sijainti.tilaId, emo: h.id, suunnitelmaId: al.dataset.ali === "nayte" && h.menetelma === "avaus" ? h.suunnitelmaId : null }); return; }
      const a = e.target.closest("[data-a]"); if (!a) return;
      const act = a.dataset.a;
      if (act === "tila") Tilat.valitse(h.sijainti, async (s) => { h.sijainti.kerrosId = s.kerrosId; h.sijainti.tilaId = s.tilaId; if (h.auto) delete h.auto.tila; Auto.autoKohta(h); await talleta(); lomake(kid, h.nro ? h.id : "uusi"); });
      else if (act === "piste") Tilat.merkitse(h, async (s) => { h.sijainti.piste = s.piste; if (s.tilaId) { h.sijainti.tilaId = s.tilaId; h.sijainti.kerrosId = s.kerrosId; } await talleta(); lomake(kid, h.nro ? h.id : "uusi"); });
      else if (act === "kamera") avaaKamera(h, () => lomake(kid, h.nro ? h.id : "uusi"));
      else if (act === "galleria") {
        const fs = await UI.pickFile("image/*", true);
        for (const f of fs) { const b = await Camera.shrink(f); const id = await DB.putFile(k.id, b, { kind: "kuva", havaintoId: h.id }); h.kuvat.push(id); }
        if (fs.length) { await Model.saveHavainto(h); if (luonnos === h) luonnos = null; lomake(kid, h.id); }
      }
      else if (act === "poista") {
        if (!(await UI.confirmSheet({ title: "Poistetaanko " + UI.nro(h) + "?", text: "Kirjaus ja sen kuvat poistetaan.", ok: "Poista", cancel: "Peruuta", danger: true }))) return;
        await Model.deleteHavainto(h); location.hash = "#/k/" + k.id;
      }
    };
    footer().onclick = async (e) => {
      const f = e.target.closest("[data-f]"); if (!f) return;
      if (f.dataset.f === "kamera") { avaaKamera(h, () => lomake(kid, h.nro ? h.id : "uusi")); return; }
      talletaPian.flush();
      const puute = Vienti.puuttuvat(h);
      if (puute.length) {
        const v = await window.AppUI.choose({ title: "Puuttuu: " + puute.join(", "), text: "Puuttuvat tiedot näkyvät punaisina. Voit täydentää ne myöhemmin, ja ne näkyvät kohteen kirjauslistassa.",
          actions: [{ label: "Tallenna silti", value: "ok", primary: true }, { label: "Täydennä nyt", value: null }] });
        if (v !== "ok") { const ens = r.querySelector(".has-error, .kl-puuttuu"); if (ens) ens.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
      }
      await Model.saveHavainto(h); luonnos = null;
      if (f.dataset.f === "seuraava") {
        toast(UI.nro(h) + " tallennettu. Uusi: " + M.menetelma(h.menetelma).nimi, 2200);
        uusiKirjaus({ menetelma: h.menetelma, kerrosId: h.sijainti.kerrosId, tilaId: h.sijainti.tilaId, rakenneosa: h.sijainti.rakenneosa, suunnitelmaId: h.suunnitelmaId, emo: h.emo });
      } else { toast(UI.nro(h) + " tallennettu", 2000); location.hash = "#/k/" + k.id; }
    };
  }
  function avaaKamera(h, valmis) {
    const k = S.kohde, t = Model.tila(h.sijainti.tilaId);
    const otsikko = [h.nro ? UI.nro(h) : "Uusi kirjaus", h.menetelma ? M.menetelma(h.menetelma).nimi : "menetelmä sanelusta", t ? Model.tilaNimi(t) : ""].filter(Boolean).join(" · ");
    Kuvaus.avaa({
      otsikko,
      onKuva: async (blob) => { const id = await DB.putFile(k.id, blob, { kind: "kuva", havaintoId: h.id }); h.kuvat.push(id); if (h.menetelma) { await Model.saveHavainto(h); if (luonnos === h) luonnos = null; } },
      onSanelu: async (teksti) => { const c = await saneleKirjaukseen(h, teksti); if (h.menetelma) { if (luonnos === h || !h.nro) aloitaMenetelma(h); await Model.saveHavainto(h); if (luonnos === h) luonnos = null; } if (c.length) toast("Tunnistettiin: " + muutosTeksti(c), 3000); },
      onAani: async (b) => { const id = await DB.putFile(k.id, b, { kind: "aani", havaintoId: h.id }); h.aanitteet = (h.aanitteet || []).concat(id); },
      onValmis: () => valmis && valmis()
    });
  }
  function kuvaIkkuna(h, i, valmis, talleta) {
    panel('<img class="kl-isokuva" src="' + Model.url(h.kuvat[i]) + '" alt=""><div class="kl-panel-acts"><button type="button" class="btn btn-outline" data-close>Sulje</button><button type="button" class="btn btn-ghost" data-pois>🗑 Poista kuva</button></div>',
      (el, close) => {
        el.querySelector("[data-pois]").addEventListener("click", async () => {
          const id = h.kuvat[i]; h.kuvat.splice(i, 1); await DB.del("tiedostot", id); await talleta(); close(); valmis();
        });
      });
  }

  /* ---------------- Yleiskuvat ---------------- */
  function yleiskuvat() {
    const k = S.kohde;
    Kuvaus.avaa({ otsikko: "Yleiskuvat · " + (k.nimi || ""), yleiskuva: true,
      onKuva: async (blob) => { const id = await DB.putFile(k.id, blob, { kind: "yleiskuva" }); k.yleiskuvat.push({ id: DB.uid("y_"), kuva: id, tilaId: null, created: Date.now(), kuvateksti: "" }); await Model.saveKohde(); },
      onValmis: () => render() });
  }
  async function yleiskuvaNakyma(id) {
    if (!(await Model.loadKohde(id))) { location.hash = "#/"; return; }
    const k = S.kohde;
    await Model.ensureUrls(k.yleiskuvat.map((y) => y.kuva));
    yla("Yleiskuvat", "#/k/" + k.id);
    app().innerHTML = '<div class="card"><h2>Yleiskuvat <span class="badge">' + k.yleiskuvat.length + '</span></h2><p class="hint">Kuvat ilman kirjausta. Napauta kuvaa lisätäksesi kuvatekstin tai poistaaksesi sen.</p><div class="kl-kuvat">' +
      k.yleiskuvat.map((y, i) => '<button type="button" class="kl-kuva" data-y="' + i + '"><img src="' + Model.url(y.kuva) + '" alt=""><span class="kl-kuva-n">YK' + String(i + 1).padStart(2, "0") + "</span></button>").join("") + "</div></div>";
    footer().innerHTML = '<button type="button" class="btn btn-primary btn-block" data-f="yk">📷 Ota yleiskuvia</button>';
    footer().onclick = () => yleiskuvat();
    app().onclick = (e) => {
      const b = e.target.closest("[data-y]"); if (!b) return;
      const y = k.yleiskuvat[+b.dataset.y];
      panel('<img class="kl-isokuva" src="' + Model.url(y.kuva) + '" alt=""><label>Kuvateksti</label><input type="text" data-cap value="' + esc(y.kuvateksti || "") + '" placeholder="esim. Julkisivu etelään">' +
        '<div class="kl-panel-acts"><button type="button" class="btn btn-primary" data-ok>Valmis</button><button type="button" class="btn btn-ghost" data-pois>🗑 Poista</button></div>', (el, close) => {
        el.querySelector("[data-ok]").addEventListener("click", async () => { y.kuvateksti = el.querySelector("[data-cap]").value.trim(); await Model.saveKohde(); close(); });
        el.querySelector("[data-pois]").addEventListener("click", async () => { k.yleiskuvat = k.yleiskuvat.filter((x) => x !== y); await DB.del("tiedostot", y.kuva); await Model.saveKohde(); close(); yleiskuvaNakyma(k.id); });
      });
    };
  }

  /* ---------------- Tarkistuslistan kokoaminen ---------------- */
  async function listaNakyma(id) {
    if (!(await Model.loadKohde(id))) { location.hash = "#/"; return; }
    const k = S.kohde;
    yla("Tarkistuslista", "#/k/" + k.id);
    const lista = M.MENETELMAT.filter((m) => !PIILOSSA(m));
    app().innerHTML = '<div class="card"><h2>Tutkimussuunnitelman menetelmät</h2><p class="hint">Valitse menetelmät ja määrät tutkimussuunnitelmasta. Tarkennus on vapaaehtoinen (esim. ”alapohja, märkätilat”).</p>' +
      (k.suunnitelma.length ? k.suunnitelma.map((p) => '<div class="kl-listarivi"><div class="kl-listarivi-t"><b>' + esc(M.menetelma(p.menetelma).nimi) + '</b><input type="text" data-kuvaus="' + p.id + '" value="' + esc(p.kuvaus || "") + '" placeholder="Tarkennus"></div>' +
        '<div class="sp-stepper"><button type="button" class="btn btn-outline btn-sm" data-mm="' + p.id + '" aria-label="Vähemmän">−</button><b>' + (p.maara || 1) + '</b><button type="button" class="btn btn-outline btn-sm" data-pp="' + p.id + '" aria-label="Enemmän">+</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-del="' + p.id + '" aria-label="Poista">🗑</button></div></div>').join("") : '<div class="empty">Lista on tyhjä.</div>') + "</div>" +
      '<div class="kl-osio">Lisää menetelmä</div><div class="method-grid">' + lista.map((m, i) => '<button type="button" class="method-tile" data-lisaa="' + m.id + '"><span class="num">' + String(i + 1).padStart(2, "0") + "</span>" + esc(m.nimi) + "</button>").join("") + "</div>";
    footer().innerHTML = '<button type="button" class="btn btn-primary btn-block" data-f="ok">Valmis</button>';
    footer().onclick = () => { location.hash = "#/k/" + k.id; };
    app().oninput = (e) => { const t = e.target.closest("[data-kuvaus]"); if (t) { Model.kohta(t.dataset.kuvaus).kuvaus = t.value; tallennaKohde(); } };
    app().onclick = async (e) => {
      const l = e.target.closest("[data-lisaa]");
      if (l) { k.suunnitelma.push({ id: DB.uid("p_"), menetelma: l.dataset.lisaa, kuvaus: "", maara: 1, pois: null }); await Model.saveKohde(); listaNakyma(k.id); toast(M.menetelma(l.dataset.lisaa).nimi + " lisätty"); return; }
      const pp = e.target.closest("[data-pp]"), mm = e.target.closest("[data-mm]"), d = e.target.closest("[data-del]");
      if (pp) Model.kohta(pp.dataset.pp).maara = (Model.kohta(pp.dataset.pp).maara || 1) + 1;
      else if (mm) Model.kohta(mm.dataset.mm).maara = Math.max(1, (Model.kohta(mm.dataset.mm).maara || 1) - 1);
      else if (d) k.suunnitelma = k.suunnitelma.filter((p) => p.id !== d.dataset.del);
      else return;
      await Model.saveKohde(); listaNakyma(k.id);
    };
  }

  /* ---------------- Reititys ---------------- */
  async function render() {
    if (S.cleanup) { try { S.cleanup(); } catch (e) { /* ohita */ } S.cleanup = null; }
    const r = app(); r.onclick = r.oninput = r.onchange = null; footer().onclick = null;
    document.querySelectorAll(".kl-panel-scrim").forEach((x) => x.remove());
    const p = location.hash.replace(/^#\/?/, "").split("/");
    try {
      if (p[0] === "k" && p[1]) {
        if (p[2] === "uusi") await menetelmaValinta(p[1]);
        else if (p[2] === "h" && p[3]) await lomake(p[1], p[3]);
        else if (p[2] === "yk") await yleiskuvaNakyma(p[1]);
        else if (p[2] === "lista") await listaNakyma(p[1]);
        else await kohde(p[1]);
      } else await etusivu();
    } catch (e) { console.error(e); app().innerHTML = '<div class="card"><h2>Virhe</h2><p>' + esc(e.message || e) + '</p><a class="btn btn-outline" href="#/">Etusivulle</a></div>'; }
    document.body.classList.toggle("has-footer", !!footer().innerHTML);
    const fh = footer().offsetHeight; document.documentElement.style.setProperty("--footer-h", (fh || 0) + "px");
    if (!S.eiVieritysta) window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", render);
  document.addEventListener("DOMContentLoaded", async () => {
    tilaChip();
    await render();
    const sp = document.getElementById("bootSplash"); if (sp) sp.remove();
  });
  window.Sovellus = { render, uusiKirjaus, kuvaEnsin };
})();
