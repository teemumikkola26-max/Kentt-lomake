/* =========================================================================
   kl-zoom.js – pohjakuvan zoomaus ja siirto (Kirjurin zoom.js, K3.5 ja K3.18)

   - kahden sormen nipistys zoomaa, zoomattuna yhden sormen veto siirtää
   - painikkeet +, − ja koko kuva; hiiren rulla zoomaa (tietokone)
   - tilojen nimet ja kirjausten numerot pysyvät samankokoisina
   - veto tai nipistys ei ole napautus, joten kirjaus ei ala vahingossa
   - eleen jälkeen pohjakuva piirretään PDF:stä uudelleen tarkkana
   - zoomaus ja kohta säilyvät, kun näkymä piirretään uudelleen (avain)
   Käyttö: KLZoom.liita(ulkokehys, sisus, { avain, terava(z) })
   ========================================================================= */
(function () {
  "use strict";
  const MAXZ = 8;
  const muisti = new Map();

  function liita(wrap, inner, o) {
    if (!wrap || !inner) return null;
    o = o || {};
    wrap.classList.add("kl-zoom");
    inner.classList.add("kl-zinner");
    const oli = !!(o.avain && muisti.has(o.avain));
    const st = Object.assign({ z: 1, x: 0, y: 0 }, (o.avain && muisti.get(o.avain)) || {});
    const ctl = document.createElement("div");
    ctl.className = "kl-zctl";
    ctl.innerHTML = '<button type="button" data-z="in" aria-label="Lähennä">＋</button><button type="button" data-z="out" aria-label="Loitonna">−</button><button type="button" data-z="fit" aria-label="Koko kuva" hidden>⤺</button>';
    wrap.appendChild(ctl);
    let teravaAjastin = null, wcAjastin = null;

    const koko = () => {
      const r = wrap.getBoundingClientRect();
      return { ww: wrap.clientWidth, wh: wrap.clientHeight, bw: inner.offsetWidth, bh: inner.offsetHeight, ox: inner.offsetLeft, oy: inner.offsetTop, left: r.left + wrap.clientLeft, top: r.top + wrap.clientTop };
    };
    function rajaa() {
      const s = koko();
      st.z = Math.max(1, Math.min(MAXZ, st.z));
      const sovita = (pos, base, nako, off) => { const len = base * st.z; if (len <= nako) return (nako - len) / 2 - off; return Math.min(-off, Math.max(nako - len - off, pos)); };
      st.x = sovita(st.x, s.bw, s.ww, s.ox);
      st.y = sovita(st.y, s.bh, s.wh, s.oy);
      if (st.z <= 1.001) { st.x = 0; st.y = 0; }
    }
    function nayta() {
      rajaa();
      inner.style.transform = st.z > 1.001 ? "translate(" + st.x + "px," + st.y + "px) scale(" + st.z + ")" : "";
      wrap.style.setProperty("--z", st.z);
      wrap.classList.toggle("kl-zoomattu", st.z > 1.01);
      ctl.querySelector('[data-z="fit"]').hidden = st.z <= 1.01;
      if (o.avain) muisti.set(o.avain, { z: st.z, x: st.x, y: st.y });
      inner.style.willChange = "transform"; clearTimeout(wcAjastin);
      wcAjastin = setTimeout(() => { inner.style.willChange = "auto"; }, 220);
      if (o.terava) { clearTimeout(teravaAjastin); teravaAjastin = setTimeout(() => o.terava(st.z), 260); }
    }
    function zoomaaKohtaan(z2, cx, cy) {
      const s = koko(), px = cx - s.left, py = cy - s.top;
      z2 = Math.max(1, Math.min(MAXZ, z2));
      st.x = px - s.ox - (px - s.ox - st.x) * (z2 / st.z);
      st.y = py - s.oy - (py - s.oy - st.y) * (z2 / st.z);
      st.z = z2; nayta();
    }
    const keski = () => { const r = wrap.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    ctl.addEventListener("click", (e) => {
      const b = e.target.closest("[data-z]"); if (!b) return;
      e.stopPropagation(); e.preventDefault();
      const c = keski();
      if (b.dataset.z === "in") zoomaaKohtaan(st.z * 1.8, c[0], c[1]);
      else if (b.dataset.z === "out") zoomaaKohtaan(st.z / 1.8, c[0], c[1]);
      else { st.z = 1; st.x = 0; st.y = 0; nayta(); }
    });

    // Yhden sormen veto (pointer) ja hiiren nipistys
    const pts = new Map();
    let alku = null, liikkui = false, estaAsti = 0;
    const etaisyys = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    wrap.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".kl-zctl")) return;
      if (!pts.size) estaAsti = 0;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) { alku = { x: e.clientX, y: e.clientY, sx: st.x, sy: st.y }; liikkui = false; }
      if (pts.size === 2) { alku = null; liikkui = true; }
    });
    wrap.addEventListener("pointermove", (e) => {
      if (!pts.has(e.pointerId) || !alku || pts.size !== 1) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const dx = e.clientX - alku.x, dy = e.clientY - alku.y;
      if (!liikkui && Math.hypot(dx, dy) > 8) liikkui = true;
      if (liikkui && st.z > 1.01) { st.x = alku.sx + dx; st.y = alku.sy + dy; nayta(); e.preventDefault(); }
    });
    const loppu = (e) => {
      pts.delete(e.pointerId);
      if (liikkui) estaAsti = Date.now() + 400;
      if (!pts.size) alku = null;
    };
    wrap.addEventListener("pointerup", loppu);
    wrap.addEventListener("pointercancel", loppu);
    // Kahden sormen nipistys: touch-tapahtumat, koska selain voi katkaista pointer-tapahtumat vierityksen vuoksi
    let tp = null;
    const tEt = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const tKes = (t) => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2];
    wrap.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 2 || e.target.closest(".kl-zctl")) return;
      const m = tKes(e.touches);
      tp = { d: tEt(e.touches) || 1, z: st.z, mx: m[0], my: m[1], sx: st.x, sy: st.y };
      alku = null; liikkui = true;
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    wrap.addEventListener("touchmove", (e) => {
      if (!tp || e.touches.length < 2) return;
      if (e.cancelable) e.preventDefault();
      const s = koko(), m = tKes(e.touches);
      const z2 = Math.max(1, Math.min(MAXZ, tp.z * tEt(e.touches) / tp.d));
      const px = tp.mx - s.left, py = tp.my - s.top;
      st.x = px - s.ox - (px - s.ox - tp.sx) * (z2 / tp.z) + (m[0] - tp.mx);
      st.y = py - s.oy - (py - s.oy - tp.sy) * (z2 / tp.z) + (m[1] - tp.my);
      st.z = z2; nayta();
    }, { passive: false });
    const tLoppu = (e) => {
      if (!tp || e.touches.length >= 2) return;
      tp = null; estaAsti = Date.now() + 400;
      if (e.touches.length === 1) { const t = e.touches[0]; alku = { x: t.clientX, y: t.clientY, sx: st.x, sy: st.y }; }
    };
    wrap.addEventListener("touchend", tLoppu);
    wrap.addEventListener("touchcancel", tLoppu);
    // Veto tai nipistys ei ole napautus
    wrap.addEventListener("click", (e) => {
      if (Date.now() < estaAsti && !e.target.closest(".kl-zctl")) { estaAsti = 0; e.stopPropagation(); e.preventDefault(); }
    }, true);
    wrap.addEventListener("wheel", (e) => {
      if (!e.ctrlKey && st.z <= 1.01 && e.deltaY > 0) return;
      e.preventDefault();
      zoomaaKohtaan(st.z * Math.exp(-e.deltaY * 0.0022), e.clientX, e.clientY);
    }, { passive: false });
    nayta();
    return {
      tila: st, oli,
      palauta() { st.z = 1; st.x = 0; st.y = 0; nayta(); },
      kohdista(rx, ry, z) { const s = koko(); st.z = Math.max(st.z, z || 3); st.x = s.ww / 2 - s.ox - rx * s.bw * st.z; st.y = s.wh / 2 - s.oy - ry * s.bh * st.z; nayta(); }
    };
  }
  window.KLZoom = { liita, unohda() { muisti.clear(); } };
})();
