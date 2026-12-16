import asyncio, subprocess, sys, time, os, json
from playwright.async_api import async_playwright
T=os.path.dirname(os.path.abspath(__file__)); J=os.path.dirname(T); OUT=T+"/kuvat"; P=8935
srv=subprocess.Popen([sys.executable,"-m","http.server",str(P)],cwd=J,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ZIP="/home/claude/kl2/testit/lahtotiedot-HARJOITUS_PBM_1krs.zip"
async def shot(pg,n,full=False): await pg.screenshot(path=f"{OUT}/{n}.png",full_page=full)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream"])
        ctx=await b.new_context(viewport={"width":390,"height":844},service_workers="block",permissions=["camera","microphone"])
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e:errs.append("E:"+str(e))); pg.on("console",lambda m: m.type=="error" and errs.append("c:"+m.text))
        await pg.goto(f"http://localhost:{P}/kenttalomake.html"); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(400)
        await shot(pg,"50_uusi",True)
        async with pg.expect_file_chooser() as fc: await pg.click("text=Tuo lähtötietopaketti")
        await (await fc.value).set_files(ZIP); await pg.wait_for_timeout(2500)
        print("muokkaus-toiminnot", await pg.evaluate("[...document.querySelectorAll('.more-menu .more-body button')].map(b=>b.textContent.trim())"))
        await pg.select_option("#p_tutkija","__uusi"); await pg.fill("#klUusiT","T T"); await pg.click(".kl-uusi-tutkija [data-o]"); await pg.click("#p_done"); await pg.wait_for_timeout(800)
        print("toiminnot", await pg.evaluate("[...document.querySelectorAll('.more-menu .more-body button')].map(b=>b.textContent.trim())"))
        # tarkistuslistan rivi
        await pg.locator(".card.sp-card, .sp-card").first.click() if await pg.locator(".sp-card").count() else None
        await pg.wait_for_timeout(300); await shot(pg,"51_lista",True)
        n=await pg.locator(".sp-item").count(); print("sp-items",n)
        if n:
            await pg.locator(".sp-item").nth(2).click(); await pg.wait_for_timeout(500); await shot(pg,"51b_sheet"); await pg.click("text=Uusi kirjaus tähän kohtaan"); await pg.wait_for_timeout(1500); print("rivi→",await pg.evaluate("[view, editingEntry&&editingEntry.methodId, editingEntry&&editingEntry.values.__planItem]"))
            await pg.click("[data-c=x]"); await pg.wait_for_timeout(800); print("sulje→",await pg.evaluate("[view, entries.length]"))
            await pg.evaluate("view='project';render()"); await pg.wait_for_timeout(300)
        # suurenna
        await pg.click("text=Suurenna"); await pg.wait_for_timeout(1200); await shot(pg,"52_iso")
        await pg.click(".kl-iso .kl-zctl [data-z=in]"); await pg.wait_for_timeout(900); await shot(pg,"52b_iso_zoom")
        c=pg.locator(".kl-iso canvas"); bb=await c.bounding_box(); print("iso",bb)
        await pg.mouse.click(195, 420); await pg.wait_for_timeout(800); print("iso tap→",await pg.evaluate("[view, document.querySelectorAll('.kl-iso').length]"))
        await pg.evaluate("view='project';render()"); await pg.wait_for_timeout(300)
        # piirrä ja merkitse
        await pg.click("text=Piirrä ja merkitse"); await pg.wait_for_timeout(1500); await shot(pg,"53_piirra"); 
        await pg.click("button:has-text('Valmis')"); await pg.wait_for_timeout(500)
        await pg.evaluate("view='pohjaMerk';render()"); await pg.wait_for_timeout(1200); await shot(pg,"54_pohjamerk",True)
        await pg.evaluate("view='lampo';render()"); await pg.wait_for_timeout(1200)
        c=pg.locator(".kl-pk-host canvas"); await c.scroll_into_view_if_needed(); bb=await c.bounding_box()
        await pg.mouse.click(bb["x"]+bb["width"]*0.3, bb["y"]+bb["height"]*0.5); await pg.wait_for_timeout(900)
        c=pg.locator(".kl-pk-host canvas"); await c.scroll_into_view_if_needed(); bb=await c.bounding_box()
        await pg.mouse.click(bb["x"]+bb["width"]*0.3, bb["y"]+bb["height"]*0.15); await pg.wait_for_timeout(900)
        await shot(pg,"55_lampo",True); print("lk",await pg.evaluate("JSON.stringify(project.kl.lampo.pisteet)"))
        await pg.evaluate("view='project';render()"); await pg.wait_for_timeout(300)
        await pg.goto(f"http://localhost:{P}/index.html"); await pg.wait_for_timeout(1200)
        await pg.click(".dc-more"); await pg.wait_for_timeout(400); await shot(pg,"56_menu")
        await pg.click("text=Arkistoi (valmis)"); await pg.wait_for_timeout(400); await shot(pg,"57_varmistus")
        (await pg.click("text=Arkistoi silti")) if await pg.locator("text=Arkistoi silti").count() else None; await pg.wait_for_timeout(800); await shot(pg,"58_index",True)
        print("arkisto",await pg.evaluate("[document.querySelectorAll('#arkistoList .draft-card, #arkistoList > *').length, document.getElementById('arkistoN')&&document.getElementById('arkistoN').textContent]"))
        await pg.click("text=Asetukset ja ylläpito"); await pg.wait_for_timeout(1000); await shot(pg,"59_asetukset",True)
        print("errs",errs); await b.close()
    srv.terminate()
asyncio.run(main())
