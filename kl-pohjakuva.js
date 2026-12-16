/* =========================================================================
   kl-pohjakuva.js – pohjakuva valokuvasta (K6.6, 16.12.2026)

   Kun kohteesta ei ole PDF-pohjakuvaa, pohjakuvan voi kuvata (esim. paperinen
   pohjakuva, poistumistiekartta, isännöitsijän kuva) tai valita galleriasta.
   Rajaus neljällä kulmalla: kulmat vedetään paperin kulmiin, jolloin vinosta
   otettu kuva myös suoristuu (perspektiivikorjaus). Kääntö 90° ja tehostus
   (harmaasävy ja kontrasti). Tulos tallennetaan PDF:nä, joten se toimii kuten
   muutkin pohjakuvat: kirjausten kohdat, tilat, merkinnät, kääntö ja vienti.
   ========================================================================= */
(function () {
  "use strict";
  const MAX_LAHDE = 4000;   // lähdekuvan pidempi sivu käsittelyssä (px)
  const MAX_ULOS = 3000;    // valmiin pohjakuvan pidempi sivu (px)

  /* Kuva-tiedosto → canvas oikeassa asennossa (EXIF) */
  async function lataa(file) {
    let bmp = null;
    try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) { bmp = null; }
    if (!bmp) {
      bmp = await new Promise((ok, virhe) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => virhe(new Error("Kuvaa ei voitu avata")); i.src = URL.createObjectURL(file); });
    }
    const w = bmp.width || bmp.naturalWidth, h = bmp.height || bmp.naturalHeight;
    const s = Math.min(1, MAX_LAHDE / Math.max(w, h));
    const c = document.createElement("canvas"); c.width = Math.round(w * s); c.height = Math.round(h * s);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    if (bmp.close) bmp.close();
    return c;
  }
  function kaanna(c, aste) {
    const n = document.createElement("canvas");
    const pysty = aste % 180 !== 0;
    n.width = pysty ? c.height : c.width; n.height = pysty ? c.width : c.height;
    const g = n.getContext("2d");
    g.translate(n.width / 2, n.height / 2); g.rotate(aste * Math.PI / 180); g.drawImage(c, -c.width / 2, -c.height / 2);
    return n;
  }
  /* Homografia: suorakulmio (0,0)-(W,H) → nelikulmio q (lähdekuvan pikseleissä) */
  function homografia(W, H, q) {
    const src = [[0, 0], [W, 0], [W, H], [0, H]];
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i], [u, v] = q[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    // Gaussin eliminointi
    for (let i = 0; i < 8; i++) {
      let p = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
      for (let r = i + 1; r < 8; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < 8; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; }
    }
    const h = new Array(8);
    for (let i = 7; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < 8; c++) s -= A[i][c] * h[c]; h[i] = s / A[i][i]; }
    return h;
  }
  const et = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  /* Suoristus ja rajaus: nelikulmio q (vasen ylä, oikea ylä, oikea ala, vasen ala) */
  function suorista(c, q, tehosta) {
    let W = (et(q[0], q[1]) + et(q[3], q[2])) / 2, H = (et(q[0], q[3]) + et(q[1], q[2])) / 2;
    const s = Math.min(1, MAX_ULOS / Math.max(W, H)); W = Math.max(50, Math.round(W * s)); H = Math.max(50, Math.round(H * s));
    const h = homografia(W, H, q);
    const sw = c.width, sh = c.height, sd = c.getContext("2d").getImageData(0, 0, sw, sh).data;
    const out = document.createElement("canvas"); out.width = W; out.height = H;
    const og = out.getContext("2d"), od = og.createImageData(W, H), o = od.data;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const d = h[6] * x + h[7] * y + 1;
        const u = (h[0] * x + h[1] * y + h[2]) / d, v = (h[3] * x + h[4] * y + h[5]) / d;
        const i = (y * W + x) * 4;
        if (u < 0 || v < 0 || u >= sw - 1 || v >= sh - 1) { o[i] = o[i + 1] = o[i + 2] = 255; o[i + 3] = 255; continue; }
        const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0;
        const p00 = (y0 * sw + x0) * 4, p10 = p00 + 4, p01 = p00 + sw * 4, p11 = p01 + 4;
        for (let k = 0; k < 3; k++) {
          o[i + k] = (sd[p00 + k] * (1 - fx) + sd[p10 + k] * fx) * (1 - fy) + (sd[p01 + k] * (1 - fx) + sd[p11 + k] * fx) * fy;
        }
        o[i + 3] = 255;
      }
    }
    if (tehosta) tehostus(o, W, H);
    og.putImageData(od, 0, 0);
    return out;
  }
  /* Tehostus kuten asiakirjaskannerissa: harmaasävy, varjojen ja epätasaisen valaistuksen
     tasoitus (jaetaan paperin taustan arviolla) ja kontrastin venytys. Viivat tummuvat,
     paperi vaalenee. */
  function tehostus(o, W, H) {
    const n = W * H, g = new Float32Array(n);
    for (let i = 0, p = 0; p < n; i += 4, p++) g[p] = o[i] * 0.299 + o[i + 1] * 0.587 + o[i + 2] * 0.114;
    // Taustan arvio: pienennetty kuva (8x), jokaisesta lohkosta vaalein neljännes, sitten laatikkosumennus
    const S = 8, w = Math.ceil(W / S), h = Math.ceil(H / S), pien = new Float32Array(w * h);
    for (let by = 0; by < h; by++) for (let bx = 0; bx < w; bx++) {
      const arvot = [];
      for (let y = by * S; y < Math.min(H, by * S + S); y += 2) for (let x = bx * S; x < Math.min(W, bx * S + S); x += 2) arvot.push(g[y * W + x]);
      arvot.sort((a, b) => b - a);
      pien[by * w + bx] = arvot[Math.floor(arvot.length * 0.25)] || 255;
    }
    const sumenna = (a, r) => {
      const t = new Float32Array(a.length);
      for (let y = 0; y < h; y++) { let s = 0, c = 0; for (let x = -r; x < w; x++) { if (x + r < w) { s += a[y * w + x + r]; c++; } if (x - r - 1 >= 0) { s -= a[y * w + x - r - 1]; c--; } if (x >= 0) t[y * w + x] = s / c; } }
      const u = new Float32Array(a.length);
      for (let x = 0; x < w; x++) { let s = 0, c = 0; for (let y = -r; y < h; y++) { if (y + r < h) { s += t[(y + r) * w + x]; c++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * w + x]; c--; } if (y >= 0) u[y * w + x] = s / c; } }
      return u;
    };
    const tausta = sumenna(sumenna(pien, Math.max(2, Math.round(Math.max(w, h) / 40))), 2);
    const hist = new Uint32Array(256);
    for (let y = 0; y < H; y++) {
      const fy = Math.min(h - 1.001, Math.max(0, y / S - 0.5)), y0 = fy | 0, ty = fy - y0;
      for (let x = 0; x < W; x++) {
        const fx = Math.min(w - 1.001, Math.max(0, x / S - 0.5)), x0 = fx | 0, tx = fx - x0;
        const b = (tausta[y0 * w + x0] * (1 - tx) + tausta[y0 * w + x0 + 1] * tx) * (1 - ty) + (tausta[(y0 + 1) * w + x0] * (1 - tx) + tausta[(y0 + 1) * w + x0 + 1] * tx) * ty;
        const p = y * W + x, v = Math.min(255, (g[p] / Math.max(30, b)) * 255);
        g[p] = v; hist[v | 0]++;
      }
    }
    let lo = 0, s = 0;
    for (; lo < 200; lo++) { s += hist[lo]; if (s > n * 0.005) break; }
    const valk = 238;
    const lut = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v++) { const t = Math.min(1, Math.max(0, (v - lo) / (valk - lo))); lut[v] = 255 * Math.pow(t, 1.6); }
    for (let i = 0, p = 0; p < n; i += 4, p++) { const v = lut[g[p] | 0]; o[i] = o[i + 1] = o[i + 2] = v; }
  }
  async function pdfiksi(canvas) {
    const jpg = await new Promise((ok) => canvas.toBlob(ok, "image/jpeg", 0.88));
    const doc = await PDFLib.PDFDocument.create();
    const img = await doc.embedJpg(await jpg.arrayBuffer());
    // Sivun koko A3:n mittakaavassa (pidempi sivu 1191 pt), jotta merkintöjen viivat ovat sopivan paksuja
    const s = 1191 / Math.max(canvas.width, canvas.height), w = canvas.width * s, h = canvas.height * s;
    const page = doc.addPage([w, h]);
    page.drawImage(img, { x: 0, y: 0, width: w, height: h });
    doc.setTitle("Pohjakuva (valokuvasta)");
    return new Blob([await doc.save()], { type: "application/pdf" });
  }

  /* Rajausnäkymä */
  function rajaa(alku) {
    return new Promise((valmis) => {
      let c = alku, tehosta = true;
      let q = null;   // kulmat lähdekuvan pikseleissä
      const oletusKulmat = () => { const ix = c.width * 0.04, iy = c.height * 0.04; return [[ix, iy], [c.width - ix, iy], [c.width - ix, c.height - iy], [ix, c.height - iy]]; };
      q = oletusKulmat();
      const ov = document.createElement("div");
      ov.className = "kl-rajaus";
      ov.innerHTML = '<div class="kl-rajaus-top"><button type="button" data-a="pois" aria-label="Peruuta">✕</button><b>Rajaa pohjakuva</b><button type="button" class="kl-rajaus-ok" data-a="ok">Valmis</button></div>' +
        '<div class="kl-rajaus-ohje">Vedä kulmat pohjakuvan kulmiin. Vinosta otettu kuva suoristuu samalla.</div>' +
        '<div class="kl-rajaus-alue"><canvas></canvas><svg><polygon></polygon></svg></div>' +
        '<div class="kl-rajaus-ala"><button type="button" data-a="vas" aria-label="Käännä vastapäivään">↺</button><button type="button" data-a="oik" aria-label="Käännä myötäpäivään">↻</button>' +
        '<button type="button" data-a="koko">Koko kuva</button><label class="kl-rajaus-teh"><input type="checkbox" data-a="teh" checked> Tehosta</label></div>';
      document.body.appendChild(ov);
      const alue = ov.querySelector(".kl-rajaus-alue"), cv = ov.querySelector("canvas"), svg = ov.querySelector("svg"), poly = ov.querySelector("polygon");
      const kahvat = [0, 1, 2, 3].map((i) => { const k = document.createElement("div"); k.className = "kl-rajaus-kahva"; k.dataset.i = i; alue.appendChild(k); return k; });
      let sk = 1, ox = 0, oy = 0;   // näyttömittakaava ja siirtymä alueessa
      function piirra() {
        const aw = alue.clientWidth - 32, ah = alue.clientHeight - 32;
        sk = Math.min(aw / c.width, ah / c.height);
        const w = Math.round(c.width * sk), h = Math.round(c.height * sk);
        ox = Math.round((alue.clientWidth - w) / 2); oy = Math.round((alue.clientHeight - h) / 2);
        cv.width = w; cv.height = h; cv.style.left = ox + "px"; cv.style.top = oy + "px";
        cv.getContext("2d").drawImage(c, 0, 0, w, h);
        svg.setAttribute("width", alue.clientWidth); svg.setAttribute("height", alue.clientHeight);
        paivita();
      }
      function paivita() {
        poly.setAttribute("points", q.map((p) => (ox + p[0] * sk) + "," + (oy + p[1] * sk)).join(" "));
        kahvat.forEach((k, i) => { k.style.left = (ox + q[i][0] * sk) + "px"; k.style.top = (oy + q[i][1] * sk) + "px"; });
      }
      let veto = null;
      alue.addEventListener("pointerdown", (e) => {
        const r = alue.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
        // lähin kulma (kosketus voi osua vähän ohi)
        let best = -1, bd = 1e9;
        q.forEach((p, i) => { const d = Math.hypot(ox + p[0] * sk - px, oy + p[1] * sk - py); if (d < bd) { bd = d; best = i; } });
        if (bd > 60) return;
        veto = { i: best, id: e.pointerId }; alue.setPointerCapture(e.pointerId); kahvat[best].classList.add("on"); e.preventDefault();
      });
      alue.addEventListener("pointermove", (e) => {
        if (!veto || e.pointerId !== veto.id) return;
        const r = alue.getBoundingClientRect();
        q[veto.i] = [Math.max(0, Math.min(c.width, (e.clientX - r.left - ox) / sk)), Math.max(0, Math.min(c.height, (e.clientY - r.top - oy) / sk))];
        paivita();
      });
      const loppu = () => { if (veto) kahvat[veto.i].classList.remove("on"); veto = null; };
      alue.addEventListener("pointerup", loppu); alue.addEventListener("pointercancel", loppu);
      const sulje = (tulos) => { window.removeEventListener("resize", piirra); ov.remove(); valmis(tulos); };
      ov.querySelector('[data-a="pois"]').onclick = () => sulje(null);
      ov.querySelector('[data-a="koko"]').onclick = () => { q = [[0, 0], [c.width, 0], [c.width, c.height], [0, c.height]]; paivita(); };
      const kierra = (aste) => {
        const w0 = c.width, h0 = c.height;
        c = kaanna(c, aste);
        q = q.map(([x, y]) => (aste === 90 ? [h0 - y, x] : [y, w0 - x]));
        // kulmien järjestys pysyy: vasen ylä ensin
        q = aste === 90 ? [q[3], q[0], q[1], q[2]] : [q[1], q[2], q[3], q[0]];
        piirra();
      };
      ov.querySelector('[data-a="vas"]').onclick = () => kierra(270);
      ov.querySelector('[data-a="oik"]').onclick = () => kierra(90);
      ov.querySelector('[data-a="teh"]').onchange = (e) => { tehosta = e.target.checked; };
      ov.querySelector('[data-a="ok"]').onclick = async (e) => {
        const b = e.currentTarget; b.disabled = true; b.textContent = "Käsitellään…";
        await new Promise((r) => setTimeout(r, 30));
        try { sulje(suorista(c, q.map((p) => p.slice()), tehosta)); }
        catch (err) { console.error(err); b.disabled = false; b.textContent = "Valmis"; toast("Käsittely ei onnistunut: " + (err.message || err)); }
      };
      window.addEventListener("resize", piirra);
      requestAnimationFrame(piirra);
    });
  }

  async function kuvasta(file) {
    if (!file) return false;
    if (/pdf$/i.test(file.type) || /\.pdf$/i.test(file.name || "")) { await saveFloorPlan(file.type === "application/pdf" ? file : new Blob([file], { type: "application/pdf" })); render(); return true; }
    if (!window.PDFLib) { toast("PDF-kirjasto puuttuu"); return false; }
    let c;
    try { c = await lataa(file); } catch (err) { toast(err.message || "Kuvaa ei voitu avata"); return false; }
    const tulos = await rajaa(c);
    if (!tulos) return false;
    toast("Tallennetaan pohjakuvaa…");
    const pdf = await pdfiksi(tulos);
    await saveFloorPlan(pdf);
    if (window.KLZoom) KLZoom.unohda();
    render();
    toast("Pohjakuva tallennettu. Voit merkitä kirjausten kohdat siihen.");
    return true;
  }
  /* Painikkeet: Ota kuva (kamera) ja Valitse kuva tai PDF */
  function napit() {
    const d = document.createElement("div");
    d.className = "kl-pk-kuvasta";
    d.innerHTML = '<label class="btn btn-primary"><span>📷 Ota kuva pohjakuvasta</span><input type="file" accept="image/*" capture="environment" hidden></label>' +
      '<label class="btn btn-outline"><span>🖼 Valitse kuva tai PDF</span><input type="file" accept="image/*,application/pdf,.pdf" hidden></label>';
    d.querySelectorAll("input").forEach((i) => i.onchange = async () => { const f = i.files && i.files[0]; i.value = ""; if (f) await kuvasta(f); });
    return d;
  }
  window.KLPohjaKuvasta = { kuvasta, napit, rajaa, suorista, homografia };
})();
