import asyncio, subprocess, sys, time, os, json
from playwright.async_api import async_playwright
T=os.path.dirname(os.path.abspath(__file__)); J=os.path.dirname(T); OUT=T+"/kuvat"; P=8933
os.makedirs(OUT,exist_ok=True)
srv=subprocess.Popen([sys.executable,"-m","http.server",str(P)],cwd=J,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ZIP="/home/claude/kl2/testit/lahtotiedot-HARJOITUS_PBM_1krs.zip"
async def shot(pg,n,full=True): await pg.screenshot(path=f"{OUT}/{n}.png",full_page=full)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream"])
        ctx=await b.new_context(viewport={"width":390,"height":844},service_workers="block",permissions=["camera","microphone"],accept_downloads=True)
        await ctx.add_init_script("delete window.showSaveFilePicker; window.showSaveFilePicker=undefined;"); pg=await ctx.new_page(); errs=[]
        pg.on("console",lambda m: m.type in ("warning","log") and print("LOG",m.type,m.text[:200])); pg.on("pageerror",lambda e:errs.append("E:"+str(e))); pg.on("console",lambda m: m.type=="error" and errs.append("c:"+m.text))
        await pg.goto(f"http://localhost:{P}/index.html"); await pg.wait_for_timeout(600)
        await pg.click("#btnUusiKohde"); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000)
        await pg.wait_for_timeout(500)
        async with pg.expect_file_chooser() as fc: await pg.click("text=Tuo lähtötietopaketti")
        await (await fc.value).set_files(ZIP); await pg.wait_for_timeout(2500)
        await pg.select_option("#p_tutkija","__uusi"); await pg.wait_for_timeout(300)
        await pg.fill("#klUusiT","Testi Tutkija"); await pg.click(".kl-tilakysely [data-o]"); await pg.wait_for_timeout(300)
        await pg.click("#p_done"); await pg.wait_for_timeout(1500); await shot(pg,"20_kohdesivu")
        # pohjakuvan napautus tilaan 104 tms
        await pg.locator(".kl-pk .klp canvas").scroll_into_view_if_needed(); await pg.wait_for_timeout(300); box=await pg.locator(".kl-pk .klp canvas").bounding_box(); print("canvas",box)
        tila=await pg.evaluate("(()=>{const t=project.kl.tilat.find(t=>t.pos&&t.sivu===1);return t})()")
        print("tila",tila and (tila["tunnus"],tila["pos"]))
        await pg.mouse.click(box["x"]+box["width"]*tila["pos"]["x"]+6, box["y"]+box["height"]*tila["pos"]["y"]+6)
        await pg.wait_for_timeout(800); await shot(pg,"21_valinta")
        print("view",await pg.evaluate("view"))
        await pg.fill(".kl-haku","rh"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.addEventListener('click',e=>console.log('KLIK '+e.target.className+' '+(e.target.textContent||'').slice(0,30)),true)"); await pg.locator(".kl-tulokset .kl-mrivi").first.click(); await pg.wait_for_timeout(2500); print("dbg",errs, await pg.evaluate("[view, AppUI.isOpen(), document.querySelectorAll('.kl-tulokset .kl-mrivi').length]"))
        await shot(pg,"23_kamera",False); print("view",await pg.evaluate("view"))
        await pg.click("[data-c=shot]"); await pg.wait_for_timeout(2500)
        await pg.click("[data-c=shot]"); await pg.wait_for_timeout(2500)
        ta=pg.locator(".klc-teksti textarea")
        await ta.fill("Porareikä 1 lattiassa 30 mm syvyydellä RH 78 % lämpötila 21,5 astetta"); await ta.press("Enter"); await pg.wait_for_timeout(800)
        await shot(pg,"24_kamera_teksti",False)
        await pg.click("[data-c=valmis]"); await pg.wait_for_timeout(3500); await shot(pg,"25_lomake"); print("pikkukuvat",await pg.evaluate("[...document.querySelectorAll('.kl-kuva img')].map(i=>[i.complete,i.naturalWidth])"))
        print("entry",await pg.evaluate("JSON.stringify({m:editingEntry&&editingEntry.methodId,v:editingEntry&&editingEntry.values,p:editingEntry&&editingEntry.photos.length})"))
        await pg.click("#btnSaveEntry"); await pg.wait_for_timeout(1200)
        if await pg.locator("text=Tallenna silti").count(): await pg.click("text=Tallenna silti"); await pg.wait_for_timeout(1000)
        await shot(pg,"26_kohdesivu2"); print("view",await pg.evaluate("[view,entries.length]"))
        # yleiskuva
        await pg.click("#btnAddMethod"); await pg.wait_for_timeout(600)
        await pg.click(".kl-yk-nappi"); await pg.wait_for_timeout(2000); await pg.click("[data-c=shot]"); await pg.wait_for_timeout(2500)
        await pg.click("[data-c=valmis]"); await pg.wait_for_timeout(1000)
        print("yk",await pg.evaluate("[view,project.kl.yleiskuvat.length]"))
        # tarkistuslistan rivi
        await shot(pg,"27_kohdesivu3")
        # purku
        await pg.click(".kl-purku"); await pg.wait_for_timeout(800); await shot(pg,"28_purku")
        async with pg.expect_download() as dl: await pg.click("#klVie")
        d=await dl.value; await d.save_as(OUT+"/paketti.zip"); print("zip",d.suggested_filename)
        await pg.wait_for_timeout(800)
        # lämpökuvaus
        await pg.goto(pg.url); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(800)
        print("uudelleenlataus",await pg.evaluate("[view,entries.length,project.kl.viety?1:0, entries[0]&&entries[0].photos.length]"))
        await pg.goto(f"http://localhost:{P}/index.html"); await pg.wait_for_timeout(1000); await shot(pg,"29_index")
        print("errs",errs)
        await b.close()
    srv.terminate()
asyncio.run(main())
