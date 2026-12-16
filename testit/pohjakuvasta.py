import asyncio, subprocess, sys, time, os, json
from playwright.async_api import async_playwright
T=os.path.dirname(os.path.abspath(__file__)); J=os.path.dirname(T); OUT=T+"/kuvat"; P=8946
srv=subprocess.Popen([sys.executable,"-m","http.server",str(P)],cwd=J,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
KUVA=T+"/data/pohja_valokuva.jpg"; tieto=json.load(open(T+"/data/pohja_valokuva.json"))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={"width":390,"height":844},service_workers="block")
        pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: m.type=="error" and errs.append(m.text))
        await pg.goto(f"http://localhost:{P}/kenttalomake.html"); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(400)
        await pg.click("[data-ilman]"); await pg.wait_for_timeout(300)
        await pg.select_option("#klRap","katselmus"); await pg.fill("#p_nimi","Kuvapohja")
        await pg.select_option("#p_tutkija","__uusi"); await pg.fill("#klUusiT","T T"); await pg.click(".kl-uusi-tutkija [data-o]")
        print("muokkaus: kuvanapit", await pg.locator(".kl-pk-kuvasta").count())
        await pg.click("#p_done"); await pg.wait_for_timeout(600)
        await pg.screenshot(path=OUT+"/b0_ei_pohjaa.png")
        print("kohdesivu: kuvanapit", await pg.locator(".kl-pk .kl-pk-kuvasta").count())
        await pg.locator(".kl-pk .kl-pk-kuvasta input").nth(1).set_input_files(KUVA); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=OUT+"/b1_rajaus_alku.png")
        # vedetään kulmat paperin kulmiin
        geo=await pg.evaluate("(()=>{const a=document.querySelector('.kl-rajaus-alue').getBoundingClientRect();const c=document.querySelector('.kl-rajaus-alue canvas');const r=c.getBoundingClientRect();return {cx:r.left,cy:r.top,cw:r.width,ch:r.height}})()")
        sk=geo["cw"]/tieto["size"][0]
        kahvat=await pg.evaluate("[...document.querySelectorAll('.kl-rajaus-kahva')].map(k=>{const r=k.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})")
        for i,(qx,qy) in enumerate(tieto["quad"]):
            x0,y0=kahvat[i]; x1,y1=geo["cx"]+qx*sk, geo["cy"]+qy*sk
            await pg.mouse.move(x0,y0); await pg.mouse.down(); await pg.mouse.move(x1,y1,steps=10); await pg.mouse.up(); await pg.wait_for_timeout(100)
        await pg.screenshot(path=OUT+"/b2_rajaus_kulmat.png")
        await pg.click(".kl-rajaus-ok"); await pg.wait_for_timeout(4000)
        print("pohjakuva", await pg.evaluate("(async()=>{if(!floorPlanBlob)return null;const d=await getPdfDocument(floorPlanBlob);const v=(await d.getPage(1)).getViewport({scale:1});return [floorPlanBlob.type, Math.round(v.width), Math.round(v.height), Math.round(floorPlanBlob.size/1024)+' kt']})()"))
        await pg.wait_for_timeout(800); await pg.screenshot(path=OUT+"/b3_kohdesivu.png", full_page=True)
        import base64
        b64=await pg.evaluate("(async()=>{const d=await getPdfDocument(floorPlanBlob);const pg=await d.getPage(1);const vp=pg.getViewport({scale:1.2});const c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;return c.toDataURL('image/png').split(',')[1]})()")
        open(OUT+"/b4_tulos.png","wb").write(base64.b64decode(b64))
        # napautus pohjakuvaan aloittaa kirjauksen
        await pg.locator(".kl-pk canvas").scroll_into_view_if_needed(); bb=await pg.locator(".kl-pk canvas").bounding_box()
        await pg.mouse.click(bb["x"]+bb["width"]*0.4, bb["y"]+bb["height"]*0.4); await pg.wait_for_timeout(600)
        print("napautus →", await pg.evaluate("view"))
        print("errs",errs); await b.close()
    srv.terminate()
asyncio.run(main())
