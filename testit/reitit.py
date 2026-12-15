"""Kirjurin näkymät Kenttälomakkeen sisällä: ei virheitä. Ajo: python3 testit/reitit.py"""
import asyncio, subprocess, sys, time, os
from playwright.async_api import async_playwright
T = os.path.dirname(os.path.abspath(__file__)); J = os.path.dirname(T); OUT = T + "/kuvat"
ZIP = T + "/lahtotiedot-HARJOITUS_PBM_1krs.zip"; P = 8923
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(P)], cwd=J, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"])
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, service_workers="block", permissions=["camera", "microphone"])
        pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: m.type == "error" and errs.append("console: " + m.text))
        U = f"http://localhost:{P}/index.html"
        await pg.goto(U); await pg.wait_for_timeout(800)
        await pg.click("[data-koti=uusi]"); await pg.wait_for_timeout(300)
        async with pg.expect_file_chooser() as fc: await pg.click("[data-u=paketti]")
        await (await fc.value).set_files(ZIP); await pg.wait_for_timeout(4000)
        await pg.fill("#ktutkija", "T T"); await pg.click("[data-a=valmis]"); await pg.wait_for_timeout(800)
        kid = await pg.evaluate("App.S.kohde.id")
        for r in ["pohja", "lahto", "lampo", "muistio", "yleiskuvat", "lahtotiedot", "lahtotiedot/pohjat", "havainnot", "suunnitelma", "seuranta", "tiedot", "kuvaus?yk=1", "uusi"]:
            n0 = len(errs)
            await pg.goto(U + "#/k/" + kid + "/" + r); await pg.wait_for_timeout(1300)
            virhe = await pg.evaluate("document.querySelector('main') && /Virhe/.test(document.querySelector('.topbar h1') ? document.querySelector('.topbar h1').textContent : '')")
            await pg.screenshot(path=OUT + "/r_" + r.replace("/", "_").replace("?", "_") + ".png")
            print(("OK   " if len(errs) == n0 and not virhe else "FAIL ") + r, errs[n0:])
        for r in ["#/asetukset", "#/menetelmat", "#/"]:
            n0 = len(errs); await pg.goto(U + r); await pg.wait_for_timeout(1000)
            await pg.screenshot(path=OUT + "/r_" + (r.strip("#/") or "koti") + ".png")
            print(("OK   " if len(errs) == n0 else "FAIL ") + r, errs[n0:])
        await b.close()
    srv.terminate()
asyncio.run(main())
