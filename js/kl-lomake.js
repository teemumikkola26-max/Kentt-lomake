/* =========================================================================
   kl-lomake.js – kirjauksen tiedot (K6, Teemu 15.12.2026)

   Kuten alkuperäisessä Kenttälomakkeessa, mutta
   - Osion tilalla sijainti: Valitse sijainti pohjakuvasta ja tilatunnus
     (ilman pohjakuvaa vain tilatunnus),
   - Valokuvat-kohdassa vain pikkukuvat; kuvan napautus suurentaa sen, ja siihen
     voi piirtää merkintöjä tai sen voi poistaa,
   - Sijainti pohjakuvalla -kohta on poistettu (sijainti on ylimpänä).
   Kamerassa saneltu tai kirjoitettu teksti on Lisähuomioissa; muutettu teksti
   tulkitaan uudelleen. Tallennus on automaattinen; Tallenna muistuttaa
   puuttuvista pakollisista tiedoista.
   #/k/<id>/h/<kirjaus> tai #/k/<id>/h/uusi (kamerasta ilman kuvia)
   ========================================================================= */
(function () {
  "use strict";
  const { esc, toast, sheet, confirmSheet } = UI;
  const { S, Model } = App;
  const app = () => document.getElementById("app");
  const tyhja = (v) => v == null || String(v).trim() === "";

  function kenttaHtml(h, f) {
    const v = h.kentat[f.k], arvo = v == null ? "" : String(v);
    const lahde = h.auto && (h.auto["k:" + f.k] || h.auto["t:" + f.k]);
    const saneltu = lahde === "sanelu" || lahde === "kuva";
    const laskettu = f.t === "calc" || f.kaava || f.laske;
    const puuttuu = f.req && !laskettu && (f.t === "table" ? !M.rivit(h, f).length : tyhja(v));
    const lab = '<label for="fld_' + f.k + '">' + esc(f.l || "") + (f.u ? " (" + esc(f.u) + ")" : "") + (f.req && !laskettu ? ' <span class="req">*</span>' : "") +
      (saneltu ? ' <span class="kl-tag">' + (lahde === "kuva" ? "kuvasta" : "sanelusta") + "</span>" : "") + "</label>";
    let ih;
    if (laskettu) ih = '<input type="text" id="fld_' + f.k + '" value="' + esc(arvo) + '" readonly class="kl-laskettu" placeholder="lasketaan">' + (M.kaavaSelite && M.kaavaSelite(f) ? '<div class="hint">' + esc(M.kaavaSelite(f)) + "</div>" : "");
    else if (f.t === "table") ih = taulukkoHtml(h, f);
    else if (f.t === "textarea") ih = '<textarea id="fld_' + f.k + '" data-f="' + f.k + '" rows="3" placeholder="' + esc(f.ph || "") + '">' + esc(arvo) + "</textarea>";
    else if (f.t === "select" && (f.o || []).length <= 4 && (f.o || []).every((o) => String(o).length <= 26) && !f.ow)
      ih = '<div class="chip-group">' + f.o.map((o) => '<button type="button" class="chip" data-chip="' + f.k + '" data-v="' + esc(o) + '" aria-checked="' + (o === arvo) + '">' + esc(o) + "</button>").join("") + "</div>";
    else if (f.t === "select") {
      const opts = (f.o || []).concat(arvo && !(f.o || []).includes(arvo) ? [arvo] : []);
      ih = f.ow || !f.suljettu ? '<input type="text" id="fld_' + f.k + '" data-f="' + f.k + '" list="dl_' + f.k + '" value="' + esc(arvo) + '" placeholder="Kirjoita tai valitse…" autocomplete="off"><datalist id="dl_' + f.k + '">' + opts.map((o) => '<option value="' + esc(o) + '">').join("") + "</datalist>"
        : '<select id="fld_' + f.k + '" data-f="' + f.k + '"><option value="">— valitse —</option>' + opts.map((o) => "<option" + (o === arvo ? " selected" : "") + ">" + esc(o) + "</option>").join("") + "</select>";
    }
    else if (f.t === "multi") { const sel = arvo.split(/\s*;\s*/).filter(Boolean); ih = '<div class="chip-group">' + (f.o || []).map((o) => '<button type="button" class="chip" data-multi="' + f.k + '" data-v="' + esc(o) + '" aria-checked="' + sel.includes(o) + '">' + esc(o) + "</button>").join("") + "</div>"; }
    else if (f.t === "time") ih = '<div class="kl-aika"><input type="time" id="fld_' + f.k + '" data-f="' + f.k + '" value="' + esc(arvo) + '"><button type="button" class="btn btn-outline btn-sm" data-nyt="' + f.k + '">Nyt</button></div>';
    else if (f.t === "date") ih = '<input type="date" id="fld_' + f.k + '" data-f="' + f.k + '" value="' + esc(arvo) + '">';
    else ih = '<input type="text" id="fld_' + f.k + '" data-f="' + f.k + '"' + (f.t === "num" ? ' inputmode="decimal"' : "") + ' value="' + esc(arvo) + '" placeholder="' + esc(f.ph || "") + '" autocomplete="off">';
    return '<div class="kl-kentta' + (puuttuu ? " has-error" : "") + (saneltu ? " kl-saneltu" : "") + '" data-kw="' + f.k + '">' + lab + ih + (f.ohje ? '<div class="hint">' + esc(f.ohje) + "</div>" : "") + "</div>";
  }
  const TILA = { reading: "luetaan kuvasta…", interrupted: "luku keskeytyi", error: "lukua ei saatu", flagged: "tarkista lukema", ok: "luettu kuvasta" };
  function taulukkoHtml(h, f) {
    const rows = M.rivit(h, f), cols = f.sarakkeet || [];
    return '<div class="kl-taulu">' + rows.map((r, i) => {
      const st = window.Meter && r._ocr ? Meter.rowState(r) : "manual";
      return '<div class="kl-taulurivi' + (st === "flagged" || st === "error" ? " kl-tarkista" : "") + '"><div class="kl-taulurivi-h">Rivi ' + (i + 1) + (r._sanelu ? ' <span class="kl-tag">sanelusta</span>' : "") +
        (st !== "manual" ? ' <span class="kl-tag kl-tag-' + st + '">' + esc(TILA[st] || "") + "</span>" : "") +
        (r._ocr ? '<button type="button" class="btn btn-sm btn-ghost" data-rtark="' + f.k + ":" + i + '">Tarkista</button>' : "") +
        '<button type="button" class="kl-pois" data-rpois="' + f.k + ":" + i + '" aria-label="Poista rivi">✕</button></div><div class="kl-taulurivi-k">' +
        cols.map((c) => '<label class="kl-solu"><span>' + esc(c.l) + (c.u ? " (" + esc(c.u) + ")" : "") + "</span>" +
          '<input type="' + (c.t === "date" ? "date" : "text") + '"' + (c.t === "num" ? ' inputmode="decimal"' : "") + ' data-r="' + f.k + ":" + i + ":" + c.k + '" value="' + esc(r[c.k] == null ? "" : r[c.k]) + '"></label>').join("") +
        "</div></div>";
    }).join("") +
      '<div class="kl-rivi2">' + (f.ocr && window.Meter ? '<button type="button" class="btn btn-outline" data-rocr="' + f.k + '">📷 Lue mittarista</button>' : "") +
      '<button type="button" class="btn btn-outline" data-rlisaa="' + f.k + '">＋ Lisää rivi</button></div></div>';
  }

  async function view(hid) {
    const k = S.kohde;
    let h = hid === "uusi" ? S.klLuonnos : Model.havainto(hid);
    if (!h || h.kohdeId !== k.id) { location.hash = "#/k/" + k.id; return; }
    const uusi = !h.nro;
    await Model.ensureUrls(h.kuvat.concat(k.kerrokset.map((e) => e.planId)).filter(Boolean));
    const m = M.menetelma(h.menetelma);
    const otsikko = () => (h.nro ? UI.nro(h) + " " : "") + (h.menetelma === "muu" && h.kentat.nimi ? h.kentat.nimi : m.nimi);
    const t = Model.tila(h.sijainti.tilaId), p = Model.kohta(h.suunnitelmaId), emo = h.emo && Model.havainto(h.emo);
    const pohjaa = k.kerrokset.some((e) => e.planId);
    const kentat = () => M.kentat(h).filter((f) => !f.okv);
    const kenttaKortti = () => '<h2>' + esc(m.nimi) + "</h2>" + kentat().map((f) => kenttaHtml(h, f)).join("") + (M.vihje(h) ? '<p class="kl-muista"><b>Muista:</b> ' + esc(M.vihje(h)) + "</p>" : "");
    const sij = h.sijainti;
    app().innerHTML = App.topbar({ title: otsikko(), back: "#/k/" + k.id }) +
      '<main class="kl kl-sivu kl-lomake">' +
      '<div class="card kl-sijainti"><h2>Sijainti</h2>' +
        (pohjaa ? '<button type="button" class="kl-tilanappi' + (t || sij.piste ? "" : " kl-puuttuu") + '" data-a="pohja"><span class="i">📍</span><span class="grow"><small>Valitse sijainti pohjakuvasta</small>' +
          esc(t ? Model.tilaNimi(t) + (sij.piste ? " · kohta merkitty" : "") : sij.piste ? "Kohta merkitty" : "Ei valittu") + "</span><span class=\"kl-nuoli\">›</span></button>" : "") +
        '<label for="fld_tila">Tilatunnus' + (pohjaa ? "" : ' <span class="req">*</span>') + (h.auto && h.auto.tila === "sanelu" ? ' <span class="kl-tag">sanelusta</span>' : "") + "</label>" +
        '<input type="text" id="fld_tila" data-tila list="dl_tilat" value="' + esc(t ? Model.tilaNimi(t) : "") + '" placeholder="esim. 104 tai 104 Makuuhuone" autocomplete="off"' + (t || sij.piste ? "" : ' class="kl-tyhja"') + ">" +
        '<datalist id="dl_tilat">' + k.tilat.slice(0, 400).map((x) => '<option value="' + esc(Model.tilaNimi(x)) + '">').join("") + "</datalist>" +
        (h.menetelma === "avaus" ? '<label>Tutkittu rakenne</label><div class="chip-group">' + M.RAKENNEOSAT.map((r) => '<button type="button" class="chip" data-rak="' + esc(r) + '" aria-checked="' + (r === sij.rakenneosa) + '">' + esc(r) + "</button>").join("") + "</div>"
          : sij.rakenneosa ? '<div class="hint">Rakenne: ' + esc(sij.rakenneosa) + "</div>" : "") +
        (p ? '<div class="kl-kohtatieto">📋 ' + esc(Model.kohtaNimi(p)) + "</div>" : "") +
        (emo ? '<div class="kl-kohtatieto">↳ Osa kirjausta ' + esc(UI.nro(emo) + " " + KL.otsikko(emo)) + "</div>" : "") + "</div>" +
      (kentat().length ? '<div class="card" data-kentat>' + kenttaKortti() + "</div>" : "") +
      '<div class="card"><h2>Lisähuomiot</h2><div class="kl-sanelukentta"><textarea id="fld_sanelu" data-sanelu rows="3" placeholder="' + (h.menetelma === "aisti" ? "Mitä havaitsit: missä, millainen, laajuus" : "Havainnot ja vapaa huomio (valinnainen)") + '">' + esc(h.sanelu || "") + "</textarea>" +
        '<button type="button" class="kl-mic" data-mic aria-label="Sanele">🎤</button></div>' +
        '<p class="hint">Kirjoitettu tai saneltu teksti tulkitaan: tunnistetut tiedot täyttyvät kenttiin keltaisella.</p>' +
        (h.tulkinta || h.klTulkintaAuki ? '<label for="fld_tulkinta">Alustava tulkinta</label><textarea id="fld_tulkinta" data-tulkinta rows="2" placeholder="Tutkijan alustava tulkinta (valinnainen)">' + esc(h.tulkinta || "") + "</textarea>"
          : '<button type="button" class="btn btn-ghost btn-sm" data-a="tulkinta">＋ Alustava tulkinta</button>') + "</div>" +
      '<div class="card"><h2>Valokuvat <span class="badge">' + h.kuvat.length + "</span></h2>" +
        (h.kuvat.length ? '<div class="kl-kuvat">' + h.kuvat.map((x, i) => '<button type="button" class="kl-kuva" data-kuva="' + i + '"><img src="' + Model.url(x) + '" alt="Kuva ' + (i + 1) + '"><span class="kl-kuva-n">' + (i + 1) + "</span>" + ((h.piirrokset || {})[x] ? '<span class="kl-kuva-m">✎</span>' : "") + "</button>").join("") + "</div>"
          : '<p class="hint" style="margin:0">Ei kuvia. Kuvia voi lisätä alapalkin kamerasta.</p>') + "</div>" +
      (!uusi ? '<button type="button" class="btn btn-ghost btn-block kl-poista" data-a="poista">Poista kirjaus</button>' : "") +
      '<div class="footerbar kl-footer"><div class="footer-row"><button type="button" class="btn btn-outline kl-cambtn" data-f="kamera" aria-label="Lisää kuvia kameralla">📷</button>' +
        '<button type="button" class="btn btn-primary" data-f="tallenna">Tallenna</button><button type="button" class="btn btn-outline" data-f="seuraava">Tallenna + uusi</button></div></div>' +
      "</main>";
    const r = app();
    const onSisaltoa = () => h.kuvat.length || String(h.sanelu || "").trim() || (h.tulkinta || "").trim() || h.sijainti.piste ||
      Object.keys(h.kentat).some((x) => !["tunnus", "tyyppi", "avaus"].includes(x) && !tyhja(Array.isArray(h.kentat[x]) ? (h.kentat[x].length ? "x" : "") : h.kentat[x]));
    const talleta = async () => {
      if (!h.nro && !onSisaltoa()) return;
      const oliUusi = !h.nro;
      await Model.saveHavainto(h);
      if (S.klLuonnos === h) S.klLuonnos = null;
      if (oliUusi && /\/h\/uusi$/.test(location.hash)) { history.replaceState(null, "", "#/k/" + k.id + "/h/" + h.id); const h1 = document.querySelector(".topbar h1"); if (h1) h1.textContent = otsikko(); }
    };
    const talletaPian = UI.debounce(talleta, 500);
    const paivitaKentat = () => { const c = r.querySelector("[data-kentat]"); if (c) c.innerHTML = kenttaKortti(); else uudelleen(); };
    const uudelleen = async () => { const y = window.scrollY; talletaPian.flush(); await view(h.nro ? h.id : "uusi"); window.scrollTo(0, y); };
    const aseta = (key, v, kaikki) => {
      h.kentat[key] = v; Auto.manual(h, "k:" + key);
      const f = M.kentta(h, key);
      if (f && f.muista && !tyhja(v)) Model.muistiSet(M.muistiAvain(h, f), v);
      if (key === "tyyppi" && h.menetelma === "nayte") { k.viimeisinNayte = v; Auto.autoTunnus(h); M.taytaMuisti(h, Model); kaikki = true; }
      const mu = M.laske(h) || [];
      const w = r.querySelector('[data-kw="' + key + '"]');
      if (w) w.classList.remove("has-error", "kl-saneltu");
      mu.forEach((x) => { const i = r.querySelector("#fld_" + x); if (i) i.value = h.kentat[x] == null ? "" : h.kentat[x]; });
      if (kaikki || (f && M.kentat(h).some((g) => g.kun && g.kun.k === key))) paivitaKentat();
      talletaPian();
    };
    /* Tilatunnus: olemassa oleva tila tunnuksella tai nimellä; muuten uusi tila */
    const asetaTila = async (txt) => {
      txt = String(txt || "").trim();
      if (!txt) { h.sijainti.tilaId = null; Auto.manual(h, "tila"); await talleta(); return uudelleen(); }
      const n = txt.toLowerCase().replace(/\s+/g, " ");
      let tt = k.tilat.find((x) => Model.tilaNimi(x).toLowerCase() === n) || k.tilat.find((x) => x.tunnus && String(x.tunnus).toLowerCase() === n.split(" ")[0]) ||
        k.tilat.find((x) => !x.tunnus && String(x.nimi || "").toLowerCase() === n);
      if (!tt) {
        if (!k.kerrokset.length) k.kerrokset.push({ id: DB.uid("e_"), nimi: "Kerros 1", planId: null });
        const kid = h.sijainti.kerrosId || k.kerrokset[0].id;
        const mm = txt.match(/^([A-ZÅÄÖa-zåäö]{0,4}\s?\d{1,4}[a-zA-Z]?)(?:\s+(.+))?$/);
        if (mm) {
          // Tunnus numerona (104) tai kirjaimin (A12), nimi perään: "104 Makuuhuone"
          tt = { id: DB.uid("t_"), tunnus: mm[1].toUpperCase().replace(/\s+/g, ""), nimi: mm[2] ? mm[2].charAt(0).toUpperCase() + mm[2].slice(1) : "", kerrosId: kid, pos: null, merkinta: null,
            tunnistus: { lahde: "kasin", raaka: txt, vahvistettu: true, vahvistus: "lisatty", aika: Date.now() } };
          k.tilat.push(tt); await Model.saveKohde();
        } else tt = await Plan.luoTila(txt, kid, null);
        if (tt) toast("Uusi tila: " + Model.tilaNimi(tt), 2000);
      }
      if (tt) { h.sijainti.tilaId = tt.id; h.sijainti.kerrosId = tt.kerrosId; Auto.manual(h, "tila"); Auto.autoKohta(h); }
      await talleta(); uudelleen();
    };
    const sanele = async (teksti) => {
      h.sanelu = h.sanelu ? h.sanelu.replace(/\s+$/, "") + (/[.!?]$/.test(h.sanelu.trim()) ? " " : ". ") + teksti : teksti;
      const c = await KL.tulkitse(h);
      await talleta();
      const l = KL.muutosLista(c);
      if (l.length) toast("Täytettiin: " + l.slice(0, 4).join(", "), 3500);
      uudelleen();
    };
    let dict = null;
    const mic = r.querySelector("[data-mic]");
    if (window.Dictation && Dictation.supported && (Dictation.supported() || (Dictation.tila && Dictation.tila().MODE === "laite"))) {
      const ta = r.querySelector("[data-sanelu]"); let pohja = null;
      dict = new Dictation({
        onPreview: (tx) => { if (pohja === null) pohja = ta.value; ta.value = (pohja ? pohja + " " : "") + (tx || ""); },
        onCommit: (tx) => { if (pohja !== null) ta.value = pohja; pohja = null; if (tx) sanele(tx); },
        onState: (s, msg) => { if (s === "error" && msg) toast(msg, 3500); },
        onAudio: async (b) => { const id = await DB.putFile(k.id, b, { kind: "aani", havaintoId: h.id }); h.aanitteet = (h.aanitteet || []).concat(id); await talleta(); toast("Sanelu tallennettiin äänitteenä"); }
      });
      if (window.DictButton) DictButton.bind(mic, dict, { idle: "🎤", holding: "●", locked: "■" });
    } else mic.addEventListener("click", () => { r.querySelector("[data-sanelu]").focus(); toast("Kirjoita tai käytä näppäimistön mikrofonia", 2500); });
    const ocr = async (e) => { if (e.detail && e.detail.havaintoId === h.id) { if (KL.syvyysRiveille(h)) await talleta(); paivitaKentat(); } };
    if (KL.syvyysRiveille(h)) talleta();
    window.addEventListener("ks-ocr", ocr);
    S.cleanup = () => { if (dict && dict.active) dict.stop(); talletaPian.flush(); window.removeEventListener("ks-ocr", ocr); };

    r.oninput = (e) => {
      const el = e.target;
      if (el.matches("[data-sanelu]")) { h.sanelu = el.value; talletaPian(); return; }
      if (el.matches("[data-tulkinta]")) { h.tulkinta = el.value; talletaPian(); return; }
      if (el.matches("input[data-f]:not([type=time]):not([type=date]):not([list]), textarea[data-f]")) { aseta(el.dataset.f, el.value); return; }
      if (el.matches("[data-r]")) {
        const [fk, i, ck] = el.dataset.r.split(":"); const f = M.kentta(h, fk), rows = M.rivit(h, f);
        if (!rows[+i]) return;
        rows[+i][ck] = el.value; delete rows[+i]._sanelu;
        if (rows[+i]._ocr) { rows[+i]._ocr.edited = Object.assign({}, rows[+i]._ocr.edited, { [ck]: true }); rows[+i]._ocr.reviewed = true; }
        h.kentat[fk] = rows; Auto.manual(h, "t:" + fk); M.laske(h); talletaPian();
      }
    };
    r.onchange = async (e) => {
      const el = e.target;
      if (el.matches("[data-sanelu]")) {
        h.sanelu = el.value;
        const c = await KL.tulkitse(h); await talleta();
        const l = KL.muutosLista(c);
        if (l.length) { toast("Täytettiin: " + l.slice(0, 4).join(", "), 3500); uudelleen(); }
        return;
      }
      if (el.matches("[data-tila]")) { asetaTila(el.value); return; }
      if (el.matches("select[data-f], input[type=time][data-f], input[type=date][data-f]")) aseta(el.dataset.f, el.value);
      else if (el.matches("input[list][data-f]")) aseta(el.dataset.f, el.value, true);
    };
    r.onclick = async (e) => {
      const ch = e.target.closest("[data-chip]");
      if (ch) { const v = ch.getAttribute("aria-checked") === "true" ? "" : ch.dataset.v; ch.parentElement.querySelectorAll(".chip").forEach((x) => x.setAttribute("aria-checked", String(x === ch && !!v))); aseta(ch.dataset.chip, v); return; }
      const rk = e.target.closest("[data-rak]");
      if (rk) { const v = h.sijainti.rakenneosa === rk.dataset.rak ? null : rk.dataset.rak; h.sijainti.rakenneosa = v; Auto.manual(h, "rakenneosa"); rk.parentElement.querySelectorAll(".chip").forEach((x) => x.setAttribute("aria-checked", String(x === rk && !!v))); talletaPian(); return; }
      const mu = e.target.closest("[data-multi]");
      if (mu) { const key = mu.dataset.multi, sel = String(h.kentat[key] || "").split(/\s*;\s*/).filter(Boolean), i = sel.indexOf(mu.dataset.v); if (i >= 0) sel.splice(i, 1); else sel.push(mu.dataset.v); mu.setAttribute("aria-checked", String(i < 0)); aseta(key, sel.join("; ")); return; }
      const ny = e.target.closest("[data-nyt]");
      if (ny) { const d = new Date(), v = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); r.querySelector("#fld_" + ny.dataset.nyt).value = v; aseta(ny.dataset.nyt, v); return; }
      const rl = e.target.closest("[data-rlisaa]");
      if (rl) {
        const f = M.kentta(h, rl.dataset.rlisaa), rows = M.rivit(h, f).slice(), ed = rows[rows.length - 1] || {}, uusiR = { id: DB.uid("r_") };
        (f.sarakkeet || []).forEach((c) => { if (c.ryhma && ed[c.k]) uusiR[c.k] = ed[c.k]; if (c.t === "date") uusiR[c.k] = new Date().toISOString().slice(0, 10); });
        rows.push(uusiR); h.kentat[f.k] = rows; await talleta(); paivitaKentat(); return;
      }
      const rp = e.target.closest("[data-rpois]");
      if (rp) { const [fk, i] = rp.dataset.rpois.split(":"); const f = M.kentta(h, fk), row = M.rivit(h, f)[+i]; if (row && window.Meter) await Meter.removeRow(h, f, row); else { const rows = M.rivit(h, f).slice(); rows.splice(+i, 1); h.kentat[fk] = rows; await talleta(); } paivitaKentat(); return; }
      const rt = e.target.closest("[data-rtark]");
      if (rt) { const [fk, i] = rt.dataset.rtark.split(":"); const f = M.kentta(h, fk), row = M.rivit(h, f)[+i]; if (row) Meter.review(h, f, row, async () => { await talleta(); paivitaKentat(); }); return; }
      const ro = e.target.closest("[data-rocr]");
      if (ro) {
        await talleta();
        if (!h.nro) { toast("Kirjaa ensin jotain, esim. tila"); return; }
        const f = M.kentta(h, ro.dataset.rocr);
        Meter.open({ h, f, ryhma: "", ryhmat: [], onRow: () => paivitaKentat(), onRyhma: () => {}, onClose: () => paivitaKentat() });
        return;
      }
      const kv = e.target.closest("[data-kuva]");
      if (kv) { kuvaIkkuna(h, +kv.dataset.kuva, talleta, uudelleen); return; }
      const a = e.target.closest("[data-a]");
      if (!a) return;
      const act = a.dataset.a;
      if (act === "pohja") {
        Plan.locationSheet(Object.assign({}, h.sijainti), async (s2) => { h.sijainti = Object.assign({}, h.sijainti, s2); Auto.manual(h, "tila"); Auto.autoKohta(h); await talleta(); uudelleen(); },
          { title: "Sijainti pohjakuvassa", hint: "Napauta kohtaa, jossa kirjaus tehtiin", noPart: false, paikannus: false });
      }
      else if (act === "tulkinta") { h.klTulkintaAuki = true; uudelleen(); }
      else if (act === "poista") {
        if (!(await confirmSheet({ title: "Poistetaanko " + UI.nro(h) + "?", text: "Kirjaus ja sen kuvat poistetaan.", ok: "Poista", danger: true }))) return;
        await Model.deleteHavainto(h); location.hash = "#/k/" + k.id;
      }
    };
    r.querySelector(".kl-footer").onclick = async (e) => {
      const f = e.target.closest("[data-f]");
      if (!f) return;
      if (f.dataset.f === "kamera") {
        await talleta();
        if (h.nro) location.hash = "#/k/" + k.id + "/kuvaus/" + h.id;
        else { S.klLuonnos = null; location.hash = "#/k/" + k.id + "/kuvaus?" + KL.kysely({ m: h.menetelma }) + "&" + KL.presetKyselyksi({ tilaId: h.sijainti.tilaId, kerrosId: h.sijainti.kerrosId, piste: h.sijainti.piste, suunnitelmaId: h.suunnitelmaId, emo: h.emo }); }
        return;
      }
      talletaPian.flush();
      const puute = KL.puuttuvat(h);
      if (puute.length) {
        const ok = await confirmSheet({ title: "Puuttuu: " + puute.join(", "), text: "Puuttuvat tiedot näkyvät punaisina. Voit täydentää ne myöhemmin Purku ja raportti -kohdassa.", ok: "Tallenna silti", cancel: "Täydennä nyt" });
        if (!ok) { const ens = r.querySelector(".has-error, .kl-puuttuu, .kl-tyhja"); if (ens) ens.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
      }
      if (!h.nro && !onSisaltoa()) { toast("Kirjauksessa ei ole vielä mitään tallennettavaa"); return; }
      await Model.saveHavainto(h); S.klLuonnos = null;
      k.viimeisin = { kerrosId: h.sijainti.kerrosId, tilaId: h.sijainti.tilaId, menetelma: h.menetelma };
      await Model.saveKohde();
      if (f.dataset.f === "seuraava") {
        toast(UI.nro(h) + " tallennettu", 1800);
        location.hash = "#/k/" + k.id + "/uusi?" + KL.presetKyselyksi({ tilaId: h.sijainti.tilaId, kerrosId: h.sijainti.kerrosId });
      } else { S.jalkiToast = { msg: UI.nro(h) + " tallennettu" }; location.hash = "#/k/" + k.id; }
    };
  }

  /* Kuva suurena: piirrä merkintöjä tai poista */
  function kuvaIkkuna(h, i, talleta, valmis) {
    const fid = h.kuvat[i];
    sheet('<img class="kl-isokuva" src="' + Model.url(fid) + '" alt="Kuva ' + (i + 1) + '">' +
      '<div class="kl-valikko"><button class="btn btn-block" data-k="piirra">✎ Piirrä merkintöjä</button>' +
      '<button class="btn btn-danger btn-block" data-k="poista">Poista kuva</button><button class="btn btn-block" data-close>Sulje</button></div>', (el, close) => {
      el.addEventListener("click", async (e) => {
        const b = e.target.closest("[data-k]");
        if (!b) return;
        close();
        if (b.dataset.k === "poista") {
          if (!(await confirmSheet({ title: "Poistetaanko kuva " + (i + 1) + "?", text: "Kuva poistetaan kirjauksesta.", ok: "Poista", danger: true }))) return;
          const orig = (h.piirrokset || {})[fid];
          h.kuvat.splice(i, 1);
          if (orig) { await DB.del("tiedostot", orig.orig); delete h.piirrokset[fid]; }
          await DB.del("tiedostot", fid);
          await talleta(); valmis();
        } else await piirra(h, i, talleta, valmis);
      });
    });
  }
  async function piirra(h, i, talleta, valmis) {
    const fid = h.kuvat[i], vanha = (h.piirrokset || {})[fid];
    const origId = vanha ? vanha.orig : fid;
    const f = await DB.get("tiedostot", origId);
    if (!f || !f.blob) { toast("Kuvaa ei löytynyt laitteelta"); return; }
    const r = await Piirto.avaa({ blob: f.blob, muodot: vanha ? vanha.muodot : [], otsikko: (h.nro ? UI.nro(h) + " · " : "") + "kuva " + (i + 1) });
    if (!r) return;
    h.piirrokset = h.piirrokset || {};
    if (!r.muodot.length) {
      if (vanha) { h.kuvat[i] = origId; delete h.piirrokset[fid]; await DB.del("tiedostot", fid); }
    } else {
      const uusi = await DB.putFile(S.kohde.id, r.blob, { kind: "kuva", havaintoId: h.id });
      h.kuvat[i] = uusi;
      h.piirrokset[uusi] = { orig: origId, muodot: r.muodot };
      if (vanha) { delete h.piirrokset[fid]; await DB.del("tiedostot", fid); }
      await Model.ensureUrls([uusi]);
    }
    await talleta();
    toast(r.muodot.length ? "Merkinnät tallennettu kuvaan" : "Merkinnät poistettu", 2000);
    valmis();
  }

  window.KL = Object.assign(window.KL || {}, { lomake: view });
})();
