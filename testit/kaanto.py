import asyncio, subprocess, sys, time, os, json
from playwright.async_api import async_playwright
T=os.path.dirname(os.path.abspath(__file__)); J=os.path.dirname(T); OUT=T+"/kuvat"; P=8939
srv=subprocess.Popen([sys.executable,"-m","http.server",str(P)],cwd=J,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ZIP="/home/claude/kl2/testit/lahtotiedot-HARJOITUS_PBM_1krs.zip"
# Piirtää sivun ja palauttaa 9x9 harmaasävynäytteen annettujen suhteellisten pisteiden ympäriltä
NAYTE="""async (pts)=>{const doc=await getPdfDocument(floorPlanBlob);const pg=await doc.getPage(1);const vp0=pg.getViewport({scale:1});const vp=pg.getViewport({scale:1400/Math.max(vp0.width,vp0.height)});
const c=document.createElement('canvas');c.width=Math.round(vp.width);c.height=Math.round(vp.height);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);await pg.render({canvasContext:g,viewport:vp}).promise;
return {w:c.width,h:c.height,n:pts.map(p=>{const x=Math.round(p[0]*c.width),y=Math.round(p[1]*c.height);const d=g.getImageData(x-12,y-12,25,25).data;let s=0;for(let i=0;i<d.length;i+=4)s+=d[i];return Math.round(s/625);})};}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={"width":390,"height":844},service_workers="block")
        pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: m.type=="error" and errs.append(m.text))
        await pg.goto(f"http://localhost:{P}/kenttalomake.html"); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(400)
        async with pg.expect_file_chooser() as fc: await pg.click("text=Tuo lähtötietopaketti")
        await (await fc.value).set_files(ZIP); await pg.wait_for_timeout(2500)
        await pg.locator(".kl-kaanna").scroll_into_view_if_needed(); await pg.locator(".kl-kaanna").screenshot(path=OUT+"/80_kaanna_muokkaus.png")
        await pg.evaluate("project.tutkija='T';project.kl.muokkaus=false;view='project';render()"); await pg.wait_for_timeout(800)
        # testidata: kirjaus kohdassa, LK, merkintä
        await pg.evaluate("""(()=>{const t=project.kl.tilat.find(t=>t.tunnus==='104');entries.push({id:'e1',author:'T',methodId:'aisti',values:{__tila:t.id},photos:[],marker:{x:t.pos.x,y:t.pos.y+0.02,page:1}});
          project.kl.lampo.pisteet.push({id:'l1',nro:1,sivu:1,x:0.3,y:0.5,suunta:0,tilaId:null,kamera:'',huomio:''});
          planMarkup.shapes.push({id:'s1',page:1,type:'rect',pts:[[10,10],[60,40]],stroke:'#ED1C24',width:1.5});render();})()""")
        alku=json.loads(await pg.evaluate("JSON.stringify({t:project.kl.tilat.slice(0,8).map(t=>[t.pos.x,t.pos.y]),m:entries[0].marker,l:project.kl.lampo.pisteet[0],s:planMarkup.shapes[0].pts})"))
        n0=await pg.evaluate(NAYTE,alku["t"])
        await pg.locator(".kl-pk").screenshot(path=OUT+"/81_ennen.png")
        for aste in [90,180,270]:
            await pg.evaluate(f"KLNakymat.kaannaPohja(1,{aste})"); await pg.wait_for_timeout(1500)
            nyt=json.loads(await pg.evaluate("JSON.stringify({t:project.kl.tilat.slice(0,8).map(t=>[t.pos.x,t.pos.y]),m:entries[0].marker,l:project.kl.lampo.pisteet[0],s:planMarkup.shapes[0].pts})"))
            n1=await pg.evaluate(NAYTE,nyt["t"])
            print(aste, "koko",(n0["w"],n0["h"]),"→",(n1["w"],n1["h"]), "näyte ennen",n0["n"],"jälkeen",n1["n"], "LK",nyt["l"]["x"].__round__(3),nyt["l"]["y"].__round__(3),nyt["l"]["suunta"])
            await pg.locator(".kl-pk").screenshot(path=OUT+f"/82_kaannetty_{aste}.png")
        # 90+180+270 = 540 = 180 → kierretään vielä 180, jolloin alkutilanne
        await pg.evaluate("KLNakymat.kaannaPohja(1,180)"); await pg.wait_for_timeout(1500)
        loppu=json.loads(await pg.evaluate("JSON.stringify({t:project.kl.tilat.slice(0,8).map(t=>[t.pos.x,t.pos.y]),m:entries[0].marker,l:project.kl.lampo.pisteet[0],s:planMarkup.shapes[0].pts})"))
        ero=max(abs(a-b) for x,y in zip(alku["t"],loppu["t"]) for a,b in zip(x,y))
        print("palautus alkuun: tilat ero",ero,"kohta",alku["m"],loppu["m"],"merkintä",alku["s"],loppu["s"],"LK suunta",loppu["l"]["suunta"])
        # säilyy uudelleenlatauksessa
        await pg.evaluate("KLNakymat.kaannaPohja(1,90)"); await pg.wait_for_timeout(1200)
        await pg.reload(); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(1000)
        print("latauksen jälkeen",await pg.evaluate("(async()=>{const d=await getPdfDocument(floorPlanBlob);const v=(await d.getPage(1)).getViewport({scale:1});return [Math.round(v.width),Math.round(v.height), entries[0].marker.x.toFixed(3)]})()"))
        await pg.click(".kl-pk [data-kaanna]"); await pg.wait_for_timeout(400); await pg.screenshot(path=OUT+"/83_valikko.png")
        print("errs",errs); await b.close()
    srv.terminate()
asyncio.run(main())
