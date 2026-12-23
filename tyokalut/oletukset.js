/* Rakentaa kl-oletukset.js-tiedoston: PBM:n oletusmenetelmät (tyokalut/pbm-menetelmat.json),
   sovelluksen mukana tulevat ohjeet (ohjeet/*.pdf) ja vanhojen oletusmenetelmien sormenjäljet.
   Ajo: node tyokalut/oletukset.js */
const fs = require("fs"), path = require("path");
const J = path.join(__dirname, ".."), html = fs.readFileSync(path.join(J, "kenttalomake.html"), "utf8");
const tiedostoNimi = (n) => String(n || "ohje.pdf").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9._-]+/g, "_").replace(/_+/g, "_").replace(/^_|_(?=\.pdf$)/g, "");
const sj = (m) => JSON.stringify({ id: m.id, name: m.name, short: m.short, fields: m.fields });
const hash = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };

// Vanhat oletukset (2.0–2.8.2) talteen sormenjälkinä; tiedosto pitää ajaa kerran ennen kuin vanha lista poistetaan
const vanhaTied = path.join(__dirname, "vanhat-oletukset.json");
let vanhat = fs.existsSync(vanhaTied) ? JSON.parse(fs.readFileSync(vanhaTied, "utf8")) : null;
if (!vanhat) {
  const a = html.indexOf("const DEFAULT_METHODS=["), b = html.indexOf("\n];", a);
  const D = eval(html.slice(a + "const DEFAULT_METHODS=".length, b + 2));
  vanhat = {}; D.forEach((m) => { vanhat[m.id] = hash(sj(m)); });
  fs.writeFileSync(vanhaTied, JSON.stringify(vanhat, null, 1));
}

const src = JSON.parse(fs.readFileSync(path.join(__dirname, "pbm-menetelmat.json"), "utf8"));
const methods = src.methods;
const ohjeet = [];
const korjaa = { pintakosteus: { name: "Pintakosteuskartoitus", short: "Pintakosteuskartoitus" } };
methods.forEach((m) => {
  Object.assign(m, korjaa[m.id] || {});
  const g = (o) => { if (o && o.guide && o.guide.path) { o.guide = { name: o.guide.name, path: "ohjeet/" + tiedostoNimi(o.guide.name), size: o.guide.size }; ohjeet.push(o.guide); } };
  g(m); (m.fields || []).forEach(g);
});
const saatavilla = fs.readdirSync(path.join(J, "ohjeet")).filter((f) => /\.pdf$/i.test(f));
const out = `/* Kenttälomakkeen oletusmenetelmät (PBM), luotu ${new Date().toISOString().slice(0, 10)} työkalulla tyokalut/oletukset.js. Älä muokkaa käsin. */
window.KL_OLETUSMENETELMAT = ${JSON.stringify(methods)};
/* ohjeet/-kansiossa sovelluksen mukana olevat ohje-PDF:t */
window.KL_OHJEET = ${JSON.stringify(saatavilla)};
/* Aiempien versioiden muokkaamattomien oletusmenetelmien sormenjäljet (päivitys laitteilla, joilla on vanha lista) */
window.KL_VANHAT_OLETUKSET = ${JSON.stringify(vanhat)};
`;
fs.writeFileSync(path.join(J, "kl-oletukset.js"), out);
const tarv = Array.from(new Set(ohjeet.map((g) => g.path.slice(7) + "  ←  " + g.name)));
fs.writeFileSync(path.join(J, "ohjeet", "LUEMINUT.txt"), "Menetelmien ohje-PDF:t sovelluksen mukana. Tiedostonimet (vasemmalla) ja alkuperäiset nimet:\n\n" + tarv.join("\n") + "\n\nKun tiedostot on lisätty, aja: node tyokalut/oletukset.js\n");
console.log(methods.length, "menetelmää,", tarv.length, "ohjetta, saatavilla", saatavilla.length);
console.log(tarv.join("\n"));
