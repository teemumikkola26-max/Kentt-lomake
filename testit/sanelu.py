"""Sanelu kamerassa ja lomakkeessa (puheentunnistus korvattu testitekstillä) sekä terävyysvertailu. Ajo: python3 testit/sanelu.py"""
import asyncio, subprocess, sys, time, os
from playwright.async_api import async_playwright
T = os.path.dirname(os.path.abspath(__file__)); J = os.path.dirname(T); OUT = T + "/kuvat"
ZIP = T + "/lahtotiedot-HARJOITUS_PBM_1krs.zip"; P = 8924
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(P)], cwd=J, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
VALE = """(() => { Dictation.supported = () => true; Dictation.prototype.start = function () { this.active = true; this.onState('listening'); const self = this;
  setTimeout(() => { self.onPreview(window.__sanelu); }, 30);
  setTimeout(() => { self.active = false; self.onCommit(window.__sanelu); self.onState('stopped'); }, 150); };
  Dictation.prototype.stop = function () {}; })()"""
fails = []
def check(n, c, i=""):
    print(("OK   " if c else "FAIL ") + n, "" if c else i)
    if not c: fails.append(n)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"])
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, service_workers="block", permissions=["camera", "microphone"])
        pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        U = f"http://localhost:{P}/index.html"
        await pg.goto(U); await pg.wait_for_timeout(800)
        await pg.evaluate(VALE)
        await pg.click("[data-koti=uusi]"); await pg.wait_for_timeout(300)
        async with pg.expect_file_chooser() as fc: await pg.click("[data-u=paketti]")
        await (await fc.value).set_files(ZIP); await pg.wait_for_timeout(4000)
        await pg.fill("#ktutkija", "T T"); await pg.click("[data-a=valmis]"); await pg.wait_for_timeout(800)
        await pg.click(".sp-item:has-text('Pintakosteuskartoitus')"); await pg.wait_for_timeout(1500)
        await pg.evaluate("window.__sanelu = 'pesuhuone 126 lattiakaivon ympäristössä 45, vertailu kuivasta kohdasta 12'")
        await pg.click("[data-mic]"); await pg.wait_for_timeout(1200)
        await pg.screenshot(path=OUT + "/40_kamera_sanelu.png")
        r = await pg.evaluate("(() => { const h = App.S.havainnot[0]; return h && { t: App.Model.tilaNimi(App.Model.tila(h.sijainti.tilaId)), k: h.kentat, sirut: document.querySelector('[data-sirut]').textContent }; })()")
        check("kameran sanelu: tila 126, lukemat 45 ja 12, sirut näkyvät", r and r["t"].startswith("126") and str(r["k"].get("arvo")) == "45" and str(r["k"].get("vertailu")) == "12" and "126" in r["sirut"], r)
        await pg.click("[data-c=valmis]"); await pg.wait_for_timeout(1200)
        await pg.evaluate("window.__sanelu = 'kohonnut lukema laatoituksen saumassa'")
        await pg.click(".kl-lomake [data-mic]"); await pg.wait_for_timeout(1200)
        r = await pg.evaluate("App.S.havainnot[0].sanelu")
        check("lomakkeen sanelu lisää tekstiin", "laatoituksen saumassa" in r and "126" in r, r)
        # terävyys: terävä vs sumea kuva
        r = await pg.evaluate("""(() => { const c = document.createElement('canvas'); c.width = 800; c.height = 600; const g = c.getContext('2d');
          g.fillStyle = '#fff'; g.fillRect(0, 0, 800, 600); g.fillStyle = '#000'; g.font = '40px sans-serif'; for (let i = 0; i < 10; i++) g.fillText('Mittari 85,6 %RH 18,4 C', 20, 60 + i * 55);
          const d = document.createElement('canvas'); d.width = 800; d.height = 600; const g2 = d.getContext('2d'); g2.filter = 'blur(4px)'; g2.drawImage(c, 0, 0);
          return [KLKamera._teravyys(c, 800, 600), KLKamera._teravyys(d, 800, 600)]; })()""")
        check("terävyysvertailu erottaa sumean kuvan", r[0] > r[1] * 3, r)
        check("ei JS-virheitä", not errs, errs)
        await b.close()
    srv.terminate(); print("FAILS", fails)
asyncio.run(main())
