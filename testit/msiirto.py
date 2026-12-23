import asyncio, subprocess, sys, time, os, json
from playwright.async_api import async_playwright
T=os.path.dirname(os.path.abspath(__file__)); J=os.path.dirname(T); OUT=T+"/kuvat"; P=8953
os.makedirs(OUT,exist_ok=True)
srv=subprocess.Popen([sys.executable,"-m","http.server",str(P)],cwd=J,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
TUONTI=OUT+"/tuonti_menetelmat.json"
async def avaa(ctx):
    pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    await pg.goto(f"http://localhost:{P}/kenttalomake.html"); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(500)
    return pg, errs
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        # 1) "puhelin": oletukset + Kirjurin menetelmät
        ctx=await b.new_context(viewport={"width":390,"height":844},service_workers="block",accept_downloads=True)
        pg,errs=await avaa(ctx)
        print("puhelin alussa:", await pg.evaluate("METHODS.length"))
        # tuontitiedosto: tietokoneen omat versiot (lomakepohjien varmuuskopion muodossa)
        tiedosto=await pg.evaluate("""(()=>{
          const aisti=cloneMethods([METHODS.find(m=>m.id==='aisti')])[0]; aisti.fields.push({id:'oma',label:'Oma lisäkenttä',type:'text'});
          const puu={id:'custom_puu_1',name:'Puun kosteusmittaus',short:'Puu',fields:[{id:'mittari',label:'Mittari (oma)',type:'text'},{id:'arvo',label:'Lukema p-%',type:'number'}]};
          const oma={id:'custom_oma',name:'Oma testimenetelmä',short:'Oma',fields:[{id:'x',label:'X',type:'text'}]};
          return {format:'pbm-lomakepohjat-varmuuskopio',version:2,forms:[],kenttalomake:{methods:[aisti,puu,oma],osiot:[]}};
        })()""")
        json.dump(tiedosto,open(TUONTI,"w"),ensure_ascii=False)
        await pg.evaluate("view='methodsManage';render()"); await pg.wait_for_timeout(600)
        await pg.screenshot(path=OUT+"/m1_menetelmat.png",full_page=True)
        async with pg.expect_file_chooser() as fc: await pg.click("[data-tuo]")
        await (await fc.value).set_files(TUONTI); await pg.wait_for_timeout(800)
        print("vahvistus:", (await pg.locator(".aui-dialog").inner_text()).replace("\n"," | ")[:600])
        await pg.locator(".aui-dialog button", has_text="Tuo menetelmät").click(); await pg.wait_for_timeout(800)
        r=await pg.evaluate("""JSON.stringify({n:METHODS.length, aisti:METHODS.find(m=>m.id==='aisti').fields.some(f=>f.id==='oma'),
           puu:METHODS.filter(m=>m.name==='Puun kosteusmittaus').map(m=>[m.id,m.fields.map(f=>f.label)]), oma:METHODS.some(m=>m.name==='Oma testimenetelmä'),
           tallessa:JSON.parse(localStorage.getItem('kenttalomake_custom_methods_v1')).length})""")
        print("tuonnin jälkeen:", r)
        await pg.reload(); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(500)
        print("uudelleenlatauksen jälkeen:", await pg.evaluate("[METHODS.length, METHODS.filter(m=>m.name==='Puun kosteusmittaus').length]"))
        await pg.evaluate("view='methodsManage';render()"); await pg.wait_for_timeout(400)
        async with pg.expect_download() as dl: await pg.click("[data-vie]")
        d=await dl.value; await d.save_as(OUT+"/vienti_menetelmat.json")
        v=json.load(open(OUT+"/vienti_menetelmat.json")); print("vienti:", v["format"], len(v["methods"]))
        print("errs",errs); await ctx.close()
        # 2) laite, jolla on oma saman niminen menetelmä ennen Kirjurin lisäystä
        ctx=await b.new_context(viewport={"width":390,"height":844},service_workers="block")
        await ctx.add_init_script("""if(!localStorage.getItem('t_init')){localStorage.setItem('t_init','1');localStorage.removeItem('kl2.menetelmat.lisatty');
          localStorage.setItem('kenttalomake_custom_methods_v1',JSON.stringify([{id:'aisti',name:'Aistinvarainen tarkastelu',fields:[]},{id:'custom_puu_1',name:'Puun kosteusmittaus',fields:[{id:'a',label:'A',type:'text'}]}]));}""")
        pg,errs=await avaa(ctx)
        print("oma ensin:", await pg.evaluate("JSON.stringify([METHODS.length, METHODS.filter(m=>m.name==='Puun kosteusmittaus').map(m=>m.id)])"))
        print("errs",errs); await b.close()
    srv.terminate()
asyncio.run(main())
