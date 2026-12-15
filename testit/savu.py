"""Savutesti: aloitussivu, uusi kohde paketista, kohdesivu, valinta, kamera, lomake. Ajo: python3 testit/savu.py"""
import asyncio, subprocess, sys, time, os
from playwright.async_api import async_playwright
T = os.path.dirname(os.path.abspath(__file__)); J = os.path.dirname(T); OUT = T + "/kuvat"; os.makedirs(OUT, exist_ok=True)
ZIP = T + "/lahtotiedot-HARJOITUS_PBM_1krs.zip"
P = 8921
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(P)], cwd=J, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ALKU = "try{if(!sessionStorage.getItem('x')){localStorage.clear();sessionStorage.setItem('x','1')}}catch(e){}"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"])
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, service_workers="block", permissions=["camera", "microphone"])
        await ctx.add_init_script(ALKU)
        pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: m.type == "error" and errs.append("console: " + m.text))
        await pg.goto(f"http://localhost:{P}/index.html"); await pg.wait_for_timeout(1200)
        await pg.screenshot(path=OUT + "/01_koti.png", full_page=True)
        await pg.click("[data-koti=uusi]"); await pg.wait_for_timeout(400)
        await pg.screenshot(path=OUT + "/02_uusi.png")
        async with pg.expect_file_chooser() as fc: await pg.click("[data-u=paketti]")
        await (await fc.value).set_files(ZIP); await pg.wait_for_timeout(4000)
        await pg.screenshot(path=OUT + "/03_tiedot.png", full_page=True)
        print("hash", await pg.evaluate("location.hash"), "kohde", await pg.evaluate("App.S.kohde && [App.S.kohde.nimi, App.S.kohde.raportti, App.S.kohde.suunnitelma.length, App.S.kohde.tilat.length, App.S.kohde.kerrokset.map(e=>!!e.planId)]"))
        await pg.fill("#ktutkija", "Teemu Testaaja")
        await pg.click("[data-a=valmis]"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=OUT + "/04_kohde.png", full_page=True)
        await pg.click(".kl-alapalkki .ka-kamera"); await pg.wait_for_timeout(600)
        await pg.screenshot(path=OUT + "/05_valinta.png", full_page=True)
        await pg.fill("[data-haku]", "pai"); await pg.wait_for_timeout(200)
        await pg.screenshot(path=OUT + "/06_haku.png", full_page=True)
        await pg.click(".kl-tulokset [data-m]"); await pg.wait_for_timeout(2500)
        await pg.screenshot(path=OUT + "/07_kamera.png")
        await pg.click("[data-c=shot]"); await pg.wait_for_timeout(2500)
        await pg.fill("[data-teksti]", "luokka 110 miinus 3,2 pascalia ulkoilmaan nähden"); await pg.press("[data-teksti]", "Enter"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=OUT + "/08_kamera_teksti.png")
        await pg.click("[data-c=valmis]"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=OUT + "/09_lomake.png", full_page=True)
        print("h", await pg.evaluate("(() => { const h = App.S.havainnot[0]; return h && [h.nro, h.menetelma, h.kentat, h.sijainti.tilaId && App.Model.tila(h.sijainti.tilaId).tunnus, h.kuvat.length]; })()"))
        await pg.click("[data-f=tallenna]"); await pg.wait_for_timeout(1200)
        await pg.screenshot(path=OUT + "/10_kohde2.png", full_page=True)
        print("VIRHEET", errs)
        await b.close()
    srv.terminate()
asyncio.run(main())
