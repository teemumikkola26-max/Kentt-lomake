import asyncio, subprocess, sys, time, os, json
from playwright.async_api import async_playwright
T=os.path.dirname(os.path.abspath(__file__)); J=os.path.dirname(T); OUT=T+"/kuvat"; P=8934
srv=subprocess.Popen([sys.executable,"-m","http.server",str(P)],cwd=J,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
HM="/home/claude/kl2/testit/data/hm40_synteettinen.png"
async def shot(pg,n,full=False): await pg.screenshot(path=f"{OUT}/{n}.png",full_page=full)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream"])
        ctx=await b.new_context(viewport={"width":390,"height":844},service_workers="block",permissions=["camera","microphone"],accept_downloads=True)
        await ctx.add_init_script("window.showSaveFilePicker=undefined;")
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e:errs.append("E:"+str(e))); pg.on("console",lambda m: m.type=="error" and errs.append("c:"+m.text))
        await pg.goto(f"http://localhost:{P}/kenttalomake.html"); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(400)
        await pg.click("[data-ilman]"); await pg.wait_for_timeout(400)
        await pg.select_option("#klRap","katselmus"); await pg.fill("#p_nimi","Käsin kohde"); 
        await pg.select_option("#p_tutkija","__uusi"); await pg.fill("#klUusiT","Teemu Testi"); await pg.click(".kl-uusi-tutkija [data-o]"); await pg.wait_for_timeout(200)
        await pg.click("#p_done"); await pg.wait_for_timeout(600); await shot(pg,"30_kasin",True)
        await pg.click("#btnAddMethod"); await pg.wait_for_timeout(400); await shot(pg,"31_valinta",True)
        await pg.fill(".kl-haku","rh"); await pg.wait_for_timeout(200); await pg.locator(".kl-tulokset .kl-mrivi").first.click(); await pg.wait_for_timeout(1500)
        async with pg.expect_file_chooser() as fc: await pg.click("[data-c=galleria]")
        await (await fc.value).set_files(HM)
        for i in range(40):
            await pg.wait_for_timeout(1000)
            v=await pg.evaluate("JSON.stringify(editingEntry.values)")
            if '"rh"' in v: break
        print("ocr",v); await shot(pg,"32_ocr")
        await pg.locator(".klc-teksti textarea").fill("tila 104 makuuhuone"); await pg.locator(".klc-teksti textarea").press("Enter"); await pg.wait_for_timeout(500)
        print("tila", await pg.evaluate("JSON.stringify([editingEntry.values.__tila, project.kl.tilat])"))
        await pg.click("[data-c=valmis]"); await pg.wait_for_timeout(800); await shot(pg,"33_lomake",True)
        await pg.click("#klSeuraava"); await pg.wait_for_timeout(800)
        if await pg.locator("text=Tallenna silti").count(): await pg.click("text=Tallenna silti"); await pg.wait_for_timeout(600)
        print("seuraava",await pg.evaluate("[view,entries.length]")); await shot(pg,"34_seuraava",True)
        await pg.evaluate("view='project';render()"); await pg.wait_for_timeout(300)
        await pg.click("#klMuistio"); await pg.wait_for_timeout(300); await shot(pg,"35_muistio",True)
        await pg.fill("#klMuistioTxt","Saadun tiedon mukaan patteri on kylmä."); await pg.click("#klMuistioTallenna"); await pg.wait_for_timeout(300)
        print("muistio",await pg.evaluate("project.kl.muistio.length"))
        await pg.evaluate("view='lampo';render()"); await pg.wait_for_timeout(400); await shot(pg,"36_lampo",True)
        await pg.evaluate("view='project';render()"); await pg.wait_for_timeout(300)
        await pg.locator(".more-menu summary").click(); await pg.wait_for_timeout(200); await shot(pg,"37_lisaa",True)
        await pg.click("[data-a=menetelmat]"); await pg.wait_for_timeout(500); print("menetelmat",await pg.evaluate("view")); await shot(pg,"38_menetelmat")
        await pg.evaluate("view='project';render()"); await pg.wait_for_timeout(300)
        # kirjauksen avaus ja kuvan avaus
        await pg.locator(".kl-kirjaus .entry-main").first.click(); await pg.wait_for_timeout(500); print("avaus",await pg.evaluate("view"))
        await pg.locator(".kl-kuva").first.click(); await pg.wait_for_timeout(600); await shot(pg,"39_kuva")
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
        await pg.goto(f"http://localhost:{P}/index.html"); await pg.wait_for_timeout(1000); await shot(pg,"40_index",True)
        # arkistointi
        await pg.locator(".draft-card .dc-more, [data-more]").first.click() if await pg.locator("[data-more]").count() else None
        await pg.wait_for_timeout(300); await shot(pg,"41_menu")
        for f in ["kuntotarkastus.html","kuntoarvio.html","form.html","editor.html"]:
            await pg.goto(f"http://localhost:{P}/{f}"); await pg.wait_for_timeout(1500); await shot(pg,"42_"+f.split(".")[0])
        print("errs",errs); await b.close()
    srv.terminate()
asyncio.run(main())
