import asyncio, subprocess, sys, time, os, json
from playwright.async_api import async_playwright
T=os.path.dirname(os.path.abspath(__file__)); J=os.path.dirname(T); OUT=T+"/kuvat"; P=8943
srv=subprocess.Popen([sys.executable,"-m","http.server",str(P)],cwd=J,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ZIP="/home/claude/kl2/testit/lahtotiedot-HARJOITUS_PBM_1krs.zip"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={"width":390,"height":844},service_workers="block",has_touch=True)
        pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: m.type=="error" and errs.append(m.text))
        await pg.goto(f"http://localhost:{P}/kenttalomake.html"); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(400)
        async with pg.expect_file_chooser() as fc: await pg.click("text=Tuo lähtötietopaketti")
        await (await fc.value).set_files(ZIP); await pg.wait_for_timeout(2500)
        await pg.evaluate("project.tutkija='T';project.kl.muokkaus=false;planMarkup.shapes.push({id:'s1',page:1,type:'rect',pts:[[200,150],[330,230]],stroke:'#ED1C24',width:3,fill:'#ED1C24',fillOpacity:.3});view='project';render()")
        await pg.wait_for_timeout(600)
        pos=lambda: pg.evaluate("JSON.stringify(planMarkup.shapes[0].pts)")
        async def avaa():
            await pg.click("text=Piirrä ja merkitse"); await pg.wait_for_timeout(1500)
        async def keski():
            bb=await pg.locator(".pm-stage [data-id='s1']").first.bounding_box(); return bb["x"]+bb["width"]/2, bb["y"]+bb["height"]/2
        async def veda(x,y):
            await pg.mouse.move(x,y); await pg.mouse.down(); await pg.mouse.move(x+40,y+30,steps=8); await pg.mouse.up(); await pg.wait_for_timeout(300)
        await avaa(); await pg.screenshot(path=OUT+"/95_lukittu.png")
        print("lukko näkyy", await pg.locator('[data-a="lukko"]').is_visible(), await pg.locator('[data-a="lukko"]').inner_text())
        x,y=await keski(); await pg.mouse.click(x,y); await pg.wait_for_timeout(300)
        print("lukittu: valinta", await pg.locator('[data-c="siirra"]').count())
        await veda(x,y)
        await pg.click('[data-a="lukko"]'); await pg.wait_for_timeout(300)
        x,y=await keski(); await pg.mouse.click(x,y); await pg.wait_for_timeout(300)
        print("auki: valittu, siirrä-painike", await pg.locator('[data-c="siirra"]').count())
        x,y=await keski(); await veda(x,y)
        await pg.click('[data-a="save"]'); await pg.wait_for_timeout(600)
        print("veto ilman Siirrä → pts", await pos())
        await avaa(); await pg.click('[data-a="lukko"]'); await pg.wait_for_timeout(200)
        x,y=await keski(); await pg.mouse.click(x,y); await pg.wait_for_timeout(300)
        await pg.click('[data-c="siirra"]'); await pg.wait_for_timeout(200); await pg.screenshot(path=OUT+"/96_siirto.png")
        x,y=await keski(); await veda(x,y)
        await pg.click('[data-a="save"]'); await pg.wait_for_timeout(800)
        print("Siirrä-tilassa veto → pts", await pos())
        print("errs",errs); await b.close()
    srv.terminate()
asyncio.run(main())
