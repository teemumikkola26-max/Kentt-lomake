/* =========================================================================
   kl-kayttajat.js – käyttäjät ja pääkäyttäjät tällä laitteella (K6)

   Alkuperäisen Aloitussivun käyttäjälista ilman Supabasea: lista ja valittu
   käyttäjä ovat laitteella (localStorage). Valittu käyttäjä on uusien
   kohteiden tutkija ja kirjausten tekijä (Asetukset: tutkija.nimi).
   Pääkäyttäjä näkee ylläpitotoiminnot (Muokkaa menetelmiä). Jos pääkäyttäjiä
   ei ole valittu, kaikki näkevät ne. Tämä ei ole tietoturvaratkaisu vaan
   pitää kenttätutkijan näkymän yksinkertaisena. Kun SharePoint otetaan
   käyttöön, rooli voidaan ottaa Microsoft-tililtä (Cloud.user()).
   ========================================================================= */
(function () {
  "use strict";
  const AVAIN = "kl.kayttajat.v1", AKTIIVI = "kl.kayttaja.v1";
  const lue = () => { try { const a = JSON.parse(localStorage.getItem(AVAIN) || "[]"); return Array.isArray(a) ? a.filter((u) => u && u.nimi) : []; } catch (e) { return []; } };
  const kirjoita = (l) => { try { localStorage.setItem(AVAIN, JSON.stringify(l)); } catch (e) { /* ohita */ } };

  function lista() { return lue().sort((a, b) => a.nimi.localeCompare(b.nimi, "fi")); }
  function aktiivinen() {
    let n = ""; try { n = localStorage.getItem(AKTIIVI) || ""; } catch (e) { /* ohita */ }
    return lista().some((u) => u.nimi === n) ? n : "";
  }
  function aseta(nimi) {
    try { if (nimi) localStorage.setItem(AKTIIVI, nimi); else localStorage.removeItem(AKTIIVI); } catch (e) { /* ohita */ }
    if (nimi && window.Asetukset) Asetukset.set("tutkija.nimi", nimi);
  }
  function lisaa(nimi) {
    nimi = String(nimi || "").trim().replace(/\s+/g, " ").slice(0, 80);
    if (!nimi) return false;
    const l = lue();
    if (l.some((u) => u.nimi.toLowerCase() === nimi.toLowerCase())) return false;
    l.push({ nimi, paa: false }); kirjoita(l);
    if (!aktiivinen()) aseta(nimi);
    return true;
  }
  function poista(nimi) {
    kirjoita(lue().filter((u) => u.nimi !== nimi));
    if (aktiivinen() === "" ) { const e = lista()[0]; aseta(e ? e.nimi : ""); }
  }
  function asetaPaa(nimi, on) { const l = lue(); l.forEach((u) => { if (u.nimi === nimi) u.paa = !!on; }); kirjoita(l); }
  const paakayttajat = () => lue().filter((u) => u.paa).map((u) => u.nimi);
  function onYllapitaja() {
    const u = window.Cloud && Cloud.enabled && Cloud.user ? Cloud.user() : null;
    if (u && typeof u.yllapitaja === "boolean") return u.yllapitaja;
    const p = paakayttajat();
    return !p.length || p.includes(aktiivinen());
  }

  /* Käyttäjän valinta (yläpalkin painike) */
  function valintaIkkuna(onDone) {
    const { esc, sheet, toast } = UI;
    sheet("<div data-k></div>", (el, close) => {
      const paint = () => {
        const l = lista(), a = aktiivinen();
        el.querySelector("[data-k]").innerHTML = "<h3>Käyttäjä tällä laitteella</h3>" +
          '<p class="hint" style="margin:0 0 10px">Valittu käyttäjä tulee uusien kohteiden tutkijaksi ja kirjausten tekijäksi.</p>' +
          (l.length ? '<div class="kl-kayt-l">' + l.map((u) => '<button type="button" class="chip" data-u="' + esc(u.nimi) + '" aria-pressed="' + (u.nimi === a) + '">' + esc(u.nimi) + (u.paa ? " · pääkäyttäjä" : "") + "</button>").join("") + "</div>" : "") +
          '<label class="field" style="margin-top:12px"><span>Lisää käyttäjä</span><input type="text" data-uusi placeholder="Etunimi Sukunimi" maxlength="80" autocomplete="off"></label>' +
          '<div class="row-btns"><button class="btn" data-close>Sulje</button><button class="btn btn-primary" data-lisaa>Lisää</button></div>';
      };
      paint();
      el.addEventListener("click", (e) => {
        const u = e.target.closest("[data-u]");
        if (u) { aseta(u.dataset.u); close(); if (onDone) onDone(); return; }
        if (e.target.closest("[data-close]")) { close(); return; }
        if (e.target.closest("[data-lisaa]")) {
          const i = el.querySelector("[data-uusi]");
          if (!lisaa(i.value)) { toast(i.value.trim() ? "Käyttäjä on jo listalla" : "Kirjoita nimi"); return; }
          aseta(i.value.trim().replace(/\s+/g, " ")); close(); if (onDone) onDone();
        }
      });
    });
  }

  window.KLKayttajat = { lista, aktiivinen, aseta, lisaa, poista, asetaPaa, paakayttajat, onYllapitaja, valintaIkkuna };
})();
