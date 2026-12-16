import asyncio, subprocess, sys, time, os, json
from playwright.async_api import async_playwright
T=os.path.dirname(os.path.abspath(__file__)); J=os.path.dirname(T); OUT=T+"/kuvat"; P=8947
srv=subprocess.Popen([sys.executable,"-m","http.server",str(P)],cwd=J,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
MENETELMA="""{id:'oma',name:'Oma RH',short:'Oma',fields:[{id:'tun',label:'Mittauspisteen tunnus',type:'text',req:true},{id:'tapa',label:'Mittaustapa',type:'select',options:['Porareikä','Näytepala']},{id:'syv',label:'Syvyys (mm)',type:'number',req:true},{id:'q',label:'Tasaantumisaika (h)',type:'number'},{id:'lisa',label:'Lisätieto',type:'text'}]}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream"])
        ctx=await b.new_context(viewport={"width":390,"height":844},service_workers="block",permissions=["camera","microphone"])
        pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: m.type=="error" and errs.append(m.text))
        await pg.goto(f"http://localhost:{P}/kenttalomake.html"); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(400)
        await pg.click("[data-ilman]"); await pg.wait_for_timeout(300)
        await pg.select_option("#klRap","katselmus"); await pg.fill("#p_nimi","Oppimiskohde")
        await pg.select_option("#p_tutkija","__uusi"); await pg.fill("#klUusiT","T T"); await pg.click(".kl-uusi-tutkija [data-o]"); await pg.click("#p_done"); await pg.wait_for_timeout(400)
        await pg.evaluate(f"METHODS.push({MENETELMA}); persistMethods&&persistMethods();")
        async def kierros(i, kasin=True):
            await pg.click("#btnAddMethod"); await pg.wait_for_timeout(300)
            await pg.fill(".kl-haku","oma rh"); await pg.wait_for_timeout(200); await pg.locator(".kl-tulokset .kl-mrivi").first.click(); await pg.wait_for_timeout(900)
            muist = await pg.locator(".klc-muistutus").all_inner_texts()
            await pg.locator(".klc-teksti textarea").fill(f"tila 10{i} varasto aika 24 syvyys 30 mm"); await pg.locator(".klc-teksti textarea").press("Enter"); await pg.wait_for_timeout(300)
            await pg.click("[data-c=valmis]"); await pg.wait_for_timeout(700)
            arvot = await pg.evaluate("JSON.stringify({tapa:editingEntry.values.tapa,q:editingEntry.values.q,syv:editingEntry.values.syv,auto:editingEntry.values.__auto})")
            nakyvat = await pg.evaluate("[...document.querySelectorAll('label')].filter(l=>l.offsetParent).map(l=>l.textContent.trim().slice(0,22))")
            if kasin:
                if await pg.locator(".chip", has_text="Porareikä").count() and not json.loads(arvot).get("tapa"): await pg.locator(".chip", has_text="Porareikä").first.click()
                if not json.loads(arvot).get("q"): await pg.fill("#fld_q","24")
            await pg.evaluate("document.activeElement&&document.activeElement.blur()"); await pg.wait_for_timeout(400)
            if i==1: await pg.screenshot(path=OUT+"/c_ennen_tallennusta.png"); print("footer", await pg.evaluate("(()=>{const f=document.getElementById('btnSaveEntry').closest('footer,.footer,#footer')||document.getElementById('btnSaveEntry').parentElement.parentElement;const cs=getComputedStyle(f);return [f.tagName,f.id,f.className,cs.position,cs.bottom,cs.height,cs.transform,JSON.stringify(f.getBoundingClientRect())]})()"), await pg.evaluate("[innerHeight, scrollY, document.documentElement.scrollHeight]"))
            await pg.click("#btnSaveEntry", timeout=5000); await pg.wait_for_timeout(500)
            if await pg.locator("text=Tallenna silti").count(): await pg.click("text=Tallenna silti"); await pg.wait_for_timeout(500)
            ehd = await pg.evaluate("KLTaidot.ehdotukset().map(e=>e.tyyppi+':'+e.k+(e.v?'='+e.v:'')+(e.sana?' ←'+e.sana:''))")
            return arvot, ehd, muist, nakyvat
        for i in range(1,7):
            a,e,mu,nak = await kierros(i); print(i, "arvot",a, "| ehdotukset",e)
        print("hist", await pg.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('kl2.opit')).hist.oma.map(h=>h.puuttuvat))"), await pg.evaluate("JSON.stringify(entries.map(e=>e.values.tun))"))
        await pg.screenshot(path=OUT+"/c0_oppi_kortti.png")
        print("kortti", await pg.locator(".kl-oppi").count())
        # hyväksytään kaikki kohdesivun kortista
        while await pg.locator(".kl-oppi [data-ok]").count():
            await pg.click(".kl-oppi [data-ok]"); await pg.wait_for_timeout(300)
        print("omat opit", await pg.evaluate("JSON.stringify(KLTaidot.omatOpit(), ['oletukset','alaKysy','muistutukset','sanat','m','k','v','sana','teksti'])"))
        print("sanat q", await pg.evaluate("JSON.stringify(M.menetelma('oma').kentat.map(f=>[f.k,f.sanat]))"), await pg.evaluate("JSON.stringify(KLTaidot.aktiiviset('oma').map(t=>t.id))"), await pg.evaluate("JSON.stringify([KLTaidot.sanatKentalle('oma','q'), KLTaidot.menetelma('oma')&&KLTaidot.menetelma('oma').fields.map(f=>f.label), KLTaidot.omatOpit().sanat])"))
        a,e,mu,nak = await kierros(7, kasin=False)
        print("7: arvot", a); print("7: muistutus kamerassa", mu); print("7: näkyvät kentät", nak)
        await pg.goto(f"http://localhost:{P}/taidot.html"); await pg.wait_for_timeout(800); await pg.screenshot(path=OUT+"/c1_taidot.png", full_page=True)
        # liitä Kirjuri-taito
        taito={"format":"kirjuri-taito","versio":1,"id":"rh-betonilaatta","nimi":"Betonilaatan RH-mittaus","milloin":{"menetelmat":["oma"]},"oletukset":[{"k":"Lisätieto","v":"Porareikä tiivistetty"}],"muista":"Vertailumittaus huoneilmasta","lyhenteet":[{"sana":"vr","tarkoittaa":"varasto"}],"komennot":[{"lause":"piste valmis","toiminto":"seuraava"}],"raportille":"RH-tulokset syvyyksittäin."}
        await pg.click("text=Liitä taito tekstinä"); await pg.fill("#liita", "```json\n"+json.dumps(taito,ensure_ascii=False)+"\n```"); await pg.click("#liitaTark"); await pg.wait_for_timeout(300)
        print("tarkistus", (await pg.locator("#liitaTulos").inner_text())[:300])
        await pg.click("#liitaOk"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT+"/c2_taidot_liitetty.png", full_page=True)
        print("errs",errs); await b.close()
    srv.terminate()
asyncio.run(main())
