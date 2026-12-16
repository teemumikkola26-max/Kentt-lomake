/* =========================================================================
   kl-kamera.js – Kenttälomakkeen kamera (K6, Teemu 15.12.2026)

   Avautuu, kun menetelmä on valittu (tai kirjauksen 📷-painikkeesta).
   - Kuvia peräkkäin ilman, että näkymä katoaa välissä. Ei Yritä uudelleen / OK.
   - Zoom (painikkeet ja nipistys), salama (kun selain sallii), jatkuva valo, napautus tarkentaa.
   - Kuvia galleriasta samaan kirjaukseen.
   - Kirjoita tai sanele: kentät, tila ja tutkittu rakenne tunnistetaan tekstistä (kl-tiedot.js).
   - Mittarin lukemat suoraan kuvasta (Kirjurin tunnistus): RH ja lämpötila tyhjiin kenttiin
     tai mittarin lukutaulukkoon.
   - Tärähdysten vähentäminen: laukaisu odottaa hetken, kunnes puhelin on paikallaan, ja
     painalluksen hetken kuvasta ja täyden tarkkuuden kuvasta tallennetaan terävämpi.
   Valmis avaa kirjauksen tiedot. Yleiskuvat tallentuvat kohteen yleiskuviin.
   ========================================================================= */
(function () {
  "use strict";
  const T = () => window.KLT;
  const esc = (s) => escapeHtml(s == null ? "" : String(s));
  const odota = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ---------- Liike ja terävyys ---------- */
  const liike = { rot: 0, t: 0, kuuntelee: false, lupa: null };
  function liikeKuuntelija(e) { const r = e.rotationRate || {}; liike.rot = Math.max(Math.abs(r.alpha || 0), Math.abs(r.beta || 0), Math.abs(r.gamma || 0)); liike.t = Date.now(); }
  async function liikeAlkuun() {
    if (liike.kuuntelee) return;
    try {
      if (window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === "function" && liike.lupa === null) {
        liike.lupa = await DeviceMotionEvent.requestPermission().catch(() => "denied");
        if (liike.lupa !== "granted") return;
      }
      window.addEventListener("devicemotion", liikeKuuntelija); liike.kuuntelee = true;
    } catch (e) { /* anturit eivät ole käytettävissä */ }
  }
  function liikeLoppuun() { window.removeEventListener("devicemotion", liikeKuuntelija); liike.kuuntelee = false; }
  async function vakaa() {
    if (!liike.kuuntelee || Date.now() - liike.t > 500 || liike.rot < 12) return false;
    const alku = Date.now();
    while (Date.now() - alku < 650) { await odota(40); if (liike.rot < 12) return true; }
    return true;
  }
  function teravyys(lahde, w, h) {
    const W = 360, H = Math.max(1, Math.round(W * h / w));
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(lahde, w * 0.15, h * 0.15, w * 0.7, h * 0.7, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data, gr = new Float32Array(W * H);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) gr[j] = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    let s = 0, s2 = 0, n = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, l = 4 * gr[i] - gr[i - 1] - gr[i + 1] - gr[i - W] - gr[i + W]; s += l; s2 += l * l; n++; }
    const ka = s / n; return s2 / n - ka * ka;
  }
  function kehys(video) {
    const w = video.videoWidth, h = video.videoHeight;
    if (!w || !h) return null;
    const z = Camera.digi > 1.001 ? Camera.digi : 1, sw = w / z, sh = h / z;
    const c = document.createElement("canvas"); c.width = Math.round(sw); c.height = Math.round(sh);
    c.getContext("2d").drawImage(video, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, c.width, c.height);
    return c;
  }
  const blobiksi = (c, q) => new Promise((r) => c.toBlob(r, "image/jpeg", q || 0.92));
  async function otaKuva(video, valo) {
    await vakaa();
    const kk = kehys(video);
    const track = Camera.stream && Camera.stream.getVideoTracks()[0];
    const z = Camera.digi > 1.001 ? Camera.digi : 1;
    let taysi = null;
    if (track && window.ImageCapture) {
      try {
        const ic = new ImageCapture(track);
        const asetus = valo === "salama" ? { fillLightMode: "flash" } : valo === "auto" ? { fillLightMode: "auto" } : {};
        taysi = await ic.takePhoto(asetus).catch(() => ic.takePhoto());
        if (Camera.valoPaalla) setTimeout(() => Camera.valo(true), 250);
      } catch (e) { taysi = null; }
    }
    if (taysi && kk) {
      try {
        const bmp = await createImageBitmap(taysi, { imageOrientation: "from-image" });
        const sT = teravyys(bmp, bmp.width, bmp.height), sK = teravyys(kk, kk.width, kk.height);
        if (sT < sK * 0.55 && valo !== "salama") return { blob: await Camera.shrink(await blobiksi(kk)), vaihdettu: true };
      } catch (e) { /* vertailu ei onnistunut */ }
      return { blob: await Camera.shrink(taysi, null, z) };
    }
    if (taysi) return { blob: await Camera.shrink(taysi, null, z) };
    if (!kk) throw new Error("Kamera ei ole valmis.");
    return { blob: await Camera.shrink(await blobiksi(kk)) };
  }

  /* ---------- Näkymä ---------- */
  let nyky = null;   // { sulje(pois) }
  function nakyma(app, kk) {
    kk = kk || {};
    const yk = !!kk.yk, e = kk.entry || null;
    const k = T().d();
    if (!yk && !e) { view = "project"; render(); return; }
    const ykSij = yk ? { tilaId: (kk.sijainti && kk.sijainti.tilaId) || null } : null;
    const m = e ? T().menetelma(e.methodId) : null;
    let n = 0, viimeisin = null, alive = true, dict = null, valo = "pois", sirut = [];
    const otsikko = () => yk ? "Yleiskuva" : (m ? m.name : "Kirjaus");
    const tilaTeksti = () => { const id = yk ? ykSij.tilaId : e.values.__tila, t = T().tila(id); return t ? T().tilaNimi(t) : (!yk && e.marker ? "Kohta pohjakuvassa" : "Tila valitsematta"); };
    app.innerHTML =
      '<div class="klc' + (yk ? " klc-yk" : "") + '">' +
        '<div class="klc-vf" data-vf><video playsinline muted autoplay></video><span class="klc-fokus" data-fokus></span><div class="klc-salama" data-valke></div></div>' +
        '<div class="klc-top"><button type="button" class="klc-r" data-c="x" aria-label="Sulje kamera">✕</button>' +
          '<div class="klc-ots"><b data-ots>' + esc(otsikko()) + '</b><button type="button" class="klc-tila" data-c="tila">📍 <span data-tila>' + esc(tilaTeksti()) + "</span></button></div>" +
          '<button type="button" class="klc-r klc-valo" data-c="valo" aria-label="Salama: pois">⚡<small data-valo>pois</small></button></div>' +
        '<div class="klc-teksti"><textarea data-teksti rows="1" placeholder="Kirjoita tai sanele: tila, havainnot, lukemat" enterkeyhint="done"></textarea><div class="klc-sirut" data-sirut></div></div>' +
        (yk ? '<div class="klc-merkki">YLEISKUVA · ei kirjaukseen</div>' : "") +
        (!yk && window.KLTaidot && KLTaidot.muistutukset(e.methodId).length ? '<div class="klc-muistutus">🔔 ' + KLTaidot.muistutukset(e.methodId).map(esc).join(" · ") + "</div>" : "") +
        '<div class="klc-zoom" data-zoom></div>' +
        '<div class="klc-ala"><div class="klc-vasen"><button type="button" class="klc-r" data-c="galleria" aria-label="Lisää kuvia galleriasta">🖼</button>' +
          '<button type="button" class="klc-mic" data-mic aria-label="Sanele: pidä pohjassa tai napauta"><span class="i">🎤</span><span data-ml>Sanele</span></button></div>' +
          '<button type="button" class="klc-shot" data-c="shot" aria-label="Ota kuva"><span></span></button>' +
          '<button type="button" class="klc-valmis" data-c="valmis"><span class="klc-th" data-th><i data-n></i></span><span>Valmis</span></button></div>' +
        '<button type="button" class="klc-kumoa" data-c="kumoa" hidden>↶ Kumoa kuva</button>' +
        '<div class="klc-virhe" data-virhe hidden></div></div>';
    const root = app.querySelector(".klc"), video = root.querySelector("video"), $ = (s) => root.querySelector(s);
    const paivita = () => {
      const c = yk ? n : e.photos.length;
      $("[data-n]").textContent = c ? String(c) : "";
      $("[data-th]").style.backgroundImage = viimeisin ? "url(" + viimeisin + ")" : "";
      $("[data-tila]").textContent = tilaTeksti();
      $("[data-sirut]").innerHTML = Array.from(new Set(sirut.slice().reverse())).slice(0, 6).reverse().map((x) => '<span class="klc-siru">' + esc(x) + "</span>").join("");
    };
    if (e && e.photos.length) { const p = e.photos[e.photos.length - 1]; viimeisin = p.url || ""; }
    paivita();

    /* Kamera, zoom ja valo */
    let kameraOk = false;
    const valoTilat = ["pois"];
    const zoomPainikkeet = () => {
      const r = Camera.zoomRajat(), z = Camera.zoomNyt();
      $("[data-zoom]").innerHTML = [1, 2, 4].filter((x) => x >= r.min - 0.01 && x <= r.max + 0.01)
        .map((x) => '<button type="button" data-z="' + x + '" aria-pressed="' + (Math.abs(z - x) < 0.25) + '">' + x + "×</button>").join("");
    };
    const nimi = { pois: "pois", auto: "auto", salama: "päällä", valo: "valo" };
    const asetaValo = async (v) => {
      valo = v;
      if (Camera.voiValaista()) await Camera.valo(v === "valo");
      $("[data-valo]").textContent = nimi[v];
      $("[data-c=valo]").classList.toggle("on", v !== "pois");
      try { localStorage.setItem("kl.valo", v); } catch (er) { /* ohita */ }
    };
    Camera.start(video).then(async () => {
      if (!alive) { Camera.stop(); return; }
      kameraOk = true;
      try {
        const track = Camera.stream.getVideoTracks()[0];
        if (window.ImageCapture) {
          const pc = await new ImageCapture(track).getPhotoCapabilities().catch(() => null);
          const fl = (pc && pc.fillLightMode) || [];
          if (fl.includes("auto")) valoTilat.push("auto");
          if (fl.includes("flash")) valoTilat.push("salama");
        }
      } catch (er) { /* ohita */ }
      if (Camera.voiValaista()) valoTilat.push("valo");
      let ed = "pois"; try { ed = localStorage.getItem("kl.valo") || "pois"; } catch (er) { /* ohita */ }
      if (valoTilat.includes(ed) && ed !== "pois") asetaValo(ed);
      if (valoTilat.length < 2) $("[data-c=valo]").classList.add("ei-tuettu");
      zoomPainikkeet();
    }).catch(() => {
      const v = $("[data-virhe]");
      v.hidden = false;
      v.innerHTML = 'Kamera ei avautunut tässä selaimessa.<br><br><label class="btn btn-primary">Ota kuva puhelimen kameralla<input type="file" accept="image/*" capture="environment" style="display:none" data-puhelin></label>';
      v.querySelector("[data-puhelin]").onchange = async (ev) => { const fs = Array.from(ev.target.files || []); ev.target.value = ""; for (const f of fs) await lisaaKuva(f, true); };
    });
    liikeAlkuun();

    /* Tallennus */
    let jono = Promise.resolve();
    async function lisaaKuva(blob, puhelimesta) {
      if (yk) {
        const id = T().uid("yk");
        k.yleiskuvat.push({ id, blob: blob, tilaId: ykSij.tilaId || null, aika: new Date().toISOString() });
        n++; viimeisin = URL.createObjectURL(blob); paivita(); autosave(true);
        if (!puhelimesta) naytaKumoa({ yk: id });
        return;
      }
      if (puhelimesta && typeof handleCameraOriginal === "function") handleCameraOriginal(blob);
      const p = await addEntryPhotoBlob(e, blob);
      viimeisin = p && p.url; paivita();
      autosave(true);
      if (p && !puhelimesta) naytaKumoa({ kuva: p.id });
      lukemaKuvasta(blob);
    }
    /* Mittarin lukemat kuvasta */
    async function lukemaKuvasta(blob) {
      if (!window.Meter || !Meter.naytonArvot || !m) return;
      const kentat = m.fields || [];
      const fRH = kentat.find((f) => f.type === "number" && (/(^|[^a-z])rh([^a-z]|$)/i.test(f.label) || /suhteellinen kosteus/i.test(f.label) || f.id === "rh"));
      const fT = kentat.find((f) => f.type === "number" && (/lämpötila|°c/i.test(f.label) || ["t", "lampo"].includes(f.id)) && !/ulko/i.test(f.label));
      const taulu = kentat.find((f) => f.type === "table" && f.ocr && f.ocr.enabled && f.ocr.map);
      if (!fRH && !fT && !taulu) return;
      let v = null;
      try { v = await Meter.naytonArvot(blob); } catch (er) { v = null; }
      if (!v || !alive) return;
      const fi = (x) => String(x);
      const muutos = [];
      e.values.__auto = e.values.__auto || {};
      if (taulu) {
        const map = taulu.ocr.map, rivi = { _ocr: { state: "done", lahde: "kamera" } };
        if (map.RH && v.RH != null) rivi[map.RH] = fi(v.RH);
        if (map.T && v.T != null) rivi[map.T] = fi(v.T);
        const syv = window.Meter._syvyysSanelusta ? Meter._syvyysSanelusta(e.values.__sanelu || "") : null;
        const g = (taulu.columns || []).find((c) => /syvyy/i.test(c.label || ""));
        if (syv && g) rivi[g.id] = String(syv).replace(",", ".");
        e.values[taulu.id] = (Array.isArray(e.values[taulu.id]) ? e.values[taulu.id] : []).concat([rivi]);
        muutos.push([v.RH != null ? "RH " + fi(v.RH) + " %" : "", v.T != null ? "T " + fi(v.T) + " °C" : ""].filter(Boolean).join(", "));
      } else {
        if (fRH && v.RH != null && (e.values[fRH.id] == null || e.values[fRH.id] === "")) { e.values[fRH.id] = fi(v.RH); e.values.__auto["k:" + fRH.id] = "kuva"; muutos.push("RH " + fi(v.RH) + " %"); }
        if (fT && v.T != null && (e.values[fT.id] == null || e.values[fT.id] === "")) { e.values[fT.id] = fi(v.T); e.values.__auto["k:" + fT.id] = "kuva"; muutos.push("T " + fi(v.T) + " °C"); }
      }
      if (muutos.length) { sirut.push(...muutos.map((x) => x + " kuvasta")); paivita(); scheduleAutosave(); toast("Mittarin lukema kuvasta: " + muutos.join(", ")); }
    }

    /* Kumoa viimeisin kuva (6 s), Kirjurin K2 */
    let kumottava = null, kumoaAjastin = null;
    /* Näyttö pysyy päällä kameran ajan */
    let valve = null;
    (async () => { try { if ("wakeLock" in navigator && document.visibilityState === "visible") valve = await navigator.wakeLock.request("screen"); } catch (er) { valve = null; } })();
    function naytaKumoa(x) {
      kumottava = x; const b = $("[data-c=kumoa]"); b.hidden = false;
      clearTimeout(kumoaAjastin); kumoaAjastin = setTimeout(() => { b.hidden = true; kumottava = null; }, 6000);
    }
    function kumoa() {
      const x = kumottava; kumottava = null; $("[data-c=kumoa]").hidden = true; clearTimeout(kumoaAjastin);
      if (!x) return;
      if (x.yk) { const i = k.yleiskuvat.findIndex((y) => y.id === x.yk); if (i >= 0) { k.yleiskuvat.splice(i, 1); n = Math.max(0, n - 1); } const v = k.yleiskuvat[k.yleiskuvat.length - 1]; viimeisin = n && v && v.blob ? URL.createObjectURL(v.blob) : null; }
      else { removeEntryPhoto(e, x.kuva); const v = e.photos[e.photos.length - 1]; viimeisin = v ? v.url : null; }
      paivita(); autosave(true); toast("Kuva poistettu");
      if (window.KLTaidot) KLTaidot.mittari("kumotut_kuvat");
    }

    let kuvataan = false;
    async function laukaise() {
      if (!kameraOk || kuvataan) return;
      kuvataan = true;
      const b = $("[data-c=shot]"); b.classList.add("kuvaa");
      try {
        const r = await otaKuva(video, valo);
        const v = $("[data-valke]"); v.classList.add("on"); setTimeout(() => v.classList.remove("on"), 120);
        try { navigator.vibrate && navigator.vibrate(15); } catch (er) { /* ohita */ }
        jono = jono.then(() => lisaaKuva(r.blob, false)).catch((er) => { console.error(er); toast("Kuvan tallennus epäonnistui"); });
        await jono;
      } catch (er) { toast("Kuvaa ei saatu: " + (er.message || er)); }
      finally { b.classList.remove("kuvaa"); kuvataan = false; }
    }

    /* Teksti ja sanelu */
    const tekstiEl = $("[data-teksti]");
    const koko = () => { tekstiEl.style.height = "auto"; tekstiEl.style.height = Math.min(120, tekstiEl.scrollHeight) + "px"; };
    async function teksti(t) {
      t = String(t || "").trim();
      if (!t) return;
      // Puhekomennot (Kirjurin K2): pelkkä "kumoa" poistaa viimeisimmän kuvan, "valmis" sulkee kameran
      const komento = t.toLowerCase().replace(/[.!,]/g, "").trim();
      if (/^kumoa( kuva| viimeisin( kuva)?)?$/.test(komento)) { if (window.KLTaidot) KLTaidot.mittari("puhekomennot"); if (kumottava) kumoa(); else toast("Ei kumottavaa kuvaa"); return; }
      if (/^(valmis|lopeta kuvaus)$/.test(komento)) { if (window.KLTaidot) KLTaidot.mittari("puhekomennot"); sulje(false); return; }
      // Taitojen omat puhekomennot: lause yksinään tai sanelun lopussa
      const oma = window.KLTaidot && KLTaidot.komento(t);
      if (oma) {
        KLTaidot.mittari("puhekomennot");
        if (oma.loput) await teksti(oma.loput);
        if (oma.toiminto === "kumoa") { if (kumottava) kumoa(); return; }
        if (oma.toiminto === "valmis") { sulje(false); return; }
        if (oma.toiminto === "seuraava" && !yk) { await sulje(false); if (window.KLNakymat && view === "entryForm") KLNakymat.tallenna(true); return; }
        if (oma.toiminto === "yleiskuva") { toast("Yleiskuva: valitse Yleiskuva menetelmän valinnasta"); return; }
      }
      if (yk) {
        const tt = T().tilaTekstiin(t);
        if (tt) { ykSij.tilaId = tt.id; sirut.push(T().tilaNimi(tt)); }
        paivita(); return;
      }
      const l = T().tulkitse(e, t);
      if (l.length) { sirut.push(...l); try { navigator.vibrate && navigator.vibrate(10); } catch (er) { /* ohita */ } }
      else sirut.push("”" + (t.length > 28 ? t.slice(0, 28) + "…" : t) + "”");
      paivita(); autosave(true);
    }
    const KESKEN = "kl2.kesken.teksti";
    tekstiEl.addEventListener("input", () => { koko(); try { if (!yk && tekstiEl.value.trim()) sessionStorage.setItem(KESKEN, JSON.stringify({ id: e.id, t: tekstiEl.value })); else sessionStorage.removeItem(KESKEN); } catch (er) { /* ohita */ } });
    tekstiEl.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); tekstiEl.blur(); } });
    tekstiEl.addEventListener("change", async () => { const v = tekstiEl.value; tekstiEl.value = ""; koko(); try { sessionStorage.removeItem(KESKEN); } catch (er) { /* ohita */ } await teksti(v); });
    const mic = $("[data-mic]");
    if (window.Dictation && Dictation.supported && Dictation.supported()) {
      dict = new Dictation({
        onPreview: (t) => { tekstiEl.value = t || ""; tekstiEl.classList.add("kuuntelee"); koko(); },
        onCommit: async (t) => { tekstiEl.classList.remove("kuuntelee"); tekstiEl.value = ""; koko(); await teksti(t); },
        onState: (s, msg) => { if (s === "error" && msg) toast(msg); if (s !== "listening") tekstiEl.classList.remove("kuuntelee"); },
        onAudio: () => { toast("Puheentunnistus ei ole nyt käytettävissä: kirjoita teksti"); }
      });
      if (window.DictButton) DictButton.bind(mic, dict, { labelEl: $("[data-ml]"), idle: "Sanele", holding: "Vapauta", locked: "Lopeta" });
    } else mic.addEventListener("click", () => { tekstiEl.focus(); toast("Puheentunnistus ei ole käytettävissä: kirjoita tai käytä näppäimistön mikrofonia"); });

    /* Nipistyszoomaus ja tarkennus */
    const vf = $("[data-vf]");
    let pinch = null;
    vf.addEventListener("touchstart", (ev) => { if (ev.touches.length === 2) pinch = { d: Math.hypot(ev.touches[0].clientX - ev.touches[1].clientX, ev.touches[0].clientY - ev.touches[1].clientY), z: Camera.zoomNyt() }; }, { passive: true });
    vf.addEventListener("touchmove", (ev) => { if (!pinch || ev.touches.length !== 2) return; const dd = Math.hypot(ev.touches[0].clientX - ev.touches[1].clientX, ev.touches[0].clientY - ev.touches[1].clientY); Camera.zoom(pinch.z * dd / pinch.d).then(zoomPainikkeet); }, { passive: true });
    vf.addEventListener("touchend", () => { if (pinch) setTimeout(() => { pinch = null; }, 50); });
    vf.addEventListener("click", async (ev) => {
      if (pinch || !kameraOk) return;
      const b = vf.getBoundingClientRect(), f = $("[data-fokus]");
      f.style.left = (ev.clientX - b.left) + "px"; f.style.top = (ev.clientY - b.top) + "px";
      f.classList.remove("on"); void f.offsetWidth; f.classList.add("on");
      await Camera.tarkenna((ev.clientX - b.left) / b.width, (ev.clientY - b.top) / b.height);
    });

    /* Tila kamerassa: pohjakuvasta tai tilatunnuksella */
    function valitseTila() {
      if (floorPlanBlob && window.KLNakymat) {
        KLNakymat.isoPohja({ sivu: (!yk && e.marker && e.marker.page) || 1, otsikko: "Napauta kohta tai tila", klik: (p) => {
          if (yk) ykSij.tilaId = p.tila ? p.tila.id : null;
          else { e.marker = { x: p.x, y: p.y, page: p.sivu, color: (e.marker && e.marker.color) || MARKER_COLORS[0], label: (e.marker && e.marker.label) || "" }; if (p.tila) { e.values.__tila = p.tila.id; if (e.values.__auto) delete e.values.__auto.tila; } }
          paivita(); scheduleAutosave();
        }, avaa: () => {} });
        return;
      }
      const ov = document.createElement("div");
      ov.className = "kl-tilakysely";
      ov.innerHTML = '<div class="kl-tilakysely-l"><b>Tilatunnus</b><input type="text" list="klcTilat" placeholder="esim. 104 tai 104 Makuuhuone" autocomplete="off"><datalist id="klcTilat">' +
        k.tilat.slice(0, 500).map((x) => '<option value="' + esc(T().tilaNimi(x)) + '">').join("") + '</datalist><div class="footer-row"><button type="button" class="btn btn-outline" data-p>Peruuta</button><button type="button" class="btn btn-primary" data-o>OK</button></div></div>';
      document.body.appendChild(ov);
      const i = ov.querySelector("input"); setTimeout(() => i.focus(), 50);
      const ok = () => { const tt = T().tilaTekstista(i.value, true); if (yk) ykSij.tilaId = tt ? tt.id : null; else { e.values.__tila = tt ? tt.id : ""; if (e.values.__auto) delete e.values.__auto.tila; } ov.remove(); paivita(); scheduleAutosave(); };
      ov.querySelector("[data-o]").onclick = ok; ov.querySelector("[data-p]").onclick = () => ov.remove();
      i.onkeydown = (ev) => { if (ev.key === "Enter") ok(); };
    }

    /* Poistuminen */
    async function sulje(pois) {
      if (!alive) return;
      alive = false;
      if (dict && dict.active) dict.stop();
      await jono;
      if (tekstiEl.value.trim()) { const v = tekstiEl.value; tekstiEl.value = ""; await teksti(v); }
      try { sessionStorage.removeItem(KESKEN); } catch (er) { /* ohita */ }
      Camera.stop(); liikeLoppuun();
      if (valve) { try { valve.release(); } catch (er) { /* ohita */ } valve = null; }
      document.removeEventListener("keydown", nappain);
      if (yk) { if (n) window.__klJalkiToast = n + (n === 1 ? " yleiskuva" : " yleiskuvaa") + " tallennettu"; autosave(true); view = kk.paluu === "yleiskuvat" ? "yleiskuvat" : "project"; render(); return; }
      const tyhja = !e.photos.length && !(e.values.__sanelu || "").trim() && !entryHasData(e);
      if (pois && kk.uusi && tyhja) { editingEntry = null; editingIsNew = false; view = ["methodSelect", "studyPlan", "project"].includes(kk.paluu) ? kk.paluu : "project"; render(); return; }
      editingEntry = e; editingIsNew = !!kk.uusi && !entries.includes(e);
      view = "entryForm"; autosave(true); render();
    }
    nyky = { sulje };
    root.addEventListener("click", async (ev) => {
      const z = ev.target.closest("[data-z]");
      if (z) { await Camera.zoom(parseFloat(z.dataset.z)); zoomPainikkeet(); return; }
      const c = ev.target.closest("[data-c]");
      if (!c) return;
      const a = c.dataset.c;
      if (a === "shot") laukaise();
      else if (a === "kumoa") kumoa();
      else if (a === "valmis") sulje(false);
      else if (a === "x") sulje(true);
      else if (a === "valo") { if (valoTilat.length < 2) { toast("Tämä puhelin ei anna selaimen käyttää salamaa tai valoa"); return; } await asetaValo(valoTilat[(valoTilat.indexOf(valo) + 1) % valoTilat.length]); }
      else if (a === "galleria") {
        const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; i.multiple = true;
        i.onchange = async () => { const fs = Array.from(i.files || []); for (const f of fs) await lisaaKuva(f, false); if (fs.length) toast(fs.length + (fs.length === 1 ? " kuva lisätty" : " kuvaa lisätty")); };
        i.click();
      }
      else if (a === "tila") valitseTila();
    });
    const nappain = (ev) => { if (ev.target === tekstiEl || (ev.target.closest && ev.target.closest(".kl-tilakysely"))) return; if (ev.key === "Enter" || ev.key === " " || ev.key === "AudioVolumeUp" || ev.key === "VolumeUp") { ev.preventDefault(); laukaise(); } };
    document.addEventListener("keydown", nappain);
  }

  window.KLKamera = { nakyma, sulje: (pois) => nyky ? nyky.sulje(pois) : null, _teravyys: teravyys };
})();
