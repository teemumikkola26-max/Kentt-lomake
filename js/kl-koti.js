/* =========================================================================
   kl-koti.js – Aloitussivu ja uuden kohteen aloitus (K6)

   Aloitussivu (Teemu 15.12.2026): selkeä lista kesken olevista kohteista,
   Uusi kohde, arkisto (valmiit kohteet pois aloitussivulta) sekä Asetukset ja
   ylläpito ilman raporttipohjia ja lomakkeiden siirtotyökalua.
   Uusi kohde: ensin lähtötietopaketti, jos sellainen on (#/uusi), sitten
   kohteen sivu tiedot auki (kl-kohde.js).
   ========================================================================= */
(function () {
  "use strict";
  const { icon, esc, toast, sheet, confirmSheet, pvm } = UI;
  const { S, Model } = App;
  const app = () => document.getElementById("app");

  function kayttajaNappi() {
    const a = window.KLKayttajat ? KLKayttajat.aktiivinen() : "";
    return '<button type="button" class="kl-userchip" data-koti="kayttaja" aria-label="Käyttäjä tällä laitteella">👤 ' + esc(a || "Lisää käyttäjä") + " ▾</button>";
  }

  async function koti() {
    S.kohde = null;
    if (window.Paikannus) Paikannus.pysayta();
    Model.resetUrls();
    const kaikki = (await DB.all("kohteet")).sort((a, b) => b.updated - a.updated);
    const auki = kaikki.filter((k) => !k.arkistoitu), arkisto = kaikki.filter((k) => k.arkistoitu);
    const hav = {};
    for (const k of kaikki) hav[k.id] = await DB.byKohde("havainnot", k.id);
    const kortti = (k) => {
      const h = hav[k.id] || [], st = App.vientiTila ? App.vientiTila(k, h) : { msg: "" };
      const rap = window.Raportit ? Raportit.nimi(k) : "";
      const tagit = [h.length ? '<span class="tag">' + h.length + (h.length === 1 ? " kirjaus" : " kirjausta") + "</span>" : "",
        st.msg ? '<span class="tag ' + (st.cls === "ok" ? "ok" : "warn") + '">' + esc(st.cls === "ok" ? st.msg : "Ei viety") + "</span>" : ""].join("");
      return '<div class="draft-card"><a class="dc-main" href="#/k/' + k.id + '"><div class="dc-title">' + esc(k.nimi || "Nimetön kohde") + "</div>" +
        '<div class="dc-meta">' + esc([rap, k.osoite, k.pvm ? pvm(k.pvm) : ""].filter(Boolean).join(" · ")) + "</div>" +
        (tagit.trim() ? '<div class="dc-tags">' + tagit + "</div>" : "") + "</a>" +
        '<button type="button" class="dc-more" data-more="' + k.id + '" aria-label="Kohteen toiminnot">⋯</button></div>';
    };
    const kayt = window.KLKayttajat ? KLKayttajat.lista() : [];
    const yp = KL.yllapitaja();
    app().innerHTML =
      '<header class="topbar kl-koti-tb"><img class="tb-logo" src="pbm-logo.png" alt="PBM"><div class="tb-title"><h1>Kenttälomake</h1></div>' + kayttajaNappi() + "</header>" +
      '<main class="kl kl-sivu kl-koti">' +
      '<button type="button" class="btn btn-primary btn-block kl-uusikohde" data-koti="uusi">＋ Uusi kohde</button>' +
      (auki.length ? '<div class="section-label">Kesken olevat</div>' + auki.map(kortti).join("")
        : '<div class="empty">Ei kesken olevia kohteita.<br>Aloita painamalla ”Uusi kohde”.</div>') +
      (arkisto.length ? '<details class="card kl-arkisto"><summary><b>Arkisto</b><span class="badge">' + arkisto.length + "</span></summary>" +
        '<p class="hint">Valmiit kohteet. Palauta kohde, jos sitä pitää vielä täydentää.</p>' + arkisto.map(kortti).join("") + "</details>" : "") +
      '<details class="admin"><summary>Asetukset ja ylläpito</summary><div class="admin-body">' +
        "<h2>Käyttäjät</h2>" +
        '<p class="hint">Valittu käyttäjä tulee uusien kohteiden tutkijaksi. Pääkäyttäjät näkevät ylläpitotoiminnot, kuten menetelmien muokkauksen. Jos pääkäyttäjiä ei ole valittu, kaikki näkevät ne.</p>' +
        (kayt.length ? kayt.map((u) => '<div class="u-row"><span class="u-name">' + esc(u.nimi) + (u.nimi === KLKayttajat.aktiivinen() ? ' <span class="u-admin-tag">valittu</span>' : "") + "</span>" +
          (yp ? '<label class="u-admin"><input type="checkbox" data-paa="' + esc(u.nimi) + '"' + (u.paa ? " checked" : "") + "> Pääkäyttäjä</label>" : (u.paa ? '<span class="u-admin-tag">pääkäyttäjä</span>' : "")) +
          (yp ? '<button type="button" class="dc-more" data-upois="' + esc(u.nimi) + '" aria-label="Poista käyttäjä">✕</button>' : "") + "</div>").join("") : "") +
        '<div class="u-add"><input type="text" data-uusikayt placeholder="Uuden käyttäjän nimi" maxlength="80" autocomplete="off" aria-label="Uuden käyttäjän nimi"><button type="button" class="dc-btn dc-btn-primary" data-koti="lisaaKayttaja">Lisää</button></div>' +
        (yp ? "<h2>Menetelmät</h2>" + '<a class="dc-btn dc-btn-block" href="#/menetelmat">✎ Muokkaa menetelmiä</a>' + '<p class="hint">Menetelmäeditori toimii parhaiten tietokoneella.</p>' : "") +
        "<h2>Sovellus</h2>" +
        '<a class="dc-btn dc-btn-block" href="#/asetukset">⚙ Asetukset</a>' +
        '<button type="button" class="dc-btn dc-btn-block" data-act="restore">⬆ Palauta varmuuskopio (ZIP)</button>' +
        '<p class="hint">Tiedot tallentuvat vain tähän puhelimeen, kunnes viet ne. Vie raportointipaketti jokaisen kenttäpäivän päätteeksi. SharePoint-tallennus otetaan käyttöön myöhemmin.</p>' +
      "</div></details>" +
      '<footer class="note"><img src="pbm-logo.png" alt=""><span>PBM · Kenttälomake ' + esc(window.APP_VERSION || "") + "</span></footer>" +
      "</main>";
    const r = app();
    r.onclick = async (e) => {
      const m = e.target.closest("[data-more]");
      if (m) { kohdeValikko(kaikki.find((k) => k.id === m.dataset.more)); return; }
      const up = e.target.closest("[data-upois]");
      if (up) {
        if (await confirmSheet({ title: "Poistetaanko " + up.dataset.upois + "?", text: "Käyttäjä poistetaan tämän laitteen listalta. Kohteet ja kirjaukset säilyvät.", ok: "Poista", danger: true })) { KLKayttajat.poista(up.dataset.upois); koti(); }
        return;
      }
      const b = e.target.closest("[data-koti]");
      if (!b) return;
      const a = b.dataset.koti;
      if (a === "uusi") location.hash = "#/uusi";
      else if (a === "kayttaja") KLKayttajat.valintaIkkuna(koti);
      else if (a === "lisaaKayttaja") {
        const i = r.querySelector("[data-uusikayt]");
        if (!KLKayttajat.lisaa(i.value)) { toast(i.value.trim() ? "Käyttäjä on jo listalla" : "Kirjoita nimi"); return; }
        koti();
      }
    };
    r.onchange = (e) => {
      const c = e.target.closest("[data-paa]");
      if (c) { KLKayttajat.asetaPaa(c.dataset.paa, c.checked); koti(); }
    };
  }

  function kohdeValikko(k) {
    if (!k) return;
    sheet("<h3>" + esc(k.nimi || "Nimetön kohde") + "</h3>" +
      '<div class="kl-valikko">' +
      (k.arkistoitu ? '<button class="btn btn-block" data-v="palauta">Palauta kesken oleviin</button>' : '<button class="btn btn-block" data-v="arkistoi">Arkistoi (valmis kohde)</button>') +
      '<button class="btn btn-block" data-v="avaa">Avaa kohde</button>' +
      '<button class="btn btn-danger btn-block" data-v="poista">Poista kohde tältä laitteelta</button>' +
      '<button class="btn btn-block" data-close>Peruuta</button></div>', (el, close) => {
      el.addEventListener("click", async (e) => {
        const b = e.target.closest("[data-v]");
        if (!b) return;
        const v = b.dataset.v;
        close();
        if (v === "avaa") { location.hash = "#/k/" + k.id; return; }
        if (v === "arkistoi" || v === "palauta") {
          const hav = await DB.byKohde("havainnot", k.id), st = App.vientiTila ? App.vientiTila(k, hav) : {};
          if (v === "arkistoi" && st.cls === "warn" && !(await confirmSheet({ title: "Kohdetta ei ole viety", text: "Kirjaukset ovat vain tässä puhelimessa. Arkistoitu kohde säilyy laitteella, ja sen voi palauttaa milloin tahansa.", ok: "Arkistoi silti" }))) return;
          k.arkistoitu = v === "arkistoi" ? Date.now() : null;
          await DB.put("kohteet", k);
          toast(v === "arkistoi" ? "Kohde arkistoitu" : "Kohde palautettu", 2500);
          koti();
          return;
        }
        if (v === "poista") {
          if (!(await confirmSheet({ title: "Poistetaanko kohde?", text: "Kaikki kohteen kirjaukset, kuvat ja sanelut poistetaan tältä laitteelta. Vie raportointipaketti ensin, jos tarvitset aineistoa.", ok: "Poista kohde", danger: true }))) return;
          if (!(await confirmSheet({ title: "Vahvista poisto", text: "Poistoa ei voi perua.", ok: "Poista lopullisesti", danger: true }))) return;
          await DB.deleteKohde(k.id);
          koti();
        }
      });
    });
  }

  /* ---------- Uusi kohde: 1. lähtötietopaketti ---------- */
  async function uusi() {
    app().innerHTML = App.topbar({ title: "Uusi kohde", back: "#/" }) +
      '<main class="kl kl-sivu">' +
      '<div class="card kl-uusi1"><h2>Lähtötietopaketti</h2>' +
        '<p>Jos kohteesta on tehty lähtötietopaketti, tuo se ensin. Raporttityyppi, kohteen tiedot, tarkistuslista, pohjakuvat ja liitteet täyttyvät siitä.</p>' +
        '<button type="button" class="btn btn-primary btn-block" data-u="paketti">⬇ Tuo lähtötietopaketti (.zip)</button>' +
        '<button type="button" class="btn btn-outline btn-block" data-u="ilman" style="margin-top:10px">Ei pakettia: syötä tiedot käsin</button></div>' +
      '<p class="hint" style="text-align:center">Paketin voi tuoda myöhemminkin kohteen sivulta.</p></main>';
    app().onclick = async (e) => {
      const b = e.target.closest("[data-u]");
      if (!b) return;
      if (b.dataset.u === "ilman") { const k = await luo(); location.hash = "#/k/" + k.id; return; }
      const f = await UI.pickFile(".json,.zip,application/json,application/zip,text/plain", false);
      if (!f.length) return;
      const k = await luo({ tilapainen: true });
      await App.loadKohde(k.id);
      const ok = await tuoPaketti(f[0]);
      if (!ok && !(await DB.get("kohteet", k.id))) return;
      location.hash = "#/k/" + k.id;
    };
  }
  async function luo(o) {
    o = o || {};
    const tutkija = (window.KLKayttajat && KLKayttajat.aktiivinen()) || (window.Asetukset && Asetukset.get("tutkija.nimi")) || "";
    const k = Model.newKohde({ nimi: o.tilapainen ? "Uusi kohde " + pvm(Date.now()) : "", tutkija });
    if (o.tilapainen) k.nimiTilapainen = true;
    k.klMuokkaus = true;          // kohteen tiedot auki, kunnes tutkija painaa Valmis
    await DB.put("kohteet", k);
    DB.requestPersist();
    return k;
  }

  /* Lähtötietopaketti suoraan kohteelle: varmat tiedot otetaan käyttöön ja näkyvät kohteen tiedoissa
     muokattavina. Epävarmat jätetään pois, ja niistä kerrotaan kohteen sivulla tarkistettaviksi. */
  async function tuoPaketti(f) {
    const r = await Paketti.tuoTiedosto(f, null, { suoraan: true });
    if (r && S.kohde) {
      const o = (S.kohde.pakettiOhitetut || []).length;
      toast("Lähtötietopaketti tuotu" + (o ? " · " + o + " epävarmaa tietoa tarkistettavaksi" : ""), 3500);
    }
    return r;
  }

  window.KL = Object.assign(window.KL || {}, { koti, uusi, tuoPaketti });
})();
