/* =========================================================================
   kl-lampo.js – lämpökuvauksen LK-merkinnät pohjakuvaan (K6, Kirjurista)

   Lämpökuvat otetaan lämpökameralla. Kenttälomakkeeseen merkitään, mistä kuva
   otettiin ja mihin suuntaan: napautus 1 = kohta, napautus 2 = kuvaussuunta
   (LK1, LK2 …). Kuvausolosuhteet kirjataan kerran.
   Samasta kohdasta voi ottaa useamman kuvan (ryhmä, Kirjurin K3.17): kohta yhteinen,
   jokaisella kuvalla oma numero, nuoli ja lämpökameran kuvan nimi.
   Tallennus: project.kl.lampo = { pisteet: [{id,nro,ryhma,sivu,x,y,suunta,tilaId,kamera,huomio}], olot }
   ========================================================================= */
(function () {
  "use strict";
  const T = () => window.KLT;
  const esc = (s) => escapeHtml(s == null ? "" : String(s));
  let odottaaSuuntaa = null;   // LK-merkintä, jolle odotetaan suuntaa
  let sivu = 1;
  let olotAuki = null;         // käyttäjän valinta: kortti auki/kiinni (istunnon ajan); null = automaattinen
  const OLOT = [["sisa", "Sisä", "°C"], ["ulko", "Ulko", "°C"], ["paine", "Paine-ero", "Pa"], ["rh", "RH", "%"]];

  /* Samasta kohdasta otetut kuvat ovat yksi ryhmä (Kirjurin K3.17): sama kohta, jokaisella kuvalla oma nuoli */
  const ryhmaAvain = (p) => p.ryhma || p.id;
  function ryhmat(pisteet) {
    const m = new Map();
    pisteet.forEach((p) => { const k = ryhmaAvain(p); if (!m.has(k)) m.set(k, []); m.get(k).push(p); });
    m.forEach((v) => v.sort((a, b) => a.nro - b.nro));
    return m;
  }
  function ryhmaNimi(jasenet) {
    const n = jasenet.map((p) => p.nro);
    if (n.length === 1) return "LK" + n[0];
    const perakkain = n.every((x, i) => i === 0 || x === n[i - 1] + 1);
    return perakkain ? "LK" + n[0] + "–" + n[n.length - 1] : "LK" + n.join(", ");
  }
  function seuraavaNro() { return T().d().lampo.pisteet.reduce((a, p) => Math.max(a, p.nro || 0), 0) + 1; }
  function uusiSamasta(p) {
    const lp = T().d().lampo;
    const n = { id: T().uid("lk"), nro: seuraavaNro(), ryhma: ryhmaAvain(p), sivu: p.sivu, x: p.x, y: p.y, suunta: null, tilaId: p.tilaId || null, kamera: seuraavaKuva(), huomio: "" };
    lp.pisteet.push(n);
    odottaaSuuntaa = p.x != null ? n : null;
    scheduleAutosave(); render();
    toast(odottaaSuuntaa ? "LK" + n.nro + ": napauta kuvaussuunta" : "LK" + n.nro + " lisätty");
  }

  function olotKortti(lp) {
    const o = lp.olot, tyhja = !o.sisa || !o.ulko;
    const auki = olotAuki == null ? tyhja : olotAuki;   // automaattisesti kiinni, kun sisä- ja ulkolämpötila on kirjattu
    const yht = [o.sisa ? "sisä " + o.sisa + " °C" : "", o.ulko ? "ulko " + o.ulko + " °C" : "", o.paine ? o.paine + " Pa" : "", o.rh ? "RH " + o.rh + " %" : "", o.vaihe || ""].filter(Boolean).join(" · ");
    const d = el(`<details class="card kl-olot-kortti"${auki ? " open" : ""}><summary><b>Kuvausolosuhteet</b><span class="kl-olot-yht">${esc(yht || "kirjaamatta")}</span></summary>
      <div class="kl-olot">${OLOT.map(([k, l, u]) => '<label class="kl-solu"><span>' + l + " " + u + '</span><input type="text" inputmode="decimal" data-o="' + k + '" value="' + esc(o[k] || "") + '"></label>').join("")}</div>
      <div class="kl-vaihe">${["Normaali käyttötilanne", "Alipaineistettuna"].map((v) => '<button type="button" class="chip" data-vaihe="' + v + '" aria-checked="' + (o.vaihe === v) + '">' + v + "</button>").join("")}</div></details>`);
    d.querySelector("summary").addEventListener("click", () => setTimeout(() => { olotAuki = d.open; }, 0));
    d.querySelectorAll("[data-o]").forEach((i) => i.oninput = () => { o[i.dataset.o] = i.value.replace(",", "."); scheduleAutosave(); });
    d.querySelectorAll("[data-vaihe]").forEach((b) => b.onclick = () => { o.vaihe = o.vaihe === b.dataset.vaihe ? "" : b.dataset.vaihe; d.querySelectorAll("[data-vaihe]").forEach((x) => x.setAttribute("aria-checked", String(x.dataset.vaihe === o.vaihe))); scheduleAutosave(); });
    return d;
  }

  function nakyma(app, footer, title) {
    const lp = T().d().lampo;
    title.textContent = "Lämpökuvaus";
    topBack = { fn: () => { odottaaSuuntaa = null; view = "project"; render(); }, label: "Takaisin kohteeseen" };
    app.appendChild(olotKortti(lp));
    const seur = seuraavaNro();
    const viimeisin = lp.pisteet.filter((p) => p.x != null).sort((a, b) => b.nro - a.nro)[0];
    if (floorPlanBlob) {
      const ohje = odottaaSuuntaa
        ? "Napauta kuvaussuunta: <b>LK" + odottaaSuuntaa.nro + "</b>"
        : "Napauta kohta, josta kuvaat: <b>LK" + seur + "</b>";
      const c = el(`<div class="card kl-lampo-pk"><div class="kl-lk-ohje"><span>${ohje}</span>${odottaaSuuntaa ? '<button type="button" class="btn btn-ghost btn-sm" data-ohita>Ohita suunta</button>' : viimeisin ? '<button type="button" class="btn btn-outline btn-sm" data-sama>＋ Samasta kohdasta kuin LK' + viimeisin.nro + "</button>" : ""}</div>
        <div class="kl-sivut"></div><div class="kl-pk-host"></div></div>`);
      app.appendChild(c);
      const lisa = (s) => merkitHtml(s, odottaaSuuntaa);
      const host = c.querySelector(".kl-pk-host");
      KLNakymat.piirraPohja(host, { sivu, pinnit: false, lisa, zoom: "lampo", korkeus: Math.max(280, Math.round(window.innerHeight * 0.6)),
        lk: (avain) => avaaRyhma(ryhmat(lp.pisteet).get(avain) || []),
        klik: (p) => {
          if (odottaaSuuntaa) {
            const q = odottaaSuuntaa, cv = host.querySelector("canvas"), kerroin = cv ? cv.clientHeight / cv.clientWidth : 1;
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
      const sa = c.querySelector("[data-sama]"); if (sa) sa.onclick = () => uusiSamasta(viimeisin);
    } else {
      const b = el('<button type="button" class="btn btn-outline btn-block" style="margin-bottom:12px">＋ LK' + seur + " (ilman pohjakuvaa)</button>");
      b.onclick = () => { lp.pisteet.push({ id: T().uid("lk"), nro: seur, sivu: null, x: null, y: null, suunta: null, tilaId: null, kamera: seuraavaKuva(), huomio: "" }); scheduleAutosave(); render(); };
      app.appendChild(b);
    }
    if (lp.pisteet.length) {
      const l = el(`<div class="card"><h2>LK-merkinnät <span class="badge">${lp.pisteet.length}</span></h2></div>`);
      const nimet = new Map(); ryhmat(lp.pisteet).forEach((j) => j.forEach((p) => nimet.set(p.id, j[0])));
      lp.pisteet.slice().sort((a, b) => a.nro - b.nro).forEach((p) => {
        const t = T().tila(p.tilaId), eka = nimet.get(p.id);
        const r = el(`<div class="kl-lk-rivi"><b>LK${p.nro}</b><span class="grow">${esc([eka && eka !== p ? "sama kohta kuin LK" + eka.nro : "", t ? T().tilaNimi(t) : "", p.suunta != null ? "suunta " + Math.round(p.suunta) + "°" : "", p.kamera ? "kuva " + p.kamera : ""].filter(Boolean).join(" · ") || "–")}</span><button type="button" class="btn btn-sm btn-outline">Muokkaa</button></div>`);
        r.querySelector("button").onclick = () => muokkaa(p);
        l.appendChild(r);
      });
      app.appendChild(l);
    }
  }
  function avaaRyhma(jasenet) {
    if (!jasenet.length) return;
    if (jasenet.length === 1) { muokkaa(jasenet[0]); return; }
    AppUI.sheet(ryhmaNimi(jasenet) + " · sama kohta", jasenet.map((p) => ({
      label: "LK" + p.nro + (p.kamera ? " · " + p.kamera : "") + (p.suunta == null ? " · suunta puuttuu" : ""), icon: "🌡", onSelect: () => muokkaa(p)
    })).concat([{ label: "Uusi kuva samasta kohdasta", icon: "＋", onSelect: () => uusiSamasta(jasenet[0]) }]));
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
      '<button type="button" class="btn btn-outline btn-block" data-uusi style="margin-top:10px">＋ Uusi kuva samasta kohdasta</button>' +
      '<div class="footer-row" style="margin-top:8px"><button type="button" class="btn btn-danger" data-p>Poista</button><button type="button" class="btn btn-outline" data-s>Uusi suunta</button><button type="button" class="btn btn-primary" data-o>OK</button></div></div>';
    document.body.appendChild(ov);
    const tallennaKentat = () => {
      p.kamera = ov.querySelector("[data-k]").value.trim(); p.huomio = ov.querySelector("[data-h]").value.trim();
      const tt = T().tilaTekstista(ov.querySelector("[data-t]").value, true); p.tilaId = tt ? tt.id : null;
      // Sama kohta: tila koskee koko ryhmää
      lp.pisteet.forEach((x) => { if (x !== p && ryhmaAvain(x) === ryhmaAvain(p)) x.tilaId = p.tilaId; });
    };
    ov.querySelector("[data-o]").onclick = () => { tallennaKentat(); ov.remove(); scheduleAutosave(); render(); };
    ov.querySelector("[data-s]").onclick = () => { ov.remove(); odottaaSuuntaa = p; render(); };
    ov.querySelector("[data-uusi]").onclick = () => { tallennaKentat(); ov.remove(); uusiSamasta(p); };
    ov.querySelector("[data-p]").onclick = async () => { ov.remove(); if (await AppUI.confirm({ title: "Poistetaanko LK" + p.nro + "?", text: "Merkintä poistetaan pohjakuvasta.", ok: "Poista", cancel: "Peruuta", danger: true })) { lp.pisteet = lp.pisteet.filter((x) => x !== p); scheduleAutosave(); render(); } };
  }
  /* LK-merkit nuolineen pohjakuvaan (lämpökuvausnäkymä ja kohdesivun pohjakuva) */
  function merkitHtml(s, odottaa) {
    let html = "";
    ryhmat(T().d().lampo.pisteet.filter((p) => (p.sivu || 1) === s && p.x != null)).forEach((jasenet, avain) => {
      const a = jasenet[0], monta = jasenet.length > 1;
      jasenet.forEach((p) => {
        if (p.suunta == null) return;
        html += '<span class="kl-lk-nuoli" style="left:' + (a.x * 100) + "%;top:" + (a.y * 100) + "%;--a:" + (p.suunta - 90).toFixed(1) + 'deg">' + (monta ? '<i style="--a:' + (p.suunta - 90).toFixed(1) + 'deg">' + p.nro + "</i>" : "") + "</span>";
      });
      html += '<button type="button" class="kl-lk' + (odottaa && jasenet.includes(odottaa) ? " kl-lk-odottaa" : "") + '" data-lk="' + esc(avain) + '" style="left:' + (a.x * 100) + "%;top:" + (a.y * 100) + '%">' + esc(ryhmaNimi(jasenet)) + "</button>";
    });
    return html;
  }
  window.KLLampo = { nakyma, ryhmat, ryhmaNimi, merkitHtml };
})();
