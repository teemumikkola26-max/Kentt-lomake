import asyncio, subprocess, sys, time, os
from playwright.async_api import async_playwright
T=os.path.dirname(os.path.abspath(__file__)); J=os.path.dirname(T); P=8938
srv=subprocess.Popen([sys.executable,"-m","http.server",str(P)],cwd=J,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ZIP="/home/claude/kl2/testit/lahtotiedot-HARJOITUS_PBM_1krs.zip"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={"width":390,"height":844},service_workers="block",has_touch=True,is_mobile=True)
        pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
        await pg.goto(f"http://localhost:{P}/kenttalomake.html"); await pg.wait_for_function("!document.getElementById('bootSplash')",timeout=20000); await pg.wait_for_timeout(400)
        async with pg.expect_file_chooser() as fc: await pg.click("text=Tuo lähtötietopaketti")
        await (await fc.value).set_files(ZIP); await pg.wait_for_timeout(2500)
        await pg.select_option("#p_tutkija","__uusi"); await pg.fill("#klUusiT","T T"); await pg.click(".kl-uusi-tutkija [data-o]"); await pg.click("#p_done"); await pg.wait_for_timeout(1200)
        await pg.locator(".kl-pk .kl-pkz").scroll_into_view_if_needed(); await pg.wait_for_timeout(300)
        bb=await pg.locator(".kl-pk .kl-pkz").bounding_box(); cx=bb["x"]+bb["width"]/2; cy=bb["y"]+bb["height"]/2
        cdp=await ctx.new_cdp_session(pg)
        async def touch(t,pts): await cdp.send("Input.dispatchTouchEvent",{"type":t,"touchPoints":[{"x":x,"y":y,"id":i} for i,(x,y) in enumerate(pts)]})
        await touch("touchStart",[(cx-30,cy),(cx+30,cy)])
        for k in range(1,11): await touch("touchMove",[(cx-30-k*8,cy),(cx+30+k*8,cy)]); await pg.wait_for_timeout(20)
        await touch("touchEnd",[]); await pg.wait_for_timeout(600)
        print("nipistys",await pg.evaluate("[getComputedStyle(document.querySelector('.kl-pk .klp')).transform, view]"))
        # yhden sormen siirto
        await touch("touchStart",[(cx,cy)]); 
        for k in range(1,8): await touch("touchMove",[(cx-k*10,cy)]); await pg.wait_for_timeout(20)
        await touch("touchEnd",[]); await pg.wait_for_timeout(600)
        print("siirto",await pg.evaluate("[getComputedStyle(document.querySelector('.kl-pk .klp')).transform, view]"))
        await pg.touchscreen.tap(cx,cy); await pg.wait_for_timeout(600); print("napautus",await pg.evaluate("view"))
        print("errs",errs); await b.close()
    srv.terminate()
asyncio.run(main())
