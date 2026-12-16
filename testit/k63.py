import asyncio, subprocess, sys, time, os, json
from playwright.async_api import async_playwright
T=os.path.dirname(os.path.abspath(__file__)); J=os.path.dirname(T); OUT=T+"/kuvat"; P=8942
srv=subprocess.Popen([sys.executable,"-m","http.server",str(P)],cwd=J,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={"width":390,"height":844},service_workers="block")
        pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: m.type=="error" and errs.append(m.text))
        await pg.goto(f"http://localhost:{P}/kenttalomake.html"); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(400)
        await pg.click("[data-ilman]"); await pg.wait_for_timeout(300)
        await pg.select_option("#klRap","katselmus"); await pg.fill("#p_nimi","K");
        await pg.select_option("#p_tutkija","__uusi"); await pg.fill("#klUusiT","T T"); await pg.click(".kl-uusi-tutkija [data-o]"); await pg.click("#p_done"); await pg.wait_for_timeout(500)
        # Käyttäjän oma menetelmä, jossa pakollinen Tilatunnus-kenttä ja Tutkittu rakenne -kenttä
        await pg.evaluate("""METHODS.push({id:'oma_ilma',name:'Oma ilmamäärä',short:'Oma',fields:[{id:'tt',label:'Tilatunnus',type:'text',required:true},{id:'rak',label:'Tutkittu rakenne',type:'select',options:['Ulkoseinä','Alapohja']},{id:'q',label:'Ilmamäärä (l/s)',type:'number',required:true}]}); persistMethods&&persistMethods();""")
        await pg.click("#btnAddMethod"); await pg.wait_for_timeout(300)
        await pg.fill(".kl-haku","oma"); await pg.wait_for_timeout(200); await pg.locator(".kl-tulokset .kl-mrivi").first.click(); await pg.wait_for_timeout(1200)
        await pg.locator(".klc-teksti textarea").fill("tila 104 makuuhuone ilmamäärä 12 l/s"); await pg.locator(".klc-teksti textarea").press("Enter"); await pg.wait_for_timeout(400)
        await pg.click("[data-c=valmis]"); await pg.wait_for_timeout(800); await pg.screenshot(path=OUT+"/90_lomake.png",full_page=True)
        print("rakenne-chipit",await pg.locator(".kl-rak").count(),"Tutkittu rakenne -teksti",await pg.locator("text=Tutkittu rakenne").count())
        print("tilakenttä näkyy",await pg.evaluate("[...document.querySelectorAll('label')].filter(l=>/^Tilatunnus/.test(l.textContent.trim())&&l.offsetParent).length"))
        await pg.locator("text=Ulkoseinä").first.click() if await pg.locator("text=Ulkoseinä").count() else None
        await pg.evaluate("editingEntry.values.rak='Ulkoseinä'")
        await pg.click("#btnSaveEntry"); await pg.wait_for_timeout(700)
        print("tallennettu",await pg.evaluate("JSON.stringify([view, entries.length, entries[0]&&entries[0].values.tt, entries[0]&&entries[0].values.q, document.querySelector('.kl-kirjaus .entry-sub')&&document.querySelector('.kl-kirjaus .entry-sub').textContent])"))
        await pg.evaluate("view='methodsManage';render()"); await pg.wait_for_timeout(400); await pg.screenshot(path=OUT+"/91_menetelmat.png",full_page=True)
        print("osiot",await pg.locator("text=Näin osiot tulevat raporttiin").count(),"palauta",await pg.locator("text=Palauta oletusmenetelmät").count())
        await pg.evaluate("editingMethod=METHODS.find(m=>m.id==='rh');editingMethodIsNew=false;view='methodEdit';render()"); await pg.wait_for_timeout(300)
        print("oletusosio",await pg.locator("text=Oletusosio").count())
        print("errs",errs); await b.close()
    srv.terminate()
asyncio.run(main())
