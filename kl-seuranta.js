/* =========================================================================
   kl-seuranta.js – olosuhdeseuranta (Kenttälomake 2.8, Kirjurin seuranta.js:n mukaan)

   Mittalaitteet jätetään tiloihin noin kahdeksi viikoksi. Jokaisesta laitteesta
   kirjataan vain tunnus (MIR1–MIR99), tila ja kohta pohjakuvassa, mitä laite mittaa
   (olosuhteet tai paine-ero ja mihin verrataan) sekä kuva sijoittelusta poishakua varten.
   Mittausdata tulee raportille mittalaitteiden pilvipalvelusta.

   Tallennus: project.kl.seuranta = [{ id, nro, suure: "olosuhteet"|"paine",
     verrattuna: "ulko"|tilaId|null, sivu, x, y, tilaId, kuvat: [{id, blob}],
     huomio, alku, loppu, created, updated }]
   Näkymät: view = "seuranta" (lista ja pohjakuva), "seurantaLaite" (yksi laite).
   ========================================================================= */
(function () {
  "use strict";
  const T = () => window.KLT;
  const esc = (s) => escapeHtml(s == null ? "" : String(s));
  const PF = "MIR", MAXNRO = 99, AVAIN = "kl2.seuranta.laite";
  let nykyinen = null;   // auki olevan laitteen id
  let sivu = 1;
  try { nykyinen = sessionStorage.getItem(AVAIN) || null; } catch (e) { /* ohita */ }

  const lista = () => T().d().seuranta;
  const laite = (id) => lista().find((x) => x.id === id) || null;
  const tunnus = (x) => (x && x.nro ? PF + x.nro : "");
  const jarj = () => lista().slice().sort((a, b) => (a.nro || 999) - (b.nro || 999) || a.created - b.created);
  const tyhja = (x) => !x.nro && !x.kuvat.length && !x.tilaId && x.x == null;
  const onPaine = (x) => x && x.suure === "paine";
  const tilaNimi = (id) => { const t = T().tila(id); return t ? T().tilaNimi(t) : ""; };
  const verrNimi = (x) => !x || !x.verrattuna ? "" : x.verrattuna === "ulko" ? "ulkoilma" : tilaNimi(x.verrattuna);
  const pvm = (ms) => ms ? new Date(ms).toLocaleDateString("fi-FI") : "";
  function asetaNykyinen(id) { nykyinen = id; try { if (id) sessionStorage.setItem(AVAIN, id); else sessionStorage.removeItem(AVAIN); } catch (e) { /* ohita */ } }

  /* Paine-eron suunta selkokielisenä (Kirjurin K3.4) */
  function suuntaLause(x) {
    if (!onPaine(x)) return "";
    const a = tilaNimi(x.tilaId) || "mittarin tila";
    if (!x.verrattuna) return "Valitse, mihin mittarin tilan painetta verrataan.";
    const b = x.verrattuna === "ulko" ? "ulkoilmaan" : "tilaan " + verrNimi(x);
    return "Mittari kertoo, onko tila " + a + " yli- vai alipaineinen verrattuna " + b + ". Miinusmerkkinen lukema = tila " + a + " on alipaineinen.";
  }
  function suuntaRivi(x) {
    if (!onPaine(x)) return "";
    return (tunnus(x) || "Mittari") + ": paine-ero, tila " + (tilaNimi(x.tilaId) || "–") + " verrattuna " + (x.verrattuna === "ulko" ? "ulkoilmaan" : x.verrattuna ? "tilaan " + verrNimi(x) : "– (puuttuu)");
  }
  function puutteet(x) {
    const out = [];
    if (onPaine(x) && !x.verrattuna) out.push("mihin painetta verrataan");
    if (!x.nro) out.push("tunnus");
    if (!x.tilaId) out.push("tila");
    if (floorPlanBlob && x.x == null) out.push("kohta pohjakuvassa");
    if (!x.kuvat.length) out.push("kuva");
    return out;
  }
  /* Merkin teksti pohjakuvassa: MIR10, paine-erossa myös suunta (MIR10 → 9 / MIR30 → ulko) */
  function merkki(x) {
    if (!onPaine(x) || !x.verrattuna) return tunnus(x);
    const t = x.verrattuna === "ulko" ? null : T().tila(x.verrattuna);
    return tunnus(x) + " → " + (x.verrattuna === "ulko" ? "ulko" : (t && (t.tunnus || t.nimi)) || "");
  }

  /* Kuva pienennetään ennen tallennusta (pidempi sivu 1600 px) */
  async function pienenna(file) {
    try {
      const bmp = await createImageBitmap(file);
      const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas"); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      return await new Promise((res) => c.toBlob((b) => res(b || file), "image/jpeg", 0.85));
    } catch (e) { return file; }
  }
  function valitseKuva(kamera) {
    return new Promise((res) => {
      const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; if (kamera) i.capture = "environment"; else i.multiple = true;
      i.onchange = () => res(Array.from(i.files || [])); i.click();
    });
  }
  const urlit = new Map();
  const url = (k) => { if (!(k.blob instanceof Blob)) return ""; if (!urlit.has(k.id)) urlit.set(k.id, URL.createObjectURL(k.blob)); return urlit.get(k.id); };

  /* Pohjakuvan MIR-merkit (piirraPohja → lisa) */
  function merkitHtml(s, valittu) {
    return lista().filter((x) => x.x != null && (x.sivu || 1) === s && x.nro).map((x) =>
      '<button type="button" class="kl-mir' + (x.id === valittu ? " sel" : "") + (x.loppu ? " noudettu" : "") + '" data-mir="' + esc(x.id) + '" style="left:' + (x.x * 100) + "%;top:" + (x.y * 100) + '%">' + esc(merkki(x)) + "</button>").join("");
  }

  function uusi(esi) {
    const ed = jarj().filter((y) => y.sivu).sort((a, b) => b.updated - a.updated)[0];
    const x = { id: T().uid("mir"), nro: null, suure: "olosuhteet", verrattuna: null, sivu: esi && esi.sivu || (ed ? ed.sivu : 1), x: esi ? esi.x : null, y: esi ? esi.y : null,
      tilaId: esi && esi.tilaId || null, kuvat: [], huomio: "", alku: Date.now(), loppu: null, created: Date.now(), updated: Date.now() };
    lista().push(x);
    return x;
  }
  /* Uusi kirjaus → Olosuhdeseuranta: aukeaa uusi laite (esivalittu kohta mukaan) */
  function aloita(esi) {
    const x = uusi(esi);
    asetaNykyinen(x.id); scheduleAutosave();
    view = "seurantaLaite"; render();
  }
  function avaa(id) { asetaNykyinen(id); view = "seurantaLaite"; render(); }
  function siivoa() { const k = T().d(); k.seuranta = lista().filter((x) => !tyhja(x)); }

  /* ---------- Näkymä: laitteet ja pohjakuva ---------- */
  function listaNakyma(app, footer, title) {
    siivoa(); asetaNykyinen(null);
    const all = jarj();
    title.textContent = "Olosuhdeseuranta";
    topBack = { fn: () => { view = "project"; render(); }, label: "Takaisin kohteeseen" };
    if (floorPlanBlob) {
      const c = el('<div class="card"><h2>Mittalaitteet pohjakuvassa</h2><div class="kl-sivut"></div><div class="kl-pk-host"></div><div class="hint" style="margin-top:6px">Napauta laitetta avataksesi sen. Napauta muuta kohtaa lisätäksesi laitteen siihen.</div></div>');
      app.appendChild(c);
      const host = c.querySelector(".kl-pk-host");
      KLNakymat.piirraPohja(host, { sivu, pinnit: false, zoom: "seuranta", lisa: (s) => merkitHtml(s), mir: (id) => avaa(id),
        klik: (p) => aloita({ sivu: p.sivu, x: p.x, y: p.y, tilaId: p.tila ? p.tila.id : null }) }).then((res) => {
        if (res && res.numPages > 1) {
          const sv = c.querySelector(".kl-sivut");
          sv.innerHTML = Array.from({ length: res.numPages }, (_, i) => '<button type="button" class="kl-sivu" aria-pressed="' + (i + 1 === res.pageNum) + '" data-s="' + (i + 1) + '">' + esc(KLNakymat.sivunNimi(i + 1)) + "</button>").join("");
          sv.querySelectorAll("[data-s]").forEach((b) => b.onclick = () => { sivu = +b.dataset.s; render(); });
        }
      });
    }
    const l = el(`<div class="card"><h2>Mittalaitteet <span class="badge">${all.length}</span></h2></div>`);
    if (!all.length) l.appendChild(el('<div class="empty">Ei vielä mittalaitteita.<br>Lisää laite: tunnus, sijainti ja kuva sijoittelusta.</div>'));
    all.forEach((x) => {
      const miss = puutteet(x), k0 = x.kuvat[0];
      const r = el(`<button type="button" class="kl-mir-rivi"><span class="kl-mir-kuva">${k0 ? '<img src="' + url(k0) + '" alt="">' : "📟"}</span>
        <span class="grow"><b>${esc(tunnus(x) || "Tunnus puuttuu")}</b>${x.loppu ? ' <span class="kl-mir-tag">noudettu</span>' : ""}
        <small>${esc([tilaNimi(x.tilaId) || "tila puuttuu", onPaine(x) ? "paine-ero" + (x.verrattuna ? " verrattuna: " + verrNimi(x) : "") : "olosuhteet"].join(" · "))}</small>
        ${miss.length ? '<small class="kl-mir-puute">Puuttuu: ' + esc(miss.join(", ")) + "</small>" : ""}</span><span class="kl-nuoli">›</span></button>`);
      r.onclick = () => avaa(x.id);
      l.appendChild(r);
    });
    app.appendChild(l);
    const kaynnissa = all.filter((x) => !x.loppu);
    if (kaynnissa.length > 1) {
      const b = el('<button type="button" class="btn btn-outline btn-block">✓ Kaikki laitteet noudettu (' + kaynnissa.length + ")</button>");
      b.onclick = async () => {
        if (!(await AppUI.confirm({ title: "Merkitäänkö kaikki laitteet noudetuiksi?", text: kaynnissa.length + " laitteen seuranta päättyy tänään.", ok: "Merkitse noudetuiksi", cancel: "Peruuta" }))) return;
        const nyt = Date.now(); kaynnissa.forEach((x) => { x.loppu = nyt; x.updated = nyt; }); scheduleAutosave(); render();
      };
      app.appendChild(b);
    }
    app.appendChild(el('<div class="hint" style="margin:10px 2px 0">Kuvat sijoittelusta ovat poishakua varten, eivätkä ne mene raportille. Mittausdata saadaan mittalaitteiden pilvipalvelusta.</div>'));
    footer.innerHTML = '<div class="footer-row"><button type="button" class="btn btn-primary" data-uusi>＋ Lisää mittalaite</button></div>';
    footer.querySelector("[data-uusi]").onclick = () => aloita(null);
  }

  /* ---------- Näkymä: yksi mittalaite (tallentuu heti) ---------- */
  function laiteNakyma(app, footer, title) {
    const x = laite(nykyinen);
    if (!x) { view = "seuranta"; render(); return; }
    const tall = () => { x.updated = Date.now(); scheduleAutosave(); };
    title.textContent = tunnus(x) || "Uusi mittalaite";
    topBack = { fn: () => { view = "seuranta"; render(); }, label: "Olosuhdeseuranta" };

    // Tunnus
    const tc = el(`<div class="card"><h2>Mittalaitteen tunnus</h2><div class="kl-mir-in"><b>${PF}</b><input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" value="${x.nro || ""}" placeholder="1–${MAXNRO}" aria-label="Tunnuksen numero" autocomplete="off"></div><div class="hint" data-msg style="margin:6px 0 0"></div></div>`);
    const ni = tc.querySelector("input"), msg = tc.querySelector("[data-msg]");
    const tarkista = (v) => {
      const n = parseInt(v, 10);
      msg.style.color = "";
      if (!v) { msg.textContent = "Laitteen oma numero, esim. 12 → " + PF + "12."; return null; }
      if (!/^\d{1,2}$/.test(v) || n < 1 || n > MAXNRO) { msg.textContent = "Numero väliltä 1–" + MAXNRO + "."; msg.style.color = "var(--danger, #b91c1c)"; return false; }
      const dup = lista().find((y) => y.nro === n && y.id !== x.id);
      if (dup) { msg.textContent = PF + n + " on jo kirjattu" + (dup.tilaId ? " (" + tilaNimi(dup.tilaId) + ")" : "") + ". Tarkista numero."; msg.style.color = "var(--danger, #b91c1c)"; return false; }
      msg.textContent = ""; return n;
    };
    tarkista(ni.value);
    ni.oninput = () => { ni.value = ni.value.replace(/\D/g, "").slice(0, 2); const n = tarkista(ni.value); x.nro = n || null; title.textContent = tunnus(x) || "Uusi mittalaite"; tall(); };
    app.appendChild(tc);
    if (!x.nro) setTimeout(() => ni.focus(), 60);

    // Sijainti
    const sc = el(`<div class="card"><h2>Sijainti</h2><button type="button" class="kl-mir-sij${x.tilaId ? "" : " puuttuu"}" data-sij>📍 <span class="grow"><b>${esc(tilaNimi(x.tilaId) || "Valitse tila" + (floorPlanBlob ? " ja kohta" : ""))}</b>
      <small>${esc(floorPlanBlob ? (x.x != null ? KLNakymat.sivunNimi(x.sivu || 1) + " · merkitty pohjakuvaan" : "Kohta merkitsemättä") : "")}</small></span></button>
      <label class="kl-mir-tila"><span>Tila tekstinä</span><input type="text" list="klMirTilat" value="${esc(tilaNimi(x.tilaId))}" autocomplete="off" placeholder="esim. 112 Luokka"></label>
      <datalist id="klMirTilat">${T().d().tilat.slice(0, 500).map((t) => '<option value="' + esc(T().tilaNimi(t)) + '">').join("")}</datalist></div>`);
    const sij = sc.querySelector("[data-sij]");
    if (floorPlanBlob) sij.onclick = () => KLNakymat.isoPohja({ sivu: x.sivu || 1, otsikko: "Napauta laitteen kohtaa pohjakuvassa", pinnit: false,
      lisa: (s) => merkitHtml(s, x.id), alkuZoom: x.x != null ? { x: x.x, y: x.y, z: 2.5 } : null,
      klik: (p) => { x.sivu = p.sivu; x.x = p.x; x.y = p.y; if (p.tila) x.tilaId = p.tila.id; tall(); render(); } });
    else sij.onclick = () => sc.querySelector(".kl-mir-tila input").focus();
    const ti = sc.querySelector(".kl-mir-tila input");
    ti.onchange = () => { const t = T().tilaTekstista(ti.value, true); x.tilaId = t ? t.id : null; tall(); render(); };
    app.appendChild(sc);

    // Mitä mittari mittaa
    const mc = el(`<div class="card"><h2>Mitä mittari mittaa?</h2><div class="kl-vaihe"><button type="button" class="chip" data-s="olosuhteet" aria-checked="${!onPaine(x)}">Olosuhteet (T, RH, CO₂)</button><button type="button" class="chip" data-s="paine" aria-checked="${onPaine(x)}">Paine-ero</button></div></div>`);
    if (onPaine(x)) {
      mc.appendChild(el(`<div style="margin-top:10px"><div class="hint" style="margin:0 0 4px">Verrattuna</div><div class="kl-vaihe"><button type="button" class="chip" data-v="ulko" aria-checked="${x.verrattuna === "ulko"}">Ulkoilma</button>
        ${x.verrattuna && x.verrattuna !== "ulko" ? '<button type="button" class="chip" aria-checked="true" data-vt>' + esc(verrNimi(x)) + "</button>" : ""}
        <button type="button" class="chip" data-vt>📍 ${x.verrattuna && x.verrattuna !== "ulko" ? "Vaihda tila" : "Viereinen tila"}</button></div>
        <p class="hint" style="margin:10px 0 0">${esc(suuntaLause(x))}</p></div>`));
    }
    mc.querySelectorAll("[data-s]").forEach((b) => b.onclick = () => { x.suure = b.dataset.s; if (x.suure !== "paine") x.verrattuna = null; tall(); render(); });
    const vu = mc.querySelector("[data-v]"); if (vu) vu.onclick = () => { x.verrattuna = "ulko"; tall(); render(); };
    mc.querySelectorAll("[data-vt]").forEach((b) => b.onclick = () => valitseVerrattava(x, tall));
    app.appendChild(mc);

    // Kuva sijoittelusta
    const kc = el(`<div class="card"><h2>Kuva sijoittelusta <span class="badge">${x.kuvat.length}</span></h2><div class="kl-mir-kuvat"></div>
      <div class="footer-row" style="margin-top:8px"><button type="button" class="btn ${x.kuvat.length ? "btn-outline" : "btn-primary"}" data-k>📷 ${x.kuvat.length ? "Lisää kuva" : "Ota kuva"}</button><button type="button" class="btn btn-outline" data-g>🖼 Galleriasta</button></div>
      <div class="hint" style="margin-top:8px">Kuva auttaa poishakijaa löytämään laitteen. Kuvat eivät mene raportille.</div></div>`);
    const kuvat = kc.querySelector(".kl-mir-kuvat");
    x.kuvat.forEach((k) => {
      const s = el('<span class="kl-mir-kuva iso"><img src="' + url(k) + '" alt=""><button type="button" aria-label="Poista kuva">✕</button></span>');
      s.querySelector("button").onclick = async () => { if (await AppUI.confirm({ title: "Poistetaanko kuva?", ok: "Poista", cancel: "Peruuta", danger: true })) { x.kuvat = x.kuvat.filter((y) => y !== k); tall(); render(); } };
      kuvat.appendChild(s);
    });
    const lisaa = async (kamera) => { const f = await valitseKuva(kamera); for (const file of f) x.kuvat.push({ id: T().uid("mk"), blob: await pienenna(file) }); if (f.length) { tall(); await autosave(true); render(); } };
    kc.querySelector("[data-k]").onclick = () => lisaa(true);
    kc.querySelector("[data-g]").onclick = () => lisaa(false);
    app.appendChild(kc);

    // Huomio ja seurantajakso
    const hc = el(`<div class="card"><h2>Seurantajakso</h2><p style="margin:0 0 10px">${esc(x.loppu ? pvm(x.alku || x.created) + "–" + pvm(x.loppu) + " · laite noudettu" : "Alkaen " + pvm(x.alku || x.created) + " · käynnissä")}</p>
      ${x.loppu ? '<button type="button" class="btn btn-outline btn-sm" data-j>Peru: seuranta jatkuu</button>' : '<button type="button" class="btn btn-outline btn-block" data-p>✓ Seuranta päättyi, laite noudettu</button>'}
      <label class="kl-mir-tila" style="margin-top:12px"><span>Huomio (esim. korkeus, kiinnitys)</span><input type="text" data-h value="${esc(x.huomio || "")}"></label></div>`);
    const p = hc.querySelector("[data-p]"); if (p) p.onclick = () => { x.loppu = Date.now(); tall(); toast((tunnus(x) || "Laite") + ": seuranta päättyi"); render(); };
    const j = hc.querySelector("[data-j]"); if (j) j.onclick = () => { x.loppu = null; tall(); render(); };
    hc.querySelector("[data-h]").oninput = (e) => { x.huomio = e.target.value; tall(); };
    app.appendChild(hc);

    const miss = puutteet(x);
    if (miss.length) app.appendChild(el('<div class="hint" style="margin:0 2px 10px">Puuttuu: ' + esc(miss.join(", ")) + ".</div>"));
    const pb = el('<button type="button" class="btn btn-danger btn-block" style="margin-top:6px">Poista mittalaite</button>');
    pb.onclick = async () => {
      if (!tyhja(x) && !(await AppUI.confirm({ title: "Poistetaanko " + (tunnus(x) || "mittalaite") + "?", text: "Laitteen kuvat ja sijainti poistetaan.", ok: "Poista", cancel: "Peruuta", danger: true }))) return;
      T().d().seuranta = lista().filter((y) => y.id !== x.id); scheduleAutosave(); view = "seuranta"; render();
    };
    app.appendChild(pb);
    footer.innerHTML = '<div class="footer-row"><button type="button" class="btn btn-outline" data-valmis>Valmis</button><button type="button" class="btn btn-primary" data-seur>＋ Seuraava laite</button></div>';
    footer.querySelector("[data-valmis]").onclick = () => { view = "seuranta"; render(); };
    footer.querySelector("[data-seur]").onclick = () => {
      if (x.nro == null && ni.value) { toast("Tarkista tunnus ennen seuraavaa laitetta."); return; }
      siivoa(); aloita(null);
    };
  }
  function valitseVerrattava(x, tall) {
    if (floorPlanBlob) {
      KLNakymat.isoPohja({ sivu: x.sivu || 1, otsikko: "Napauta viereistä tilaa, johon painetta verrataan", pinnit: false, lisa: (s) => merkitHtml(s, x.id),
        alkuZoom: x.x != null ? { x: x.x, y: x.y, z: 2 } : null,
        klik: (p) => {
          if (!p.tila) { toast("Kohdassa ei ole tilaa. Napauta tilan sisälle."); return; }
          if (p.tila.id === x.tilaId) { toast("Valitse viereinen tila, ei mittarin omaa tilaa."); return; }
          x.verrattuna = p.tila.id; tall(); render();
        } });
      return;
    }
    const v = prompt("Tila, johon painetta verrataan (tunnus tai nimi)");
    if (!v) return;
    const t = T().tilaTekstista(v, true);
    if (!t) { toast("Tilaa ei löytynyt"); return; }
    if (t.id === x.tilaId) { toast("Valitse viereinen tila, ei mittarin omaa tilaa."); return; }
    x.verrattuna = t.id; tall(); render();
  }

  /* Rivi kohdesivun Tehdyt kirjaukset -korttiin */
  function kohdeRivi() {
    const all = jarj().filter((x) => !tyhja(x));
    if (!all.length) return null;
    const kaynnissa = all.filter((x) => !x.loppu), vajaat = all.filter((x) => puutteet(x).length).length;
    const sub = (kaynnissa.length ? kaynnissa.length + (kaynnissa.length === 1 ? " laite käynnissä" : " laitetta käynnissä") : "Kaikki laitteet noudettu") +
      " · " + all.map(tunnus).filter(Boolean).slice(0, 5).join(", ") + (all.length > 5 ? " …" : "") + (vajaat ? " · tietoja puuttuu " + vajaat : "");
    const r = el(`<div class="entry-card kl-kirjaus kl-erikoisrivi"><div class="entry-main tappable" role="button" tabindex="0"><div class="entry-title">📟 Olosuhdeseuranta</div><div class="entry-sub">${esc(sub)}</div></div></div>`);
    r.querySelector(".entry-main").onclick = () => { view = "seuranta"; render(); };
    return r;
  }

  /* Raportointipaketin olosuhdeseuranta (Kirjurin muoto) */
  function json() {
    const all = jarj().filter((x) => x.nro || x.tilaId || x.kuvat.length);
    if (!all.length) return null;
    return {
      selite: "Olosuhdeseurannan mittalaitteiden sijainnit. Mittausdata saadaan mittalaitteiden pilvipalvelusta.",
      mittalaitteet: all.map((x) => ({
        tunnus: tunnus(x) || null, kerros: x.x != null && T().d().kerrokset.length > 1 ? KLNakymat.sivunNimi(x.sivu || 1) : null, tila: tilaNimi(x.tilaId) || null,
        suure: onPaine(x) ? "paine-ero" : "olosuhteet",
        paine_ero: onPaine(x) ? { mitattava_tila: tilaNimi(x.tilaId) || null, verrattuna: x.verrattuna ? verrNimi(x) : null, selite: suuntaLause(x), raporttiin: suuntaRivi(x) } : null,
        seurantajakso: { alku: x.alku ? new Date(x.alku).toISOString().slice(0, 10) : null, loppu: x.loppu ? new Date(x.loppu).toISOString().slice(0, 10) : null },
        huomio: x.huomio || "",
        pohjapiirros: x.x != null ? { sivu: x.sivu || 1, x_pros: Math.round(x.x * 1000) / 10, y_pros: Math.round(x.y * 1000) / 10 } : null
      }))
    };
  }
  /* Pohjapiirrokseen (PNG) laitteet sinisinä laatikkoina tunnuksineen */
  function piirra(g, c, s, r) {
    lista().filter((x) => x.nro && x.x != null && (x.sivu || 1) === s).forEach((x) => {
      const lbl = merkki(x);
      g.font = "bold " + Math.round(r * 0.9) + "px sans-serif";
      const w = g.measureText(lbl).width + r * 0.9, px = x.x * c.width, py = x.y * c.height;
      g.fillStyle = "#1f5f8b"; g.strokeStyle = "#fff"; g.lineWidth = Math.max(2, r / 5);
      g.beginPath(); g.rect(px - w / 2, py - r * 0.75, w, r * 1.5); g.fill(); g.stroke();
      g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(lbl, px, py + 1);
    });
  }
  /* Pohjakuva-PDF:n merkinnät (sivun pistekoordinaateissa) */
  function pdfMerkinnat(sivu, vp) {
    const R = Math.max(vp.width, vp.height) / 110;
    return lista().filter((x) => x.nro && x.x != null && (x.sivu || 1) === sivu).map((x) => ({ id: "mir-" + x.id, page: sivu, type: "stamp", kind: "#", num: merkki(x).replace("→", ">"), pts: [[x.x * vp.width, x.y * vp.height]], size: R * 0.85, stroke: "#1f5f8b", author: "Kenttälomake" }));
  }

  window.KLSeuranta = { lista: listaNakyma, laite: laiteNakyma, aloita, avaa, kohdeRivi, json, piirra, pdfMerkinnat, tunnus, onPaine, merkitHtml,
    maara: () => lista().filter((x) => !tyhja(x)).length };
})();
