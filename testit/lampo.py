import asyncio, subprocess, sys, time, os, json
from playwright.async_api import async_playwright
T=os.path.dirname(os.path.abspath(__file__)); J=os.path.dirname(T); OUT=T+"/kuvat"; P=8945
srv=subprocess.Popen([sys.executable,"-m","http.server",str(P)],cwd=J,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ZIP="/home/claude/kl2/testit/lahtotiedot-HARJOITUS_PBM_1krs.zip"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={"width":390,"height":844},service_workers="block",accept_downloads=True,has_touch=True)
        await ctx.add_init_script("window.showSaveFilePicker=undefined;")
        pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: m.type in ("error","warning") and errs.append(m.text[:300]))
        await pg.goto(f"http://localhost:{P}/kenttalomake.html"); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(400)
        async with pg.expect_file_chooser() as fc: await pg.click("text=Tuo lähtötietopaketti")
        await (await fc.value).set_files(ZIP); await pg.wait_for_timeout(2500)
        await pg.evaluate("project.tutkija='T';project.kl.muokkaus=false;view='lampo';render()"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=OUT+"/a0_lampo.png")
        await pg.fill("[data-o=sisa]","21"); await pg.fill("[data-o=ulko]","-8")
        zk=pg.locator(".kl-lampo-pk .kl-pkz"); bb=await zk.bounding_box(); print("pohjakuva-alue",round(bb["width"]),round(bb["height"]), await pg.evaluate("getComputedStyle(document.querySelector('.kl-lampo-pk .klp')).transform"))
        cx,cy=bb["x"]+bb["width"]*0.5, bb["y"]+bb["height"]*0.5
        async def tap(x,y): await pg.mouse.click(x,y); await pg.wait_for_timeout(700)
        await tap(cx,cy)                 # LK1 kohta
        await tap(cx+60,cy-40)           # LK1 suunta
        await pg.click("[data-sama]"); await pg.wait_for_timeout(700)   # LK2 samasta kohdasta
        await tap(cx-60,cy-40)           # LK2 suunta
        await pg.click("[data-sama]"); await pg.wait_for_timeout(700)   # LK3
        await tap(cx,cy+60)
        await tap(cx+100,cy+80); await tap(cx+100,cy+20)   # LK4 eri kohta
        print("pisteet",await pg.evaluate("JSON.stringify(project.kl.lampo.pisteet.map(p=>[p.nro,p.ryhma?1:0,Math.round(p.suunta),p.kamera]))"))
        print("merkit",await pg.evaluate("[...document.querySelectorAll('.kl-lk')].map(b=>b.textContent)"))
        await pg.screenshot(path=OUT+"/a1_lampo_ryhma.png")
        # zoomataan lisää ja tarkistetaan nuolen koko näytöllä
        await pg.click(".kl-lampo-pk .kl-zctl [data-z=in]"); await pg.wait_for_timeout(300); await pg.click(".kl-lampo-pk .kl-zctl [data-z=in]"); await pg.wait_for_timeout(900)
        print("nuolen koko zoomattuna", await pg.evaluate("(()=>{const r=document.querySelector('.kl-lk-nuoli').getBoundingClientRect();return [Math.round(r.width),Math.round(r.height), getComputedStyle(document.querySelector('.kl-lampo-pk .kl-pkz')).getPropertyValue('--z')]})()"))
        await pg.screenshot(path=OUT+"/a2_lampo_zoom.png")
        # ryhmän napautus avaa valinnan
        await pg.locator(".kl-lk", has_text="LK1").first.click(); await pg.wait_for_timeout(400); await pg.screenshot(path=OUT+"/a3_ryhma_valinta.png")
        print("valinta", await pg.locator(".aui-sheet, .sheet").count() or await pg.locator("text=Uusi kuva samasta kohdasta").count())
        await pg.click("text=Peruuta"); await pg.wait_for_timeout(300)
        await pg.evaluate("view='project';render()"); await pg.wait_for_timeout(300); await pg.evaluate("view='lampo';render()"); await pg.wait_for_timeout(1200); await pg.screenshot(path=OUT+"/a4_kiinni.png"); print("olot auki", await pg.evaluate("document.querySelector('.kl-olot-kortti').open"))
        await pg.evaluate("view='project';render()"); await pg.wait_for_timeout(800)
        await pg.locator(".kl-pk [data-pdf]").scroll_into_view_if_needed()
        async with pg.expect_download() as dl: await pg.click(".kl-pk [data-pdf]")
        d=await dl.value; await d.save_as(OUT+"/lampo_pohja.pdf")
        await pg.evaluate("view='purku';render()"); await pg.wait_for_timeout(500)
        print("errs ennen vientiä", errs)
        try:
            async with pg.expect_download(timeout=8000) as dl: await pg.click("#klVie")
            d=await dl.value; await d.save_as(OUT+"/lampo_paketti.zip")
        except Exception as e:
            print("VIENTI EI ONNISTUNUT", errs, await pg.evaluate("[...document.querySelectorAll('.toast, #toast, [class*=toast]')].map(t=>t.textContent).join(' | ')"))
        print("errs",errs); await b.close()
    srv.terminate()
asyncio.run(main())
