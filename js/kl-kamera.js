/* =========================================================================
   kl-kamera.js – kameranäkymä menetelmän valinnan jälkeen (K6, Teemu 15.12.2026)

   #/k/<id>/kuvaus?m=<menetelmä>&kohta=…&tila=…    uusi kirjaus
   #/k/<id>/kuvaus/<kirjaus>                        lisää kuvia kirjaukseen
   #/k/<id>/kuvaus?yk=1                             yleiskuvat

   - Kuvia peräkkäin ilman, että näkymä katoaa välissä. Ei Yritä uudelleen / OK -valintaa.
   - Zoom (painikkeet ja nipistys), salama (kun selain sallii), jatkuva valo, napautus tarkentaa.
   - Kuvia galleriasta samaan kirjaukseen.
   - Kirjoita tai sanele: menetelmän kentät, tila ja lukemat tunnistetaan tekstistä.
   - Mittarin lukemat suoraan kuvasta (RH-mittaus; T ja RH sisäilman ja hetkellisen mittauksen kenttiin).
   - Tärähdysten vähentäminen: laukaisu odottaa hetken, kunnes puhelin on paikallaan, ja painalluksen
     hetken esikatselukuvasta ja täyden tarkkuuden kuvasta tallennetaan terävämpi.
   Valmis avaa kirjauksen tiedot (kl-lomake.js).
   ========================================================================= */
(function () {
  "use strict";
  const { esc, toast } = UI;
  const { S, Model } = App;
  const app = () => document.getElementById("app");
  const odota = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ---------- Liike ja terävyys ---------- */
  const liike = { rot: 0, t: 0, kuuntelee: false, lupa: null };
  function liikeKuuntelija(e) {
    const r = e.rotationRate || {};
    liike.rot = Math.max(Math.abs(r.alpha || 0), Math.abs(r.beta || 0), Math.abs(r.gamma || 0));
    liike.t = Date.now();
  }
  async function liikeAlkuun() {
    if (liike.kuuntelee) return;
    try {
      if (window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === "function" && liike.lupa === null) {
        liike.lupa = await DeviceMotionEvent.requestPermission().catch(() => "denied");
        if (liike.lupa !== "granted") return;
      }
      window.addEventListener("devicemotion", liikeKuuntelija);
      liike.kuuntelee = true;
    } catch (e) { /* anturit eivät ole käytettävissä */ }
  }
  function liikeLoppuun() { window.removeEventListener("devicemotion", liikeKuuntelija); liike.kuuntelee = false; }
  /* Odottaa, kunnes puhelin on paikallaan (pyörimisnopeus < 12 °/s), enintään 650 ms */
  async function vakaa() {
    if (!liike.kuuntelee || Date.now() - liike.t > 500) return false;
    if (liike.rot < 12) return false;
    const alku = Date.now();
    while (Date.now() - alku < 650) { await odota(40); if (liike.rot < 12) return true; }
    return true;
  }
  /* Terävyys: Laplacen suotimen varianssi harmaasävykuvasta (kuvan keskiosa, 360 px leveys) */
  function teravyys(lahde, w, h) {
    const W = 360, H = Math.max(1, Math.round(W * h / w));
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(lahde, w * 0.15, h * 0.15, w * 0.7, h * 0.7, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data, gr = new Float32Array(W * H);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) gr[j] = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    let s = 0, s2 = 0, n = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x, l = 4 * gr[i] - gr[i - 1] - gr[i + 1] - gr[i - W] - gr[i + W];
      s += l; s2 += l * l; n++;
    }
    const ka = s / n; return s2 / n - ka * ka;
  }
  /* Esikatselukuva heti (ei viivettä), digitaalinen zoom huomioiden */
  function kehys(video) {
    const w = video.videoWidth, h = video.videoHeight;
    if (!w || !h) return null;
    const z = Camera.digi > 1.001 ? Camera.digi : 1, sw = w / z, sh = h / z;
    const c = document.createElement("canvas"); c.width = Math.round(sw); c.height = Math.round(sh);
    c.getContext("2d").drawImage(video, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, c.width, c.height);
    return c;
  }
  const blobiksi = (c, q) => new Promise((r) => c.toBlob(r, "image/jpeg", q || 0.9));

  /* Kuva: odotetaan vakautta, otetaan esikatselukuva ja täyden tarkkuuden kuva, tallennetaan terävämpi. */
  async function otaKuva(video, valo) {
    const odotettiin = await vakaa();
    const kk = kehys(video);
    const track = Camera.stream && Camera.stream.getVideoTracks()[0];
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
        // Täyden tarkkuuden kuva selvästi epäterävämpi kuin painalluksen hetken kuva: puhelin liikkui viiveen aikana
        if (sT < sK * 0.55 && valo !== "salama") return { blob: await Camera.shrink(await blobiksi(kk, 0.92)), vaihdettu: true, odotettiin };
      } catch (e) { /* vertailu ei onnistunut: käytetään täyttä kuvaa */ }
      return { blob: await Camera.shrink(taysi, null, Camera.digi > 1.001 ? Camera.digi : 1), odotettiin };
    }
    if (taysi) return { blob: await Camera.shrink(taysi, null, Camera.digi > 1.001 ? Camera.digi : 1), odotettiin };
    if (!kk) throw new Error("Kamera ei ole valmis.");
    return { blob: await Camera.shrink(await blobiksi(kk, 0.92)), odotettiin };
  }

  /* ---------- Näkymä ---------- */
  async function view(hid, q) {
    q = q || {};
    const k = S.kohde;
    const yk = !!q.yk;
    let h = hid ? Model.havainto(hid) : null;
    const vanha = !!h;
    if (!h && !yk) {
      const pre = KL.presetKyselysta(q);
      if (q.m) pre.menetelma = q.m;
      h = KL.uusiHavainto(pre);
    }
    // Yleiskuvat: sijainti voi tulla sanelusta ("luokka 110"), menetelmää ei ole
    const ykSij = yk ? Object.assign({ kerrosId: null, tilaId: null }, (() => { const p = KL.presetKyselysta(q); return { kerrosId: p.kerrosId || null, tilaId: p.tilaId || null }; })()) : null;
    const ykSarja = yk ? DB.uid("s_") : null;
    let n = 0, viimeisin = null, alive = true, dict = null, valo = "pois", lukemat = [];
    const tallennettu = () => !!(h && h.nro);
    const sisaltoa = () => !!(h && (h.kuvat.length || String(h.sanelu || "").trim()));

    const otsikko = () => yk ? "Yleiskuva" : (h.menetelma ? M.menetelma(h.menetelma).nimi : "Kirjaus") + (h.nro ? " · " + UI.nro(h) : "");
    const tilaTeksti = () => { const s = yk ? ykSij : h.sijainti, t = s.tilaId && Model.tila(s.tilaId); return t ? Model.tilaNimi(t) : s.piste ? "Kohta pohjakuvassa" : "Tila valitsematta"; };
    app().innerHTML =
      '<div class="klc' + (yk ? " klc-yk" : "") + '">' +
        '<div class="klc-vf" data-vf><video playsinline muted autoplay></video><span class="klc-fokus" data-fokus></span><div class="klc-salama" data-valke></div></div>' +
        '<div class="klc-top">' +
          '<button type="button" class="klc-r" data-c="x" aria-label="Sulje kamera">✕</button>' +
          '<div class="klc-ots"><b data-ots>' + esc(otsikko()) + '</b><button type="button" class="klc-tila" data-c="tila">📍 <span data-tila>' + esc(tilaTeksti()) + "</span></button></div>" +
          '<button type="button" class="klc-r klc-valo" data-c="valo" aria-label="Salama: pois">⚡<small data-valo>pois</small></button>' +
        "</div>" +
        '<div class="klc-teksti"><textarea data-teksti rows="1" placeholder="Kirjoita tai sanele: tila, havainnot, lukemat" enterkeyhint="done"></textarea><div class="klc-sirut" data-sirut></div></div>' +
        (yk ? '<div class="klc-merkki">YLEISKUVA · ei kirjaukseen</div>' : "") +
        '<div class="klc-zoom" data-zoom></div>' +
        '<div class="klc-ala">' +
          '<div class="klc-vasen"><button type="button" class="klc-r" data-c="galleria" aria-label="Lisää kuvia galleriasta">🖼</button>' +
            '<button type="button" class="klc-mic" data-mic aria-label="Sanele: pidä pohjassa tai napauta"><span class="i">🎤</span><span data-ml>Sanele</span></button></div>' +
          '<button type="button" class="klc-shot" data-c="shot" aria-label="Ota kuva"><span></span></button>' +
          '<button type="button" class="klc-valmis" data-c="valmis"><span class="klc-th" data-th><i data-n></i></span><span>Valmis</span></button>' +
        "</div>" +
        '<div class="klc-virhe" data-virhe hidden></div>' +
      "</div>";
    document.body.classList.add("klc-auki");
    const root = app().querySelector(".klc"), video = root.querySelector("video"), $ = (s) => root.querySelector(s);
    const paivita = () => {
      const c = yk ? n : h.kuvat.length;
      $("[data-n]").textContent = c ? String(c) : "";
      $("[data-th]").style.backgroundImage = viimeisin ? "url(" + viimeisin + ")" : "";
      $("[data-ots]").textContent = otsikko();
      $("[data-tila]").textContent = tilaTeksti();
      $("[data-sirut]").innerHTML = Array.from(new Set(lukemat.slice().reverse())).slice(0, 6).reverse().map((x) => '<span class="klc-siru">' + esc(x) + "</span>").join("");
    };
    if (vanha && h.kuvat.length) { await Model.ensureUrls([h.kuvat[h.kuvat.length - 1]]); viimeisin = Model.url(h.kuvat[h.kuvat.length - 1]); }
    paivita();

    /* Kamera, zoom ja valo */
    let kameraOk = false, valoTilat = ["pois"];
    const zoomPainikkeet = () => {
      const r = Camera.zoomRajat(), z = Camera.zoomNyt();
      const tasot = [1, 2, 4].filter((x) => x >= r.min - 0.01 && x <= r.max + 0.01);
      $("[data-zoom]").innerHTML = tasot.map((x) => '<button type="button" data-z="' + x + '" aria-pressed="' + (Math.abs(z - x) < 0.25) + '">' + (Math.abs(z - x) < 0.25 && Math.abs(z - x) > 0.05 ? z.toFixed(1) : x) + "×</button>").join("");
    };
    const valoNimi = { pois: "pois", auto: "auto", salama: "päällä", valo: "valo" };
    const asetaValo = async (v) => {
      valo = v;
      if (Camera.voiValaista()) await Camera.valo(v === "valo");
      $("[data-valo]").textContent = valoNimi[v];
      $("[data-c=valo]").classList.toggle("on", v !== "pois");
      $("[data-c=valo]").setAttribute("aria-label", "Salama: " + valoNimi[v]);
      try { localStorage.setItem("kl.valo", v); } catch (e) { /* ohita */ }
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
      } catch (e) { /* ohita */ }
      if (Camera.voiValaista()) valoTilat.push("valo");
      let ed = "pois"; try { ed = localStorage.getItem("kl.valo") || "pois"; } catch (e) { /* ohita */ }
      if (valoTilat.includes(ed) && ed !== "pois") asetaValo(ed);
      if (valoTilat.length < 2) $("[data-c=valo]").classList.add("ei-tuettu");
      zoomPainikkeet();
    }).catch(() => {
      const v = $("[data-virhe]");
      v.hidden = false;
      v.innerHTML = "Kamera ei avautunut tässä selaimessa.<br><br><button type=\"button\" class=\"btn btn-primary\" data-c=\"puhelin\">Ota kuva puhelimen kameralla</button>";
    });
    liikeAlkuun();

    /* Tallennus */
    let jono = Promise.resolve();
    const tallennaH = async () => { if (!yk && (tallennettu() || sisaltoa())) await Model.saveHavainto(h); };
    async function lisaaKuva(blob, lahde) {
      const url = URL.createObjectURL(blob);
      if (viimeisin && viimeisin.startsWith("blob:") && !Array.from(S.urls.values()).includes(viimeisin)) URL.revokeObjectURL(viimeisin);
      viimeisin = url;
      if (yk) { n++; paivita(); await Yleiskuvat.lisaa(blob, ykSij, ykSarja); return; }
      const id = await DB.putFile(k.id, blob, Object.assign({ kind: "kuva", havaintoId: h.id }, lahde ? { lahde } : {}));
      h.kuvat.push(id);
      S.urls.set(id, url);
      await tallennaH();
      paivita();
      lukemaKuvasta(blob);
    }
    /* Mittarin näyttö kuvasta (Kirjurin tunnistus, ei verkkoa) */
    async function lukemaKuvasta(blob) {
      if (!window.Meter || !h.menetelma) return;
      try {
        if (h.menetelma === "rh") { Meter.kuvista(h); return; }
        const kentat = M.kentat(h), fT = kentat.find((f) => f.k === "t"), fR = kentat.find((f) => f.k === "rh");
        if (!fT && !fR) return;
        const v = await Meter.naytonArvot(blob);
        if (!v || !alive) return;
        const muutos = [];
        const fi = (x) => String(x).replace(".", ",");
        if (fR && v.RH != null && KL.tyhja(h.kentat.rh)) { h.kentat.rh = fi(v.RH); h.auto = Object.assign({}, h.auto, { "k:rh": "kuva" }); muutos.push("RH " + fi(v.RH) + " %"); }
        if (fT && v.T != null && KL.tyhja(h.kentat.t)) { h.kentat.t = fi(v.T); h.auto = Object.assign({}, h.auto, { "k:t": "kuva" }); muutos.push("T " + fi(v.T) + " °C"); }
        if (muutos.length) { M.laske(h); await tallennaH(); lukemat.push(...muutos.map((x) => x + " kuvasta")); paivita(); toast("Luettiin kuvasta: " + muutos.join(", "), 3000); }
      } catch (e) { /* lukema ei ole pakollinen */ }
    }
    const ocrKuuntelija = (e) => {
      if (!alive || !e.detail || e.detail.havaintoId !== h.id) return;
      if (KL.syvyysRiveille(h)) tallennaH();
      const f = M.kentat(h).find((x) => x.t === "table" && x.ocr);
      const r = f ? M.rivit(h, f).filter((x) => x._ocr) : [];
      const viim = r[r.length - 1];
      if (viim) { const m = f.ocr || {}; const t = [viim[m.RH] != null ? "RH " + viim[m.RH] + " %" : "", viim[m.T] != null ? "T " + viim[m.T] + " °C" : ""].filter(Boolean).join(", "); if (t) { lukemat.push(t + " kuvasta"); paivita(); toast("Mittarin lukema kuvasta: " + t, 3000); } }
    };
    window.addEventListener("ks-ocr", ocrKuuntelija);

    let kuvataan = false;
    async function laukaise() {
      if (!kameraOk || kuvataan) return;
      kuvataan = true;
      const b = $("[data-c=shot]");
      b.classList.add("kuvaa");
      try {
        const r = await otaKuva(video, valo);
        const v = $("[data-valke]"); v.classList.add("on"); setTimeout(() => v.classList.remove("on"), 120);
        UI.buzz && UI.buzz(15);
        jono = jono.then(() => lisaaKuva(r.blob)).catch((e) => { console.error(e); toast("Kuvan tallennus epäonnistui"); });
        await jono;
        const c = yk ? n : h.kuvat.length;
        toast((yk ? "Yleiskuva " : "Kuva ") + c + " tallennettu", 1800, yk ? null : { label: "Kumoa", fn: () => kumoaKuva() });
      } catch (e) { toast("Kuvaa ei saatu: " + (e.message || e)); }
      finally { b.classList.remove("kuvaa"); kuvataan = false; }
    }
    async function kumoaKuva() {
      const id = h.kuvat.pop();
      if (!id) return;
      await DB.del("tiedostot", id);
      await tallennaH();
      viimeisin = h.kuvat.length ? Model.url(h.kuvat[h.kuvat.length - 1]) : null;
      paivita();
    }

    /* Teksti ja sanelu: tulkinta täyttää kentät ja tilan */
    const tekstiEl = $("[data-teksti]");
    const koko = () => { tekstiEl.style.height = "auto"; tekstiEl.style.height = Math.min(120, tekstiEl.scrollHeight) + "px"; };
    async function teksti(t) {
      t = String(t || "").trim();
      if (!t) return;
      if (yk) {
        const apu = Model.newHavainto(k, { kerrosId: ykSij.kerrosId, tilaId: ykSij.tilaId });
        apu.sanelu = t; await Auto.apply(apu);
        if (apu.sijainti.tilaId && apu.sijainti.tilaId !== ykSij.tilaId) { ykSij.tilaId = apu.sijainti.tilaId; ykSij.kerrosId = apu.sijainti.kerrosId; lukemat.push(Model.tilaNimi(Model.tila(ykSij.tilaId))); }
        paivita(); return;
      }
      h.sanelu = h.sanelu ? h.sanelu.replace(/\s+$/, "") + (/[.!?]$/.test(h.sanelu.trim()) ? " " : ". ") + t : t;
      const c = await KL.tulkitse(h);
      await tallennaH();
      const l = KL.muutosLista(c);
      if (l.length) { lukemat.push(...l); UI.buzz && UI.buzz(10); }
      paivita();
    }
    tekstiEl.addEventListener("input", koko);
    tekstiEl.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); tekstiEl.blur(); } });
    tekstiEl.addEventListener("change", async () => { const v = tekstiEl.value; tekstiEl.value = ""; koko(); await teksti(v); });
    const mic = $("[data-mic]");
    if (window.Dictation && Dictation.supported && (Dictation.supported() || (Dictation.tila && Dictation.tila().MODE === "laite"))) {
      dict = new Dictation({
        onPreview: (t) => { tekstiEl.value = t || ""; tekstiEl.classList.add("kuuntelee"); koko(); },
        onCommit: async (t) => { tekstiEl.classList.remove("kuuntelee"); tekstiEl.value = ""; koko(); await teksti(t); },
        onState: (s, msg) => { if (s === "error" && msg) toast(msg, 3500); if (s !== "listening") tekstiEl.classList.remove("kuuntelee"); },
        onAudio: async (blob) => {
          if (yk) return;
          const id = await DB.putFile(k.id, blob, { kind: "aani", havaintoId: h.id });
          h.aanitteet = (h.aanitteet || []).concat(id); await tallennaH(); toast("Sanelu tallennettiin äänitteenä");
        }
      });
      if (window.DictButton) DictButton.bind(mic, dict, { labelEl: $("[data-ml]"), idle: "Sanele", holding: "Vapauta", locked: "Lopeta" });
    } else mic.addEventListener("click", () => { tekstiEl.focus(); toast("Puheentunnistus ei ole käytettävissä: kirjoita tai käytä näppäimistön mikrofonia", 3500); });

    /* Nipistyszoomaus ja tarkennus */
    const vf = $("[data-vf]");
    let pinch = null;
    vf.addEventListener("touchstart", (e) => { if (e.touches.length === 2) { const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); pinch = { d, z: Camera.zoomNyt() }; } }, { passive: true });
    vf.addEventListener("touchmove", (e) => {
      if (!pinch || e.touches.length !== 2) return;
      const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      Camera.zoom(pinch.z * d / pinch.d).then(zoomPainikkeet);
    }, { passive: true });
    vf.addEventListener("touchend", () => { if (pinch) setTimeout(() => { pinch = null; }, 50); });
    vf.addEventListener("click", async (e) => {
      if (pinch || !kameraOk) return;
      const b = vf.getBoundingClientRect(), f = $("[data-fokus]");
      f.style.left = (e.clientX - b.left) + "px"; f.style.top = (e.clientY - b.top) + "px";
      f.classList.remove("on"); void f.offsetWidth; f.classList.add("on");
      await Camera.tarkenna((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height);
    });

    /* Poistuminen */
    async function lopeta(minne) {
      if (!alive) return;
      alive = false;
      if (dict && dict.active) dict.stop();
      await jono;
      Camera.stop();
      if (yk) { if (n) S.jalkiToast = { msg: n + (n === 1 ? " yleiskuva" : " yleiskuvaa") + " tallennettu" }; location.hash = "#/k/" + k.id; return; }
      if (minne === "pois" && !tallennettu()) { history.length > 1 ? history.back() : (location.hash = "#/k/" + k.id); return; }
      if (!tallennettu()) { S.klLuonnos = h; location.hash = "#/k/" + k.id + "/h/uusi"; return; }
      location.hash = "#/k/" + k.id + "/h/" + h.id;
    }
    root.addEventListener("click", async (e) => {
      const z = e.target.closest("[data-z]");
      if (z) { await Camera.zoom(parseFloat(z.dataset.z)); zoomPainikkeet(); return; }
      const c = e.target.closest("[data-c]");
      if (!c) return;
      const a = c.dataset.c;
      if (a === "shot") laukaise();
      else if (a === "valmis") lopeta("valmis");
      else if (a === "x") lopeta(sisaltoa() || vanha ? "valmis" : "pois");
      else if (a === "valo") {
        if (valoTilat.length < 2) { toast("Tämä puhelin ei anna selaimen käyttää salamaa tai valoa", 3000); return; }
        await asetaValo(valoTilat[(valoTilat.indexOf(valo) + 1) % valoTilat.length]);
      }
      else if (a === "galleria" || a === "puhelin") {
        const fs = await UI.pickFile("image/*", a === "galleria", a === "puhelin" ? "environment" : undefined);
        for (const f of fs) await lisaaKuva(await Camera.shrink(f), a === "galleria" ? "galleria" : null);
        if (fs.length) toast(fs.length + (fs.length === 1 ? " kuva lisätty" : " kuvaa lisätty"), 2000);
      }
      else if (a === "tila") {
        const sij = yk ? ykSij : h.sijainti;
        Plan.locationSheet(Object.assign({}, sij), async (s2) => {
          if (yk) Object.assign(ykSij, { kerrosId: s2.kerrosId, tilaId: s2.tilaId });
          else { h.sijainti = Object.assign({}, h.sijainti, s2); Auto.manual(h, "tila"); if (window.Auto) Auto.autoKohta(h); await tallennaH(); }
          paivita();
        }, { title: "Sijainti", noPart: yk, paikannus: false });
      }
    });
    const nappain = (e) => { if (e.target === tekstiEl) return; if (e.key === "Enter" || e.key === " " || e.key === "AudioVolumeUp" || e.key === "VolumeUp") { e.preventDefault(); laukaise(); } };
    document.addEventListener("keydown", nappain);
    S.cleanup = () => {
      alive = false;
      if (dict && dict.active) dict.stop();
      Camera.stop(); liikeLoppuun();
      window.removeEventListener("ks-ocr", ocrKuuntelija);
      document.removeEventListener("keydown", nappain);
      document.body.classList.remove("klc-auki");
    };
  }

  window.KLKamera = { view, _teravyys: teravyys };
})();
