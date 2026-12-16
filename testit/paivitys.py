import asyncio, subprocess, sys, time, os, json
from playwright.async_api import async_playwright
T=os.path.dirname(os.path.abspath(__file__)); J=os.path.dirname(T); OUT=T+"/kuvat"; P=8937
os.makedirs(OUT,exist_ok=True)
srv=subprocess.Popen([sys.executable,"-m","http.server",str(P)],cwd=J,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ZIP="/home/claude/kl2/testit/lahtotiedot-HARJOITUS_PBM_1krs.zip"
async def shot(pg,n,full=False): await pg.screenshot(path=f"{OUT}/{n}.png",full_page=full)
async def tila(pg): return await pg.evaluate("JSON.stringify([view, entries.length, editingEntry?{m:editingEntry.methodId,p:editingEntry.photos.length,v:Object.keys(editingEntry.values||{}).filter(k=>k[0]!=='_')}:null, editingIsNew])")
async def reload(pg):
    await pg.reload(); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(900)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream"])
        ctx=await b.new_context(viewport={"width":390,"height":844},service_workers="block",permissions=["camera","microphone"],accept_downloads=True,has_touch=True)
        await ctx.add_init_script("window.showSaveFilePicker=undefined;")
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e:errs.append("E:"+str(e))); pg.on("console",lambda m: m.type=="error" and errs.append("c:"+m.text))
        pg.on("dialog", lambda d: (errs.append("DIALOG "+d.type), asyncio.ensure_future(d.accept())))
        await pg.goto(f"http://localhost:{P}/kenttalomake.html"); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(400)
        async with pg.expect_file_chooser() as fc: await pg.click("text=Tuo lähtötietopaketti")
        await (await fc.value).set_files(ZIP); await pg.wait_for_timeout(2500)
        await pg.select_option("#p_tutkija","__uusi"); await pg.fill("#klUusiT","T T"); await pg.click(".kl-uusi-tutkija [data-o]"); await pg.click("#p_done"); await pg.wait_for_timeout(1200)
        # zoom-painikkeet
        await pg.locator(".kl-pk .kl-zctl [data-z=in]").scroll_into_view_if_needed()
        await pg.click(".kl-pk .kl-zctl [data-z=in]"); await pg.wait_for_timeout(200); await pg.click(".kl-pk .kl-zctl [data-z=in]"); await pg.wait_for_timeout(900)
        print("zoom",await pg.evaluate("[getComputedStyle(document.querySelector('.kl-pk .klp')).transform, document.querySelector('.kl-pk canvas').width]"))
        await pg.locator(".kl-pk").screenshot(path=OUT+"/70_zoom.png")
        # veto ei saa aloittaa kirjausta
        bb=await pg.locator(".kl-pk .kl-pkz").bounding_box()
        await pg.mouse.move(bb["x"]+150,bb["y"]+100); await pg.mouse.down(); await pg.mouse.move(bb["x"]+80,bb["y"]+60,steps=8); await pg.mouse.up(); await pg.wait_for_timeout(500)
        print("veto→",await pg.evaluate("view"))
        await pg.mouse.click(bb["x"]+150,bb["y"]+100); await pg.wait_for_timeout(600); print("napautus zoomattuna→",await pg.evaluate("[view, esivalintaTila()]") if False else await pg.evaluate("view"))
        await pg.evaluate("view='project';render()"); await pg.wait_for_timeout(800)
        print("zoom säilyi",await pg.evaluate("getComputedStyle(document.querySelector('.kl-pk .klp')).transform"))
        await pg.click(".kl-pk .kl-zctl [data-z=fit]"); await pg.wait_for_timeout(300)
        # kamera, kumoa, kesken oleva teksti, päivitys
        await pg.click("#btnAddMethod"); await pg.wait_for_timeout(300)
        await pg.fill(".kl-haku","rh"); await pg.wait_for_timeout(200); await pg.locator(".kl-tulokset .kl-mrivi").first.click(); await pg.wait_for_timeout(1500)
        for i in range(3): await pg.click("[data-c=shot]"); await pg.wait_for_timeout(2200)
        print("kumoa näkyy",await pg.is_visible("[data-c=kumoa]")); await shot(pg,"71_kumoa")
        await pg.click("[data-c=kumoa]"); await pg.wait_for_timeout(400); print("kumoa→ kuvia",await pg.evaluate("editingEntry.photos.length"))
        await pg.locator(".klc-teksti textarea").type("mittaussyvyys 40 mm RH 81 %"); await pg.wait_for_timeout(200)
        await reload(pg); print("päivitys kamerassa→",await tila(pg)); await shot(pg,"72_palautus",True)
        print("rh-arvo",await pg.evaluate("[editingEntry.values.rh, editingEntry.values.syvyys]"))
        await reload(pg); print("päivitys lomakkeessa→",await tila(pg))
        await pg.click("#btnSaveEntry"); await pg.wait_for_timeout(800)
        if await pg.locator("text=Tallenna silti").count(): await pg.click("text=Tallenna silti"); await pg.wait_for_timeout(600)
        print("tallennus→",await tila(pg))
        # vanhan kirjauksen muokkaus + päivitys
        await pg.evaluate("view='project';render()"); await pg.wait_for_timeout(300)
        await pg.locator(".kl-kirjaus .entry-main").first.click(); await pg.wait_for_timeout(400)
        await reload(pg); print("päivitys vanhassa kirjauksessa→",await tila(pg))
        await pg.evaluate("view='muistio';render()"); await pg.wait_for_timeout(300)
        await reload(pg); print("päivitys muistiossa→",await tila(pg))
        await pg.evaluate("view='project';render()"); await pg.wait_for_timeout(300)
        # vientimuistutus
        await pg.click("#tbBack"); await pg.wait_for_timeout(500); await shot(pg,"73_muistutus")
        print("muistutus", await pg.locator(".aui-dialog").count())
        async with pg.expect_download() as dl: await pg.click("text=Vie nyt")
        d=await dl.value; await d.save_as(OUT+"/varmuus.zip"); await pg.wait_for_timeout(1500)
        print("vienti jälkeen url", pg.url.split("/")[-1][:30])
        # palautus
        if "index" not in pg.url: await pg.goto(f"http://localhost:{P}/index.html")
        await pg.wait_for_timeout(800)
        await pg.click("text=Asetukset ja ylläpito"); await pg.wait_for_timeout(300)
        async with pg.expect_file_chooser() as fc: await pg.click("#btnPalautaKohde")
        await (await fc.value).set_files(OUT+"/varmuus.zip"); await pg.wait_for_timeout(2500); await shot(pg,"74_palautettu")
        print("dialogi",await pg.locator(".aui-dialog").inner_text() if await pg.locator(".aui-dialog").count() else None)
        await pg.click("text=Avaa kohde"); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(1500)
        print("palautettu kohde",await pg.evaluate("JSON.stringify([project.nimi, entries.length, entries[0].photos.length, !!floorPlanBlob, studyPlan.items.length, project.kl.tilat.length, project.kl.yhteyshenkilo, project.yhteyshenkilo])"))
        await shot(pg,"75_palautettu_kohde",True)
        print("errs",errs); await b.close()
    srv.terminate()
asyncio.run(main())
