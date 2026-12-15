/* =========================================================================
   kl-kohde.js – kohteen sivu (K6, Teemu 15.12.2026)

   Kuten alkuperäisessä Kenttälomakkeessa: yksi sivu ylhäältä alas.
   Kohteen tiedot auki (uusi kohde tai Muokkaa):
     lähtötietopaketti, raporttityyppi, kohteen perustiedot, tarkistuslista,
     liitteet, Lisää toimintoja (Poista kohde, Muokkaa menetelmiä).
   Valmiin kohteen sivu:
     kohde-kortti, tarkistuslista, liitteet, pohjakuva (tilan napautus aloittaa
     kirjauksen siihen kohtaan, Piirrä ja merkitse), tehdyt kirjaukset, Purku ja
     raportti, Lisää toimintoja (Pohjakuvan merkinnät, Lämpökuvaus, Poista kohde,
     ylläpitäjälle Muokkaa menetelmiä). Alapalkissa Muistiinpanot ja Uusi kirjaus.
   ========================================================================= */
(function () {
  "use strict";
  const { esc, toast, sheet, confirmSheet, pvm } = UI;
  const { S, Model } = App;
  const app = () => document.getElementById("app");
  let naytaKaikki = null;          // kohde, jonka tarkistuslistasta näytetään kaikki kohdat
  const kuvaSuhde = {};

  /* ---------- Osat ---------- */
  function pakettiKortti(k) {
    const t = (k.lahtoTila || {}).claude, oh = k.pakettiOhitetut || [], va = k.pakettiVaroitukset || [];
    if (!t) return '<div class="card"><h2>Lähtötietopaketti</h2><p class="hint" style="margin-top:0">Jos kohteesta on lähtötietopaketti, tuo se ensin. Tiedot täyttyvät alle, ja voit muokata niitä.</p>' +
      '<button type="button" class="btn btn-outline btn-block" data-a="paketti">⬇ Tuo lähtötietopaketti</button></div>';
    return '<div class="card"><h2>Lähtötietopaketti <span class="kl-ok-t">✓ tuotu ' + esc(pvm(t)) + "</span></h2>" +
      (oh.length ? '<p class="hint" style="margin-top:0">Näitä ei otettu käyttöön, koska ne olivat paketissa epävarmoja tai korvaisivat jo kirjatun tiedon. Tarkista ja ota käyttöön tarvittaessa.</p>' +
        oh.map((o) => '<div class="kl-ohitettu"><div class="grow"><b>' + esc(o.ryhma ? o.ryhma + ": " : "") + esc(o.otsikko) + "</b>" + (o.huom ? '<div class="hint">' + esc(o.huom) + "</div>" : "") +
          (o.ote ? '<div class="hint">' + esc(o.ote) + "</div>" : "") + "</div>" +
          (o.raaka ? '<button type="button" class="btn btn-sm btn-outline" data-ota="' + o.id + '">Ota käyttöön</button>' : "") +
          '<button type="button" class="kl-pois" data-ohita="' + o.id + '" aria-label="Piilota">✕</button></div>').join("") : '<p class="hint" style="margin:0">Kaikki paketin tiedot otettiin käyttöön. Tarkista ne alla.</p>') +
      (va.length ? '<ul class="kl-huom">' + va.map((v) => "<li>" + esc(v) + "</li>").join("") + "</ul>" : "") +
      '<button type="button" class="btn btn-ghost btn-sm" data-a="paketti">Tuo paketti uudelleen</button></div>';
  }
  function raporttiKortti(k) {
    const R = window.Raportit ? Raportit.RAPORTIT : [];
    return '<div class="card"><h2>Raporttityyppi</h2><label for="krap">Mikä raportti kohteesta tehdään? <span class="req">*</span></label>' +
      '<select id="krap" data-rap><option value="">— valitse —</option>' + R.map((r) => '<option value="' + r.id + '"' + (r.id === k.raportti ? " selected" : "") + ">" + esc(r.nimi) + "</option>").join("") + "</select>" +
      (k.raportti && k.raporttiLahde ? '<div class="hint">Lähtötiedoista: ' + esc(k.raporttiLahde) + "</div>" : '<div class="hint">Yhden menetelmän raportissa (esim. märkätilakartoitus) menetelmä valitaan valmiiksi.</div>') + "</div>";
  }
  function kohdeKortti(k, auki) {
    if (!auki) {
      const rap = window.Raportit ? Raportit.nimi(k) : "";
      return '<div class="card kl-tiivis"><div class="kl-tiivis-r"><div class="grow"><h2 style="margin:0 0 2px">Kohde</h2><div class="entry-title">' + esc(k.nimi || "Nimetön kohde") + "</div>" +
        '<div class="entry-sub">' + esc([k.osoite, k.tilaaja && "tilaaja " + k.tilaaja, k.projektinro && "projekti " + k.projektinro].filter(Boolean).join(" · ")) + "</div>" +
        '<div class="entry-meta">' + esc([rap, k.tutkija, k.pvm ? pvm(k.pvm) : ""].filter(Boolean).join(" · ")) + "</div></div>" +
        '<button type="button" class="btn btn-sm btn-outline" data-a="muokkaa">Muokkaa</button></div></div>';
    }
    const kayt = window.KLKayttajat ? KLKayttajat.lista().map((u) => u.nimi) : [];
    const f = (id, l, v, ph, req, type) => '<label for="k' + id + '">' + l + (req ? ' <span class="req">*</span>' : "") + '</label><input type="' + (type || "text") + '" id="k' + id + '" data-kf="' + id + '" value="' + esc(v || "") + '" placeholder="' + esc(ph || "") + '"' + (id === "tutkija" ? ' list="kl-tutkijat"' : "") + ' autocomplete="off">';
    return '<div class="card"><h2>Kohde</h2>' + f("nimi", "Kohteen nimi", k.nimiTilapainen ? "" : k.nimi, "esim. As Oy Esimerkki, A 3", true) +
      f("osoite", "Osoite", k.osoite, "Katuosoite, postinumero ja kunta") + f("tilaaja", "Tilaaja", k.tilaaja, "Yhtiö tai organisaatio") +
      f("projektinro", "Projektinumero", k.projektinro, "esim. 26XXXX") + f("tutkija", "Tutkijan nimi", k.tutkija, "Etunimi Sukunimi", true) +
      '<datalist id="kl-tutkijat">' + kayt.map((n) => '<option value="' + esc(n) + '">').join("") + "</datalist>" +
      f("pvm", "Päivämäärä", k.pvm, "", false, "date") + '<button type="button" class="btn btn-primary btn-block" data-a="valmis" style="margin-top:14px">Valmis</button></div>';
  }
  function tarkistuslista(k) {
    if (!k.suunnitelma.length) return '<div class="card"><h2>Tutkimussuunnitelman tarkistuslista</h2><p class="hint" style="margin-top:0">Kokoa tutkimussuunnitelmasta tarkistuslista valitsemalla menetelmät ja määrät. Kirjaukset liitetään listan kohtiin, ja näet koko ajan, mitä on vielä tekemättä.</p>' +
      '<button type="button" class="btn btn-outline btn-block" data-a="kokoa">Kokoa tarkistuslista</button></div>';
    const e = Model.edistyminen();
    const kaikki = naytaKaikki === k.id;
    const avoimet = k.suunnitelma.filter((p) => !Model.kohtaValmis(p));
    const nayta = kaikki ? k.suunnitelma : avoimet.slice(0, 5);
    return '<div class="card"><div class="sp-head"><h2 style="margin:0">Tarkistuslista</h2><span class="sp-big">' + e.done + "/" + e.all + "</span></div>" +
      '<div class="sp-progress"><div class="sp-bar" style="width:' + (e.all ? Math.round(e.done / e.all * 100) : 0) + '%"></div></div>' +
      (!nayta.length ? '<p class="hint">Kaikki tarkistuslistan kohdat on tehty.</p>' : "") +
      nayta.map((p) => {
        const ok = Model.kohtaValmis(p), od = Model.kohtaOdottaa(p);
        return '<button type="button" class="sp-item' + (ok ? " kl-ok" : "") + '" data-p="' + p.id + '"><span class="sp-st">' + (ok ? "✓" : od ? "…" : "") + '</span><span class="sp-body"><span class="sp-t">' + esc(M.menetelma(p.menetelma).nimi) + "</span>" +
          (p.kuvaus ? '<span class="sp-m">' + esc(p.kuvaus) + "</span>" : "") + (od ? '<span class="sp-reason">Vaihe ' + (p.vaihe || 2) + ": " + esc((p.odottaa && p.odottaa.ehto) || "tarvittaessa") + "</span>" : "") + (p.pois ? '<span class="sp-reason">Ei tehdä: ' + esc(p.pois.syy) + "</span>" : "") + "</span>" +
          '<span class="sp-cnt">' + (p.pois ? "pois" : Model.kohtaTehty(p) + "/" + (p.maara || 1)) + (p.naytteet ? "<br>näytt. " + Model.kohtaNaytteet(p) + "/" + p.naytteet : "") + "</span></button>";
      }).join("") +
      '<div class="kl-rivi2">' + (nayta.length < k.suunnitelma.length ? '<button type="button" class="btn btn-ghost" data-a="kaikki">Näytä kaikki (' + k.suunnitelma.length + ")</button>" : kaikki && avoimet.length < k.suunnitelma.length ? '<button type="button" class="btn btn-ghost" data-a="kaikki">Näytä vain avoimet</button>' : "") +
      '<button type="button" class="btn btn-ghost" data-a="kokoa">Muokkaa listaa</button></div></div>';
  }
  function liitteet(k, auki) {
    const pohjat = k.kerrokset.filter((e) => e.planId), tied = KaLahto.siirra(k) || [], hu = k.huomiot || [], ai = k.aiemmat || [];
    const chips = [tied.length ? "📄 " + tied.length + (tied.length === 1 ? " liite" : " liitettä") : "📄 Ei liitteitä", pohjat.length ? "🗺 " + (pohjat.length === 1 ? "Pohjakuva" : pohjat.length + " pohjakuvaa") : "🗺 Ei pohjakuvaa",
      k.tilat.length ? k.tilat.length + " tilaa" : "", hu.length ? "⚠ " + hu.length + " huomiota" : ""].filter(Boolean);
    return '<details class="card att"' + (auki ? " open" : "") + '><summary><span><b>Liitteet</b><span class="att-chips">' + chips.map((c) => "<span>" + esc(c) + "</span>").join("") + '</span></span></summary><div class="att-body">' +
      (hu.length ? '<div class="kl-label">Huomioitavaa kentällä</div><ul class="kl-huom">' + hu.map((h) => "<li>" + esc(h.teksti) + "</li>").join("") + "</ul>" : "") +
      (ai.length ? '<div class="kl-label">Aiemmat tutkimukset</div><ul class="kl-huom">' + ai.map((a) => "<li><b>" + esc([a.raportti, a.pvm].filter(Boolean).join(" ")) + "</b> " + esc(a.teksti || "") + "</li>").join("") + "</ul>" : "") +
      '<div class="kl-label">Tiedostot</div>' + (tied.length ? tied.map((x) => '<div class="kl-liite"><button type="button" class="kl-liite-n" data-avaa="' + x.id + '">' + esc(x.nimi) + (x.laji ? "<small>" + esc(x.laji) + "</small>" : "") + "</button>" +
        '<button type="button" class="kl-pois" data-ldel="' + x.id + '" aria-label="Poista liite">✕</button></div>').join("") : '<p class="hint" style="margin:0 0 6px">Ei liitteitä. Lisää esim. tutkimussuunnitelma tai piirustuksia (PDF tai kuva).</p>') +
      '<div class="kl-label">Pohjakuvat</div>' + (k.kerrokset.length ? k.kerrokset.map((e) => '<div class="kl-liite"><span class="kl-liite-n">' + esc(e.nimi) + "<small>" + (e.planId ? "pohjakuva · " + k.tilat.filter((t) => t.kerrosId === e.id).length + " tilaa" : "ei pohjakuvaa") + "</small></span></div>").join("")
        : '<p class="hint" style="margin:0 0 6px">Ei pohjakuvaa. Pohjakuvaan merkitään, missä kirjaukset tehtiin.</p>') +
      '<div class="kl-rivi2" style="margin-top:10px"><button type="button" class="btn btn-outline" data-a="liite">＋ Liite</button><a class="btn btn-outline" href="#/k/' + k.id + '/lahtotiedot/pohjat">＋ Pohjakuva</a></div></div></details>';
  }
  function kirjausKortti(h) {
    const tark = KL.tarkennus(h);
    return '<button type="button" class="entry-card kl-kirjaus" data-h="' + h.id + '"><span class="entry-main"><span class="entry-title">' + esc(KL.otsikko(h)) + "</span>" +
      (tark ? '<span class="entry-sub">' + esc(tark) + "</span>" : "") + "</span></button>";
  }
  function pohjakuva(k) {
    const pohjat = k.kerrokset.filter((e) => e.planId);
    if (!pohjat.length) return "";
    if (!S.uKerros || !pohjat.some((e) => e.id === S.uKerros)) S.uKerros = pohjat[0].id;
    const ker = Model.kerros(S.uKerros);
    const n = (e) => S.havainnot.filter((h) => h.sijainti && h.sijainti.kerrosId === e.id).length;
    return '<div class="card kl-pk"><div class="kl-pk-ots"><h2 style="margin:0">Pohjakuva' + (pohjat.length === 1 && ker.nimi ? " · " + esc(ker.nimi) : "") + "</h2></div>" +
      (pohjat.length > 1 ? '<div class="u-tabs" role="tablist">' + pohjat.map((e) => '<button type="button" class="u-tab" role="tab" data-ker="' + e.id + '" aria-selected="' + (e.id === S.uKerros) + '">' + esc(e.nimi) + (n(e) ? " · " + n(e) : "") + "</button>").join("") + "</div>" : "") +
      '<div class="plan-wrap u-plan" data-uplan><img src="' + Model.url(ker.planId) + '" alt="Pohjakuva ' + esc(ker.nimi) + '" draggable="false"' + (kuvaSuhde[ker.planId] ? ' style="aspect-ratio:' + kuvaSuhde[ker.planId] + '"' : "") + ">" +
        (window.Plan ? Plan.merkinnatSvg(ker) + Plan.pinsHtml(ker.id) : "") + "</div>" +
      '<p class="hint">Napauta tilaa, niin uusi kirjaus tulee siihen kohtaan. Zoomaa kahdella sormella.</p>' +
      '<button type="button" class="btn btn-outline btn-block" data-a="piirra">✎ Piirrä ja merkitse' + ((ker.merkinnat || []).length ? " (" + ker.merkinnat.length + ")" : "") + "</button></div>";
  }
  function lisaaToimintoja(k, auki) {
    const yp = KL.yllapitaja();
    const lk = (k.lampokuvat || []).length;
    return '<details class="card more-menu"><summary><h2 style="margin:0">Lisää toimintoja</h2></summary><div class="more-body">' +
      (auki ? "" : '<a class="btn btn-outline btn-block" href="#/k/' + k.id + '/pohja">🗺 Pohjakuvan merkinnät</a>' +
        '<a class="btn btn-outline btn-block" href="#/k/' + k.id + '/lampo">🌡 Lämpökuvaus' + (lk ? " · " + lk + " LK-merkintää" : "") + "</a>") +
      (yp ? '<a class="btn btn-outline btn-block" href="#/menetelmat">✎ Muokkaa menetelmiä</a>' : "") +
      '<button type="button" class="btn btn-ghost btn-block kl-poista" data-act="deleteKohde">Poista kohde tältä laitteelta</button></div></details>';
  }

  /* ---------- Näkymä ---------- */
  async function view() {
    const k = S.kohde;
    S.edellinenKohde = k.id;
    const auki = !!k.klMuokkaus;
    const pohjat = k.kerrokset.filter((e) => e.planId);
    if (!S.uKerros || !pohjat.some((e) => e.id === S.uKerros)) S.uKerros = pohjat[0] ? pohjat[0].id : null;
    if (S.uKerros) await Model.ensureUrls([Model.kerros(S.uKerros).planId]);
    const puuteN = S.havainnot.filter((h) => (Check.purkuPuutteet ? Check.purkuPuutteet(h) : Check.havaintoPuutteet(h)).length).length;
    const yk = (k.yleiskuvat || []).length;
    const hav = S.havainnot.slice().sort((a, b) => (a.nro || 0) - (b.nro || 0));
    app().innerHTML = App.topbar({ title: auki && k.nimiTilapainen ? "Uusi kohde" : k.nimi || "Kohteen tiedot", back: "#/", wrap: true }) +
      '<main class="kl kl-sivu kl-kohdesivu' + (auki ? " kl-muokkaus" : "") + '">' + (KaLahto.tilaHtml ? KaLahto.tilaHtml() : "") +
      (auki ? pakettiKortti(k) + raporttiKortti(k) : "") +
      kohdeKortti(k, auki) + tarkistuslista(k) + liitteet(k, auki && !k.suunnitelma.length && !(k.lahtoTila || {}).claude) +
      (auki ? "" :
        pohjakuva(k) +
        '<div class="card"><h2>Tehdyt kirjaukset <span class="badge">' + hav.length + "</span></h2>" +
          (hav.length ? hav.map(kirjausKortti).join("") : '<div class="empty">Ei vielä kirjauksia.<br>Aloita alhaalta: ”Uusi kirjaus”.</div>') +
          (yk ? '<a class="entry-card kl-kirjaus kl-yk" href="#/k/' + k.id + '/yleiskuvat"><span class="entry-main"><span class="entry-title">Yleiskuvat</span><span class="entry-sub">' + yk + (yk === 1 ? " kuva" : " kuvaa") + "</span></span></a>" : "") + "</div>" +
        '<a class="card kl-purku" href="#/k/' + k.id + '/lahto"><div class="grow"><b>Purku ja raportti</b><div class="hint">' +
          esc(puuteN ? "Täydennettävää " + puuteN + " kirjauksessa · tee autossa tai toimistolla" : hav.length ? "Kirjaukset valmiina · raportointipaketti" : "Kun kirjaukset on tehty") + '</div></div><span class="kl-nuoli">›</span></a>') +
      lisaaToimintoja(k, auki) +
      "</main>" + (auki ? "" : KL.alapalkki("kohde"));
    sido(k, auki);
    if (S.jalkiToast) { const jt = S.jalkiToast; S.jalkiToast = null; setTimeout(() => toast(jt.msg, 4000, jt.act || null), 300); }
  }

  const tallennaKohde = UI.debounce(() => Model.saveKohde(), 400);

  function sido(k, auki) {
    const r = app();
    r.oninput = (e) => {
      const t = e.target.closest("[data-kf]");
      if (!t) return;
      k[t.dataset.kf] = t.value;
      if (t.dataset.kf === "nimi") { delete k.nimiTilapainen; const h1 = document.querySelector(".topbar h1"); if (h1) h1.textContent = k.nimi || "Uusi kohde"; }
      tallennaKohde();
    };
    r.onchange = async (e) => {
      const rp = e.target.closest("[data-rap]");
      if (rp) {
        if (rp.value) Raportit.aseta(k, rp.value, null); else { k.raportti = null; k.oletusMenetelma = null; }
        await Model.saveKohde(); view();
      }
    };
    r.onclick = async (e) => {
      const h = e.target.closest("[data-h]");
      if (h) { location.hash = "#/k/" + k.id + "/h/" + h.dataset.h; return; }
      const p = e.target.closest(".sp-item[data-p]");
      if (p) { kohdasta(Model.kohta(p.dataset.p)); return; }
      const kr = e.target.closest("[data-ker]");
      if (kr) { S.uKerros = kr.dataset.ker; view(); return; }
      const ota = e.target.closest("[data-ota]");
      if (ota) { await otaKayttoon(k, ota.dataset.ota); return; }
      const oh = e.target.closest("[data-ohita]");
      if (oh) { k.pakettiOhitetut = (k.pakettiOhitetut || []).filter((x) => x.id !== oh.dataset.ohita); await Model.saveKohde(); view(); return; }
      const av = e.target.closest("[data-avaa]");
      if (av) { avaaLiite(k, av.dataset.avaa); return; }
      const ld = e.target.closest("[data-ldel]");
      if (ld) { KaLahto.poista(ld.dataset.ldel, () => view()); return; }
      const a = e.target.closest("[data-a]");
      if (!a) return;
      const act = a.dataset.a;
      if (act === "muokkaa") { k.klMuokkaus = true; await Model.saveKohde(); view(); window.scrollTo(0, 0); }
      else if (act === "valmis") {
        const puuttuu = [!k.raportti || !k.raportti.length ? "raporttityyppi" : "", !String(k.nimi || "").trim() || k.nimiTilapainen ? "kohteen nimi" : "", !String(k.tutkija || "").trim() ? "tutkijan nimi" : ""].filter(Boolean);
        if (puuttuu.length) { toast("Täytä vielä: " + puuttuu.join(", "), 3500); return; }
        if (k.tutkija && window.KLKayttajat && !KLKayttajat.lista().some((u) => u.nimi === k.tutkija)) { KLKayttajat.lisaa(k.tutkija); if (!KLKayttajat.aktiivinen()) KLKayttajat.aseta(k.tutkija); }
        delete k.klMuokkaus; tallennaKohde.flush && tallennaKohde.flush(); await Model.saveKohde(); view(); window.scrollTo(0, 0);
      }
      else if (act === "paketti") {
        const f = await UI.pickFile(".json,.zip,application/json,application/zip,text/plain", false);
        if (f.length && await KL.tuoPaketti(f[0])) view();
      }
      else if (act === "kaikki") { naytaKaikki = naytaKaikki === k.id ? null : k.id; view(); }
      else if (act === "kokoa") kokoa(k);
      else if (act === "liite") KaLahto.lisaa(() => view());
      else if (act === "piirra") { const ker = Model.kerros(S.uKerros); if (ker && await Plan.merkitse(ker)) view(); }
    };
    // Pohjakuva: napautus aloittaa kirjauksen siihen kohtaan (tila tunnistetaan), merkin napautus avaa kirjauksen
    const up = r.querySelector("[data-uplan]"), ker = S.uKerros && Model.kerros(S.uKerros);
    if (up && ker) {
      const uz = window.Zoom ? Zoom.attach(up, "kl:" + ker.id, { fullscreen: true, vainKokoNaytto: true, kerros: ker.id }) : null;
      up.addEventListener("click", (e) => {
        if (uz && uz.moved && uz.moved()) return;
        if (e.target.closest(".zctl")) return;
        const o = e.target.closest("[data-obs]");
        if (o) { if (uz && uz.state.full) uz.reset(); location.hash = "#/k/" + k.id + "/h/" + o.dataset.obs; return; }
        const rm = e.target.closest("[data-room]");
        const b = (up.querySelector(".zinner") || up).getBoundingClientRect();
        const pt = { x: Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), y: Math.min(1, Math.max(0, (e.clientY - b.top) / b.height)) };
        const t = Plan.tilaKohdassa(ker.id, pt, up.querySelector("img"), { pin: rm && rm.dataset.room });
        if (uz && uz.state.full) uz.reset();
        location.hash = "#/k/" + k.id + "/uusi?" + KL.presetKyselyksi({ tilaId: t ? t.id : null, kerrosId: ker.id, piste: pt });
      });
      if (App.rajaaPohja) App.rajaaPohja(up, ker, uz);
      if (Plan.esilaskeTilat) Plan.esilaskeTilat(ker.id, up.querySelector("img"));
      const img = up.querySelector("img");
      const talteen = () => { if (img.naturalWidth) kuvaSuhde[ker.planId] = img.naturalWidth + "/" + img.naturalHeight; };
      if (img.complete) talteen(); else img.addEventListener("load", talteen, { once: true });
    }
    const kuuntele = () => { if (location.hash === "#/k/" + k.id) view(); };
    document.addEventListener("ks-lahto", kuuntele);
    S.cleanup = () => document.removeEventListener("ks-lahto", kuuntele);
  }

  /* Tarkistuslistan rivi: menetelmä on valittu, joten kamera aukeaa suoraan tähän kohtaan */
  function kohdasta(p) {
    if (!p) return;
    const k = S.kohde, oma = KL.omaNakyma(p.menetelma);
    if (oma) { location.hash = oma; return; }
    if (p.menetelma === "lampokuvaus" && (k.lampokuvat || []).length) { /* LK-merkinnät erikseen Lisää toimintoja -kohdassa */ }
    // Avaukset tehty, näytteitä puuttuu: näytteenotto tähän kohtaan
    const mid = p.naytteet && Model.kohtaTehty(p) >= (p.maara || 1) ? "nayte" : p.menetelma;
    location.hash = "#/k/" + k.id + "/kuvaus?" + KL.kysely({ m: mid, kohta: p.id });
  }

  async function otaKayttoon(k, id) {
    const o = (k.pakettiOhitetut || []).find((x) => x.id === id);
    if (!o || !o.raaka) return;
    const r = await Paketti.kayta([o.raaka]);
    k.pakettiOhitetut = k.pakettiOhitetut.filter((x) => x.id !== id);
    await Model.saveKohde();
    toast(r && r.n ? "Otettu käyttöön" : "Ei muutoksia", 2000);
    view();
  }

  async function avaaLiite(k, id) {
    const x = (KaLahto.siirra(k) || []).find((y) => y.id === id);
    if (!x || !x.tiedosto) return;
    const f = await DB.get("tiedostot", x.tiedosto);
    if (!f || !f.blob) { toast("Tiedostoa ei löytynyt laitteelta"); return; }
    const url = URL.createObjectURL(f.blob);
    const a = document.createElement("a"); a.href = url; a.target = "_blank"; a.rel = "noopener"; a.download = x.nimi || "liite";
    if (/pdf|image/.test(f.blob.type || "")) a.removeAttribute("download");
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  /* ---------- Tarkistuslistan kokoaminen ja muokkaus ---------- */
  function kokoa(k) {
    let haku = "";
    const valittavat = () => M.MENETELMAT.filter((m) => !m.piilotettu);
    sheet('<div data-ko></div>', (el, close) => {
      const paint = () => {
        const rivit = k.suunnitelma.map((p) => '<div class="kl-kokoa-r"><div class="grow"><b>' + esc(M.menetelma(p.menetelma).nimi) + "</b>" +
          '<input type="text" data-kuv="' + p.id + '" value="' + esc(p.kuvaus || "") + '" placeholder="Tarkennus, esim. alapohja, luokat 110 ja 118"></div>' +
          '<div class="kl-maara"><button type="button" data-m="' + p.id + '" data-d="-1" aria-label="Vähennä">−</button><b>' + (p.maara || 1) + '</b><button type="button" data-m="' + p.id + '" data-d="1" aria-label="Lisää">＋</button></div>' +
          '<button type="button" class="kl-pois" data-del="' + p.id + '" aria-label="Poista kohta">✕</button></div>').join("");
        const q = haku.trim().toLowerCase();
        const osumat = valittavat().filter((m) => !q || m.nimi.toLowerCase().includes(q) || String(m.lyhyt || "").toLowerCase().includes(q));
        el.querySelector("[data-ko]").innerHTML = "<h3>Tutkimussuunnitelman tarkistuslista</h3>" +
          (rivit || '<p class="hint">Valitse alta menetelmät, jotka tutkimussuunnitelmassa on. Määrää voi muuttaa ＋ ja − -painikkeilla.</p>') +
          '<div class="kl-label" style="margin-top:14px">Lisää menetelmä</div><input type="search" data-haku placeholder="Hae menetelmää…" value="' + esc(haku) + '" autocomplete="off">' +
          '<div class="kl-kokoa-lista">' + osumat.map((m) => '<button type="button" class="kl-kokoa-m" data-lisaa="' + m.id + '">＋ ' + esc(m.nimi) + "</button>").join("") + "</div>" +
          '<div class="row-btns" style="margin-top:12px">' + (window.PlanImport ? '<button class="btn" data-tarjous>Lue tarjouksesta (PDF)</button>' : "") + '<button class="btn btn-primary" data-close>Valmis</button></div>';
        const hi = el.querySelector("[data-haku]");
        hi.addEventListener("input", () => { haku = hi.value; const pos = hi.selectionStart; paint(); const h2 = el.querySelector("[data-haku]"); h2.focus(); try { h2.setSelectionRange(pos, pos); } catch (e2) { /* ohita */ } });
      };
      paint();
      el.addEventListener("input", (e) => {
        const kv = e.target.closest("[data-kuv]");
        if (kv) { const p = Model.kohta(kv.dataset.kuv); if (p) { p.kuvaus = kv.value; tallennaKohde(); } }
      });
      el.addEventListener("click", async (e) => {
        const m = e.target.closest("[data-m]");
        if (m) { const p = Model.kohta(m.dataset.m); p.maara = Math.max(1, (p.maara || 1) + parseInt(m.dataset.d, 10)); await Model.saveKohde(); paint(); return; }
        const d = e.target.closest("[data-del]");
        if (d) {
          const p = Model.kohta(d.dataset.del), n = S.havainnot.filter((h) => h.suunnitelmaId === p.id).length;
          if (n && !(await confirmSheet({ title: "Poistetaanko kohta?", text: n + " kirjausta on liitetty tähän kohtaan. Kirjaukset säilyvät.", ok: "Poista kohta", danger: true }))) return;
          S.havainnot.filter((h) => h.suunnitelmaId === p.id).forEach((h) => { h.suunnitelmaId = null; Model.saveHavainto(h); });
          k.suunnitelma = k.suunnitelma.filter((x) => x.id !== p.id); await Model.saveKohde(); paint(); return;
        }
        const l = e.target.closest("[data-lisaa]");
        if (l) { k.suunnitelma.push({ id: DB.uid("p_"), menetelma: l.dataset.lisaa, kuvaus: "", maara: 1, tilaId: null, pois: null }); haku = ""; await Model.saveKohde(); paint(); return; }
        if (e.target.closest("[data-tarjous]")) { close(); await PlanImport.importPdf(); view(); return; }
        if (e.target.closest("[data-close]")) close();
      });
    }, { onClose: () => { tallennaKohde.flush && tallennaKohde.flush(); view(); } });
  }

  window.KL = Object.assign(window.KL || {}, { kohde: view, kohdasta });
})();
