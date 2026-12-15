/* =============================================================================
   AUTH-GATE.JS – paikallinen tallennus ilman kirjautumista (K6, 15.12.2026)

   Supabase on poistettu. Tämä tiedosto tarjoaa saman rajapinnan
   (window.__supabaseClient: from(), storage, auth), mutta tiedot tallentuvat
   vain tämän laitteen selaimeen (IndexedDB). Näin lomake-editori, omat
   lomakepohjat, käyttäjät, kenttäohjeet ja lomakkeiden luonnokset toimivat
   kuten ennen, ilman kirjautumista ja ilman verkkoa.

   SharePoint otetaan myöhemmin käyttöön tässä samassa kohdassa: rajapinta
   pysyy samana, ja vain tallennuspaikka vaihtuu.

   Taulut: kaikki rivit taulukohtaisesti (avain id tai onConflict-sarake).
   Tallennustila: tiedostot avaimella "<bucket>/<polku>".
   ============================================================================= */
(function () {
  "use strict";
  const DB_NAME = "pbm-paikallinen", DB_VERSION = 1;
  const USER = { id: "laite", email: "tama.laite@paikallinen", user_metadata: {} };
  const SESSION = { user: USER, access_token: "paikallinen" };
  let dbP = null;
  function db() {
    if (dbP) return dbP;
    dbP = new Promise((res, rej) => {
      const r = indexedDB.open(DB_NAME, DB_VERSION);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains("rivit")) d.createObjectStore("rivit");
        if (!d.objectStoreNames.contains("tiedostot")) d.createObjectStore("tiedostot");
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbP;
  }
  function tx(store, mode, fn) {
    return db().then((d) => new Promise((res, rej) => {
      const t = d.transaction(store, mode), s = t.objectStore(store);
      let out;
      Promise.resolve(fn(s)).then((v) => { out = v; });
      t.oncomplete = () => res(out);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    }));
  }
  const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const lueTaulu = (taulu) => tx("rivit", "readonly", (s) => req(s.get(taulu))).then((v) => Array.isArray(v) ? v : []);
  const kirjoitaTaulu = (taulu, rivit) => tx("rivit", "readwrite", (s) => req(s.put(rivit, taulu)));
  const uid = () => (crypto && crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now() + "-" + Math.random().toString(36).slice(2, 10));
  const kopio = (o) => JSON.parse(JSON.stringify(o));

  /* ---------- Kysely (from) ---------- */
  function Kysely(taulu) {
    this.taulu = taulu; this.toiminto = "select"; this.suodattimet = []; this.jarjestys = null; this.raja = null;
    this.yksi = null; this.arvo = null; this.optiot = {}; this.palauta = false;
  }
  Kysely.prototype.select = function () { if (this.toiminto === "select") this.toiminto = "select"; else this.palauta = true; return this; };
  Kysely.prototype.insert = function (v) { this.toiminto = "insert"; this.arvo = v; return this; };
  Kysely.prototype.upsert = function (v, o) { this.toiminto = "upsert"; this.arvo = v; this.optiot = o || {}; return this; };
  Kysely.prototype.update = function (v) { this.toiminto = "update"; this.arvo = v; return this; };
  Kysely.prototype.delete = function () { this.toiminto = "delete"; return this; };
  Kysely.prototype.eq = function (k, v) { this.suodattimet.push((r) => r[k] === v || String(r[k]) === String(v)); return this; };
  Kysely.prototype.neq = function (k, v) { this.suodattimet.push((r) => String(r[k]) !== String(v)); return this; };
  Kysely.prototype.in = function (k, l) { const s = (l || []).map(String); this.suodattimet.push((r) => s.includes(String(r[k]))); return this; };
  Kysely.prototype.match = function (o) { Object.keys(o || {}).forEach((k) => this.eq(k, o[k])); return this; };
  /* JSON-sisältö: { meta: { legacySlug: "x" } } sisältyy riviin (kuten PostgREST cs) */
  const sisaltaa = (a, b) => {
    if (b == null || typeof b !== "object") return a === b || String(a) === String(b);
    if (Array.isArray(b)) return Array.isArray(a) && b.every((x) => a.some((y) => sisaltaa(y, x)));
    return a != null && typeof a === "object" && Object.keys(b).every((k) => sisaltaa(a[k], b[k]));
  };
  const jsonArvo = (r, k) => { let v = r[k]; if (typeof v === "string") { try { v = JSON.parse(v); } catch (e) { /* teksti */ } } return v; };
  Kysely.prototype.contains = function (k, o) { this.suodattimet.push((r) => sisaltaa(jsonArvo(r, k), o)); return this; };
  const kuvio = (p) => new RegExp("^" + String(p).replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".") + "$", "i");
  Kysely.prototype.ilike = function (k, p) { const re = kuvio(p); this.suodattimet.push((r) => re.test(String(r[k] == null ? "" : r[k]))); return this; };
  Kysely.prototype.like = Kysely.prototype.ilike;
  Kysely.prototype.gt = function (k, v) { this.suodattimet.push((r) => r[k] != null && r[k] > v); return this; };
  Kysely.prototype.gte = function (k, v) { this.suodattimet.push((r) => r[k] != null && r[k] >= v); return this; };
  Kysely.prototype.lt = function (k, v) { this.suodattimet.push((r) => r[k] != null && r[k] < v); return this; };
  Kysely.prototype.lte = function (k, v) { this.suodattimet.push((r) => r[k] != null && r[k] <= v); return this; };
  Kysely.prototype.not = function (k, op, v) { if (op === "is") this.suodattimet.push((r) => (r[k] == null ? null : r[k]) !== v); else if (op === "eq") this.neq(k, v); return this; };
  Kysely.prototype.range = function (a, b) { this.alku = a; this.raja = b - a + 1; return this; };
  Kysely.prototype.is = function (k, v) { this.suodattimet.push((r) => (r[k] == null ? null : r[k]) === v); return this; };
  Kysely.prototype.order = function (k, o) { this.jarjestys = { k, nouseva: !o || o.ascending !== false }; return this; };
  Kysely.prototype.limit = function (n) { this.raja = n; return this; };
  Kysely.prototype.single = function () { this.yksi = "single"; return this; };
  Kysely.prototype.maybeSingle = function () { this.yksi = "maybe"; return this; };
  Kysely.prototype.then = function (ok, virhe) { return this.suorita().then(ok, virhe); };
  Kysely.prototype.catch = function (virhe) { return this.suorita().catch(virhe); };
  Kysely.prototype.suorita = async function () {
    try {
      const rivit = await lueTaulu(this.taulu);
      const osuu = (r) => this.suodattimet.every((f) => f(r));
      const nyt = new Date().toISOString();
      let data = null;
      if (this.toiminto === "select") {
        data = rivit.filter(osuu);
        if (this.jarjestys) { const { k, nouseva } = this.jarjestys; data.sort((a, b) => (String(a[k] == null ? "" : a[k]) < String(b[k] == null ? "" : b[k]) ? -1 : 1) * (nouseva ? 1 : -1)); }
        if (this.raja != null || this.alku) data = data.slice(this.alku || 0, this.raja != null ? (this.alku || 0) + this.raja : undefined);
      } else if (this.toiminto === "insert" || this.toiminto === "upsert") {
        const avain = (this.optiot.onConflict || "id").split(",")[0].trim();
        const uudet = (Array.isArray(this.arvo) ? this.arvo : [this.arvo]).map((r) => {
          const x = Object.assign({}, r);
          if (avain === "id" && !x.id) x.id = uid();
          if (avain === "user_id" && !x.user_id) x.user_id = USER.id;
          if (!("user_id" in x) && ["custom_methods", "app_users", "submissions", "forms", "doc_styles"].includes(this.taulu)) x.user_id = USER.id;
          return x;
        });
        data = [];
        for (const u of uudet) {
          const i = rivit.findIndex((r) => r[avain] != null && String(r[avain]) === String(u[avain]));
          if (i >= 0 && this.toiminto === "upsert") { rivit[i] = Object.assign({}, rivit[i], u, { updated_at: u.updated_at || nyt }); data.push(rivit[i]); }
          else if (i >= 0) throw { code: "23505", message: "duplicate key" };
          else { const n = Object.assign({ created_at: nyt, updated_at: nyt }, u); rivit.push(n); data.push(n); }
        }
        await kirjoitaTaulu(this.taulu, rivit);
      } else if (this.toiminto === "update") {
        data = [];
        rivit.forEach((r, i) => { if (osuu(r)) { rivit[i] = Object.assign({}, r, this.arvo, { updated_at: (this.arvo && this.arvo.updated_at) || nyt }); data.push(rivit[i]); } });
        await kirjoitaTaulu(this.taulu, rivit);
      } else if (this.toiminto === "delete") {
        data = rivit.filter(osuu);
        await kirjoitaTaulu(this.taulu, rivit.filter((r) => !osuu(r)));
      }
      data = kopio(data || []);
      if (this.yksi) {
        if (data.length > 1 && this.yksi === "single") return { data: null, error: { code: "PGRST116", message: "Useita rivejä" } };
        if (!data.length) return this.yksi === "single" ? { data: null, error: { code: "PGRST116", message: "Riviä ei löytynyt" } } : { data: null, error: null };
        return { data: data[0], error: null };
      }
      return { data, error: null };
    } catch (e) {
      return { data: null, error: { code: e.code || "LOCAL", message: e.message || String(e) } };
    }
  };

  /* ---------- Tallennustila (storage) ---------- */
  function Sailio(nimi) { this.nimi = nimi; }
  Sailio.prototype.upload = async function (polku, blob, o) {
    try {
      const k = this.nimi + "/" + polku;
      if (!(o && o.upsert)) { const ole = await tx("tiedostot", "readonly", (s) => req(s.get(k))); if (ole) return { data: null, error: { message: "The resource already exists", statusCode: "409" } }; }
      await tx("tiedostot", "readwrite", (s) => req(s.put(blob, k)));
      return { data: { path: polku, Key: k }, error: null };
    } catch (e) { return { data: null, error: { message: e.message || String(e) } }; }
  };
  Sailio.prototype.download = async function (polku) {
    try {
      const b = await tx("tiedostot", "readonly", (s) => req(s.get(this.nimi + "/" + polku)));
      return b ? { data: b, error: null } : { data: null, error: { message: "Tiedostoa ei löytynyt tältä laitteelta", statusCode: "404" } };
    } catch (e) { return { data: null, error: { message: e.message || String(e) } }; }
  };
  Sailio.prototype.remove = async function (polut) {
    try {
      await tx("tiedostot", "readwrite", (s) => Promise.all((polut || []).map((p) => req(s.delete(this.nimi + "/" + p)))));
      return { data: (polut || []).map((p) => ({ name: p })), error: null };
    } catch (e) { return { data: null, error: { message: e.message || String(e) } }; }
  };
  Sailio.prototype.list = async function (etuliite) {
    try {
      const alku = this.nimi + "/" + (etuliite ? String(etuliite).replace(/\/$/, "") + "/" : "");
      const avaimet = await tx("tiedostot", "readonly", (s) => req(s.getAllKeys()));
      const nimet = new Set();
      avaimet.filter((k) => String(k).startsWith(alku)).forEach((k) => nimet.add(String(k).slice(alku.length).split("/")[0]));
      return { data: Array.from(nimet).map((name) => ({ name, id: name })), error: null };
    } catch (e) { return { data: null, error: { message: e.message || String(e) } }; }
  };
  Sailio.prototype.getPublicUrl = function () { return { data: { publicUrl: "" } }; };
  Sailio.prototype.createSignedUrl = async function (polku) {
    const r = await this.download(polku);
    return r.data ? { data: { signedUrl: URL.createObjectURL(r.data) }, error: null } : { data: null, error: r.error };
  };

  const kuuntelijat = [];
  const client = {
    paikallinen: true,
    from: (taulu) => new Kysely(taulu),
    storage: { from: (nimi) => new Sailio(nimi) },
    auth: {
      getSession: async () => ({ data: { session: SESSION }, error: null }),
      getUser: async () => ({ data: { user: USER }, error: null }),
      signOut: async () => ({ error: null }),
      signInWithPassword: async () => ({ data: { session: SESSION, user: USER }, error: null }),
      onAuthStateChange: (cb) => { kuuntelijat.push(cb); setTimeout(() => { try { cb("SIGNED_IN", SESSION); } catch (e) { /* ohita */ } }, 0); return { data: { subscription: { unsubscribe() {} } } }; },
      resetPasswordForEmail: async () => ({ error: null }),
      updateUser: async () => ({ data: { user: USER }, error: null })
    },
    rpc: async () => ({ data: null, error: null })
  };
  window.__supabaseClient = client;
  window.__logoutConfirmText = () => "";
  window.PaikallinenTallennus = { db, lueTaulu, kirjoitaTaulu, USER };
  try { document.documentElement.style.visibility = "visible"; } catch (e) { /* ohita */ }
  // Latausruutu pois (kenttälomake poistaa omansa itse, kun tiedot on luettu)
  const pois = () => { if (window.KL_PAIKALLINEN) return; const sp = document.getElementById("bootSplash"); if (sp) sp.remove(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pois, { once: true }); else pois();
})();
