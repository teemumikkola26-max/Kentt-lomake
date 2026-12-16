import asyncio, subprocess, sys, time, os, json
from playwright.async_api import async_playwright
T=os.path.dirname(os.path.abspath(__file__)); J=os.path.dirname(T); OUT=T+"/kuvat"; P=8944
srv=subprocess.Popen([sys.executable,"-m","http.server",str(P)],cwd=J,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ZIP="/home/claude/kl2/testit/lahtotiedot-HARJOITUS_PBM_1krs.zip"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={"width":390,"height":844},service_workers="block",accept_downloads=True)
        await ctx.add_init_script("window.showSaveFilePicker=undefined;")
        pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: m.type=="error" and errs.append(m.text))
        await pg.goto(f"http://localhost:{P}/kenttalomake.html"); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(400)
        async with pg.expect_file_chooser() as fc: await pg.click("text=Tuo lähtötietopaketti")
        await (await fc.value).set_files(ZIP); await pg.wait_for_timeout(2500)
        await pg.evaluate("""(()=>{project.tutkija='T';project.kl.muokkaus=false;const t=project.kl.tilat.find(t=>t.tunnus==='104');
          entries.push({id:'e1',author:'T',methodId:'rh',values:{__tila:t.id},photos:[],marker:{x:t.pos.x,y:t.pos.y+0.03,page:1,color:'#C8102E',label:''}});
          project.kl.lampo.pisteet.push({id:'l1',nro:1,sivu:1,x:0.3,y:0.55,suunta:45,tilaId:null,kamera:'',huomio:''});
          planMarkup.shapes.push({id:'s1',page:1,type:'rect',pts:[[60,60],[160,120]],stroke:'#ED1C24',width:3});view='project';render();})()""")
        await pg.wait_for_timeout(800)
        for nimi,kierto in [("suora",0),("kaannetty",90)]:
            if kierto: await pg.evaluate(f"KLNakymat.kaannaPohja(1,{kierto})"); await pg.wait_for_timeout(1500)
            await pg.locator(".kl-pk [data-pdf]").scroll_into_view_if_needed()
            async with pg.expect_download() as dl: await pg.click(".kl-pk [data-pdf]")
            d=await dl.value; f=OUT+f"/pohja_{nimi}.pdf"; await d.save_as(f); print(nimi, d.suggested_filename)
            await pg.wait_for_timeout(500)
        await pg.locator(".kl-pk").screenshot(path=OUT+"/97_pdfnappi.png")
        print("pohjakuva palautui", await pg.evaluate("(async()=>{const d=await getPdfDocument(floorPlanBlob);const v=(await d.getPage(1)).getViewport({scale:1});return [Math.round(v.width),Math.round(v.height),planMarkup.shapes.length]})()"))
        print("errs",errs); await b.close()
    srv.terminate()
asyncio.run(main())
