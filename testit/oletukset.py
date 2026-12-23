import asyncio, subprocess, sys, time, os, json
from playwright.async_api import async_playwright
T=os.path.dirname(os.path.abspath(__file__)); J=os.path.dirname(T); P=8957
srv=subprocess.Popen([sys.executable,"-m","http.server",str(P)],cwd=J,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
VANHA=open(T+"/data/vanha-puhelin.json",encoding="utf8").read()
OMA=json.dumps(json.load(open(J+"/tyokalut/pbm-menetelmat.json",encoding="utf8"))["methods"])
async def avaa(b, init=None):
    ctx=await b.new_context(viewport={"width":390,"height":844},service_workers="block")
    if init: await ctx.add_init_script(init)
    pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: errs.append(m.text) if m.type=="error" else None)
    await pg.goto(f"http://localhost:{P}/kenttalomake.html"); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(800)
    return ctx,pg,errs
NIMET="JSON.stringify(METHODS.map(m=>m.id+':'+m.name))"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        # 1) uusi laite
        ctx,pg,errs=await avaa(b)
        l=json.loads(await pg.evaluate(NIMET)); print("UUSI",len(l)); print(" ",l)
        # kenttä: ohjepainikkeet piilossa (ei PDF:iä), muu-haku
        await pg.evaluate("view='methodSelect';render()"); await pg.wait_for_timeout(300)
        await pg.fill(".kl-haku","xyzzy"); await pg.wait_for_timeout(300)
        print("  haku ei osumia ->", await pg.locator(".kl-tulokset .kl-mrivi").all_inner_texts())
        print("  ratkaise:", await pg.evaluate("JSON.stringify(['muu','vetokoe','ilmamaara','paine','nayte','markatila'].map(x=>[x,KLT.ratkaise(x)]))"))
        print("  paketista:", await pg.evaluate("JSON.stringify([['paine','paine'],['ilmamaara','ilmamaara'],['vetokoe','vetokoe'],['tiiviys','tiiviys'],['xx','Kuitumittaus']].map(([a,b])=>[a,KLT.menetelmaPaketista(a,b)]))"))
        print("  errs",[e for e in errs if "Service Worker" not in e]); await ctx.close()
        # 2) vanha puhelin: vanhat oletukset + Kirjuri, käytössä ilmamaara-kirjaus
        init="""if(!localStorage.getItem('t0')){localStorage.setItem('t0','1');localStorage.setItem('kenttalomake_custom_methods_v1',%s);localStorage.setItem('kl2.menetelmat.lisatty',JSON.stringify(%s));}""" % (json.dumps(VANHA), json.dumps([m["id"] for m in json.loads(VANHA)[9:]]))
        ctx,pg,errs=await avaa(b,init)
        l=json.loads(await pg.evaluate(NIMET)); print("VANHA PUHELIN",len(l)); print(" ",l)
        # käytetty kirjaus: lisää submissions-riviin ilmamaara ja tarkista toisessa ajossa
        await ctx.close()
        init2=init.replace("localStorage.setItem('t0','1');","localStorage.setItem('t0','1');window.__lisaaKaytto=1;")
        ctx=await b.new_context(viewport={"width":390,"height":844},service_workers="block")
        await ctx.add_init_script(init)
        pg=await ctx.new_page(); await pg.goto(f"http://localhost:{P}/index.html"); await pg.wait_for_timeout(1500)
        await pg.evaluate("""(async()=>{const r=await PaikallinenTallennus.lueTaulu('submissions'); r.push({id:'testi1',form_key:'kenttalomake',data:{entries:[{id:'e1',methodId:'ilmamaara',values:{}}]}}); await PaikallinenTallennus.kirjoitaTaulu('submissions',r);})()""")
        await pg.goto(f"http://localhost:{P}/kenttalomake.html"); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(800)
        l=json.loads(await pg.evaluate(NIMET)); print("VANHA PUHELIN, ilmamaara käytössä",len(l)); print("  ilmamaara säilyi:", any(x.startswith("ilmamaara:") for x in l), " vetokoe pois:", not any(x.startswith("vetokoe:") for x in l))
        await pg.reload(); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(500)
        print("  uudelleenlataus:", len(json.loads(await pg.evaluate(NIMET))))
        await ctx.close()
        # 3) tietokone: omat 10 menetelmää tallessa
        init3="""if(!localStorage.getItem('t0')){localStorage.setItem('t0','1');localStorage.setItem('kenttalomake_custom_methods_v1',%s);}""" % json.dumps(OMA)
        ctx,pg,errs=await avaa(b,init3)
        l=json.loads(await pg.evaluate(NIMET)); print("TIETOKONE",len(l)); print(" ",l[:11])
        print("  errs",[e for e in errs if "Service Worker" not in e]); await ctx.close()
        await b.close()
    srv.terminate()
asyncio.run(main())
