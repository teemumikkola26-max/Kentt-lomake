/* =========================================================================
   kuvaus.js – kamera kirjauksen päällä (Kirjurin nopeus Kenttälomakkeeseen)
   Kuvia otetaan peräkkäin poistumatta lomakkeelta. Sanelu toimii kamerassa:
   pidä mikrofonia pohjassa ja kerro, mitä näet; teksti menee kuvaukseen ja
   täyttää kentät. Valmis palaa lomakkeelle.
     Kuvaus.avaa({ otsikko, onKuva(blob), onSanelu(teksti), onValmis(), vari })
   ========================================================================= */
(function () {
  "use strict";
  const { esc, toast } = UI;

  function avaa(o) {
    o = o || {};
    let n = 0, auki = true, dict = null, viimeisin = null;
    const el = document.createElement("div");
    el.className = "kl-cam" + (o.yleiskuva ? " kl-cam-yk" : "");
    el.innerHTML =
      '<video playsinline muted autoplay></video>' +
      '<div class="kl-cam-top"><button type="button" class="kl-cam-x" data-c="x" aria-label="Sulje kamera">✕</button>' +
        '<div class="kl-cam-ots">' + esc(o.otsikko || "Kamera") + "</div>" +
        '<button type="button" class="kl-cam-valo" data-c="valo" aria-label="Salama" hidden>⚡</button></div>' +
      (o.yleiskuva ? '<div class="kl-cam-merkki">YLEISKUVA · ei kirjaukseen</div>' : "") +
      '<div class="kl-cam-teksti" data-teksti hidden></div>' +
      '<div class="kl-cam-ala">' +
        (o.onSanelu ? '<button type="button" class="kl-cam-mic" data-mic aria-label="Sanele"><span class="i">🎤</span><span data-ml>Pidä: sanele</span></button>' : '<span class="kl-cam-tyhja"></span>') +
        '<button type="button" class="kl-cam-shot" data-c="shot" aria-label="Ota kuva"></button>' +
        '<button type="button" class="kl-cam-valmis" data-c="valmis"><span class="kl-cam-th" data-th></span><span data-n>Valmis</span></button>' +
      "</div>" +
      '<div class="kl-cam-virhe" data-virhe hidden></div>';
    document.body.appendChild(el);
    document.body.classList.add("kl-cam-auki");
    const video = el.querySelector("video");
    const paivita = () => {
      el.querySelector("[data-n]").textContent = n ? "Valmis (" + n + ")" : "Valmis";
      el.querySelector("[data-th]").style.backgroundImage = viimeisin ? "url(" + viimeisin + ")" : "";
    };
    let kameraOk = false;
    Camera.start(video).then(() => {
      kameraOk = true;
      if (Camera.voiValaista && Camera.voiValaista()) el.querySelector("[data-c=valo]").hidden = false;
    }).catch(() => {
      const v = el.querySelector("[data-virhe]");
      v.hidden = false;
      v.innerHTML = "Kamera ei avautunut tässä selaimessa.<br><button type=\"button\" class=\"btn btn-primary\" data-c=\"tiedosto\">Ota kuva puhelimen kameralla</button>";
    });
    let jono = Promise.resolve();
    async function tallenna(blob) {
      n++; paivita();
      if (viimeisin) URL.revokeObjectURL(viimeisin);
      viimeisin = URL.createObjectURL(blob); paivita();
      jono = jono.then(() => o.onKuva && o.onKuva(blob)).catch((e) => { console.error(e); toast("Kuvan tallennus epäonnistui"); });
      await jono;
    }
    async function laukaise() {
      if (!kameraOk) return;
      const b = el.querySelector("[data-c=shot]");
      b.classList.add("napsu"); setTimeout(() => b.classList.remove("napsu"), 160);
      try { navigator.vibrate && navigator.vibrate(12); } catch (e) { /* ohita */ }
      try { await tallenna(await Camera.capture(video)); } catch (e) { toast("Kuvaa ei saatu: " + (e.message || e)); }
    }
    async function sulje() {
      if (!auki) return; auki = false;
      if (dict && dict.active) dict.stop();
      await jono;
      Camera.stop();
      el.remove();
      document.body.classList.remove("kl-cam-auki");
      if (viimeisin) URL.revokeObjectURL(viimeisin);
      if (o.onValmis) o.onValmis(n);
    }
    el.addEventListener("click", async (e) => {
      const c = e.target.closest("[data-c]");
      if (!c) return;
      const a = c.dataset.c;
      if (a === "shot") laukaise();
      else if (a === "x" || a === "valmis") sulje();
      else if (a === "valo") { const on = !Camera.valoPaalla; await Camera.valo(on); c.classList.toggle("on", on); }
      else if (a === "tiedosto") {
        const f = await UI.pickFile("image/*", true);
        for (const x of f) await tallenna(await Camera.shrink(x));
      }
    });
    // Sanelu kamerassa: teksti kirjauksen kuvaukseen (Kirjurin kuva + sanelu)
    const mic = el.querySelector("[data-mic]");
    if (mic && window.Dictation) {
      const teksti = el.querySelector("[data-teksti]");
      dict = new Dictation({
        onPreview: (t) => { teksti.hidden = !t; teksti.textContent = t; },
        onCommit: (t) => { teksti.hidden = false; teksti.textContent = t; setTimeout(() => { if (!dict.active) teksti.hidden = true; }, 2500); if (t && o.onSanelu) o.onSanelu(t); },
        onState: (s, msg) => { if (s === "error" && msg) toast(msg, 3500); },
        onAudio: (blob) => { if (o.onAani) o.onAani(blob); }
      });
      if (window.DictButton) DictButton.bind(mic, dict, { labelEl: el.querySelector("[data-ml]"), idle: "Pidä: sanele", holding: "Vapauta: valmis", locked: "Lopeta" });
    }
    // Äänenvoimakkuusnäppäin ei ole selaimen käytössä; Enter/välilyönti laukaisee
    el.tabIndex = -1; el.focus();
    el.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target === el) { e.preventDefault(); laukaise(); } });
    return { sulje };
  }
  window.Kuvaus = { avaa };
})();
