/* =========================================================================
   kl-lampo.js – lämpökuvauksen LK-merkinnät pohjakuvaan (K6, Kirjurista)

   Lämpökuvat otetaan lämpökameralla. Kenttälomakkeeseen merkitään, mistä kuva
   otettiin ja mihin suuntaan: napautus 1 = kohta, napautus 2 = kuvaussuunta
   (LK1, LK2 …). Kuvausolosuhteet kirjataan kerran.
   Tallennus: project.kl.lampo = { pisteet: [{id,nro,sivu,x,y,suunta,tilaId,kamera,huomio}], olot }
   ========================================================================= */
(function () {
  "use strict";
  const T = () => window.KLT;
  const esc = (s) => escapeHtml(s == null ? "" : String(s));
  let odottaaSuuntaa = null;   // LK-merkintä, jolle odotetaan suuntaa
  let sivu = 1;
  const OLOT = [["sisa", "Sisälämpötila", "°C"], ["ulko", "Ulkolämpötila", "°C"], ["paine", "Painesuhde", "Pa"], ["rh", "Sisäilman RH", "%"]];

  function nakyma(app, footer, title) {
    const lp = T().d().lampo;
    title.textContent = "Lämpökuvaus";
    topBack = { fn: () => { odottaaSuuntaa = null; view = "project"; render(); }, label: "Takaisin kohteeseen" };
    const ol = el(`<div class="card"><h2>Kuvausolosuhteet</h2><div class="kl-olot">${OLOT.map(([k, l, u]) => '<label class="kl-solu"><span>' + l + " (" + u + ')</span><input type="text" inputmode="decimal" data-o="' + k + '" value="' + esc(lp.olot[k] || "") + '"></label>').join("")}</div>
      <div class="chip-group" style="margin-top:8px">${["Normaali käyttötilanne", "Alipaineistettuna"].map((v) => '<button type="button" class="chip" data-vaihe="' + v + '" aria-checked="' + (lp.olot.vaihe === v) + '">' + v + "</button>").join("")}</div></div>`);
    ol.querySelectorAll("[data-o]").forEach((i) => i.oninput = () => { lp.olot[i.dataset.o] = i.value.replace(",", "."); scheduleAutosave(); });
    ol.querySelectorAll("[data-vaihe]").forEach((b) => b.onclick = () => { lp.olot.vaihe = lp.olot.vaihe === b.dataset.vaihe ? "" : b.dataset.vaihe; ol.querySelectorAll("[data-vaihe]").forEach((x) => x.setAttribute("aria-checked", String(x.dataset.vaihe === lp.olot.vaihe))); scheduleAutosave(); });
    app.appendChild(ol);
    const seur = lp.pisteet.reduce((a, p) => Math.max(a, p.nro || 0), 0) + 1;
    if (floorPlanBlob) {
      const c = el(`<div class="card"><h2>LK-merkinnät pohjakuvaan</h2><div class="kl-lk-ohje">${odottaaSuuntaa ? "Napauta kuvaussuunta merkinnälle <b>LK" + odottaaSuuntaa.nro + "</b> (tai ohita)" : "Napauta kohta, josta kuvaat: <b>LK" + seur + "</b>"}</div>
        <div class="kl-sivut"></div><div class="kl-pk-host"></div>${odottaaSuuntaa ? '<button type="button" class="btn btn-ghost btn-sm" data-ohita>Ohita suunta</button>' : ""}</div>`);
      app.appendChild(c);
      const lisa = (s) => lp.pisteet.filter((p) => (p.sivu || 1) === s).map((p) => {
        const nuoli = p.suunta != null ? '<span class="kl-lk-nuoli" style="left:' + (p.x * 100) + "%;top:" + (p.y * 100) + "%;transform:rotate(" + (p.suunta - 90) + 'deg)"></span>' : "";
        return nuoli + '<button type="button" class="kl-lk" data-lk="' + p.id + '" style="left:' + (p.x * 100) + "%;top:" + (p.y * 100) + '%">LK' + p.nro + "</button>";
      }).join("");
      const host = c.querySelector(".kl-pk-host");
      KLNakymat.piirraPohja(host, { sivu, pinnit: false, lisa, zoom: "lampo", lk: (id) => muokkaa(lp.pisteet.find((p) => p.id === id)), klik: (p) => {
        if (odottaaSuuntaa) {
          const q = odottaaSuuntaa; const kerroin = host.querySelector("canvas") ? host.querySelector("canvas").clientHeight / host.querySelector("canvas").clientWidth : 1;
          q.suunta = ((Math.atan2((p.y - q.y) * kerroin, p.x - q.x) * 180 / Math.PI) + 90 + 360) % 360;
          odottaaSuuntaa = null; scheduleAutosave(); render(); return;
        }
        const n = { id: T().uid("lk"), nro: seur, sivu: p.sivu, x: p.x, y: p.y, suunta: null, tilaId: p.tila ? p.tila.id : null, kamera: seuraavaKuva(), huomio: "" };
        lp.pisteet.push(n); odottaaSuuntaa = n; scheduleAutosave(); render();
      } }).then((res) => {
        if (res && res.numPages > 1) {
          const sv = c.querySelector(".kl-sivut");
          sv.innerHTML = Array.from({ length: res.numPages }, (_, i) => '<button type="button" class="kl-sivu" aria-pressed="' + (i + 1 === res.pageNum) + '" data-s="' + (i + 1) + '">' + esc(KLNakymat.sivunNimi(i + 1)) + "</button>").join("");
          sv.querySelectorAll("[data-s]").forEach((b) => b.onclick = () => { sivu = +b.dataset.s; render(); });
        }
      });
      const oh = c.querySelector("[data-ohita]"); if (oh) oh.onclick = () => { odottaaSuuntaa = null; render(); };
    } else {
      const b = el('<button type="button" class="btn btn-outline btn-block" style="margin-bottom:12px">＋ LK' + seur + " (ilman pohjakuvaa)</button>");
      b.onclick = () => { lp.pisteet.push({ id: T().uid("lk"), nro: seur, sivu: null, x: null, y: null, suunta: null, tilaId: null, kamera: seuraavaKuva(), huomio: "" }); scheduleAutosave(); render(); };
      app.appendChild(b);
    }
    if (lp.pisteet.length) {
      const l = el(`<div class="card"><h2>LK-merkinnät <span class="badge">${lp.pisteet.length}</span></h2></div>`);
      lp.pisteet.slice().sort((a, b) => a.nro - b.nro).forEach((p) => {
        const t = T().tila(p.tilaId);
        const r = el(`<div class="kl-lk-rivi"><b>LK${p.nro}</b><span class="grow">${esc([t ? T().tilaNimi(t) : "", p.suunta != null ? "suunta " + Math.round(p.suunta) + "°" : "", p.kamera ? "kuva " + p.kamera : ""].filter(Boolean).join(" · ") || "–")}</span><button type="button" class="btn btn-sm btn-outline">Muokkaa</button></div>`);
        r.querySelector("button").onclick = () => muokkaa(p);
        l.appendChild(r);
      });
      app.appendChild(l);
    }
  }
  /* Lämpökameran kuvan numero juoksee edellisestä (IR_0100 → IR_0101), Kirjurin K3.16 */
  function seuraavaKuva() {
    const lp = T().d().lampo;
    for (let i = lp.pisteet.length - 1; i >= 0; i--) {
      const m = String(lp.pisteet[i].kamera || "").match(/^(.*?)(\d+)(\D*)$/);
      if (m) { const nro = String(+m[2] + 1).padStart(m[2].length, "0"); return m[1] + nro + m[3]; }
    }
    return "";
  }
  function muokkaa(p) {
    if (!p) return;
    const lp = T().d().lampo, t = T().tila(p.tilaId);
    const ov = document.createElement("div");
    ov.className = "kl-tilakysely";
    ov.innerHTML = '<div class="kl-tilakysely-l"><b>LK' + p.nro + '</b><label>Lämpökameran kuvan nimi tai numero</label><input type="text" data-k value="' + esc(p.kamera || "") + '" placeholder="esim. FLIR0123">' +
      '<label>Tila</label><input type="text" data-t list="klLkTilat" value="' + esc(t ? T().tilaNimi(t) : "") + '" autocomplete="off"><datalist id="klLkTilat">' + T().d().tilat.slice(0, 500).map((x) => '<option value="' + esc(T().tilaNimi(x)) + '">').join("") + "</datalist>" +
      '<label>Huomio</label><input type="text" data-h value="' + esc(p.huomio || "") + '">' +
      '<div class="footer-row" style="margin-top:12px"><button type="button" class="btn btn-danger" data-p>Poista</button><button type="button" class="btn btn-outline" data-s>Uusi suunta</button><button type="button" class="btn btn-primary" data-o>OK</button></div></div>';
    document.body.appendChild(ov);
    ov.querySelector("[data-o]").onclick = () => {
      p.kamera = ov.querySelector("[data-k]").value.trim(); p.huomio = ov.querySelector("[data-h]").value.trim();
      const tt = T().tilaTekstista(ov.querySelector("[data-t]").value, true); p.tilaId = tt ? tt.id : null;
      ov.remove(); scheduleAutosave(); render();
    };
    ov.querySelector("[data-s]").onclick = () => { ov.remove(); odottaaSuuntaa = p; render(); };
    ov.querySelector("[data-p]").onclick = async () => { ov.remove(); if (await AppUI.confirm({ title: "Poistetaanko LK" + p.nro + "?", text: "Merkintä poistetaan pohjakuvasta.", ok: "Poista", cancel: "Peruuta", danger: true })) { lp.pisteet = lp.pisteet.filter((x) => x !== p); scheduleAutosave(); render(); } };
  }
  window.KLLampo = { nakyma };
})();
