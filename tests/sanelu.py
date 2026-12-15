import asyncio, subprocess, sys, time, os, json
from playwright.async_api import async_playwright
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),"kuvat"); os.makedirs(OUT, exist_ok=True)
srv=subprocess.Popen([sys.executable,"-m","http.server","8912"],cwd=os.path.dirname(os.path.dirname(os.path.abspath(__file__))),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
U="http://localhost:8912/index.html"; fails=[]
def check(n,c,i=""):
  print(("OK   " if c else "FAIL ")+n, "" if c else i)
  if not c: fails.append(n)
VALE = """(() => { Dictation.prototype.start = function () { this.active = true; this.onState('listening'); const self = this;
  setTimeout(() => { self.onPreview(window.__sanelu); }, 30);
  setTimeout(() => { self.active = false; self.onCommit(window.__sanelu); self.onState('stopped'); }, 120); };
  Dictation.prototype.stop = function () {}; })()"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"])
    ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,service_workers="block",permissions=["camera","microphone"])
    pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    async def shot(n, full=True):
      await pg.wait_for_timeout(400)
      h=await pg.evaluate("document.documentElement.scrollHeight")
      if full and h>844: await pg.set_viewport_size({"width":390,"height":min(h,4000)}); await pg.wait_for_timeout(300)
      await pg.screenshot(path=f"{OUT}/{n}.png"); await pg.set_viewport_size({"width":390,"height":844})
    await pg.goto(U); await pg.wait_for_timeout(800)
    await pg.evaluate("indexedDB.deleteDatabase('kenttalomake-demo')"); await pg.reload(); await pg.wait_for_timeout(1000)
    await pg.evaluate(VALE)
    async with pg.expect_file_chooser() as fc: await pg.click("[data-paketti]")
    await (await fc.value).set_files("/home/claude/testi/lahtotiedot-HARJOITUS_PBM_1krs.zip"); await pg.wait_for_timeout(2500)
    await pg.click(".kl-panel [data-close]"); await pg.wait_for_timeout(800)
    await pg.fill("#ktutkija","Testi Tutkija"); await pg.click("[data-a=kvalmis]"); await pg.wait_for_timeout(600)
    # 1. Sanelu menetelmävalinnassa
    await pg.click("[data-f=uusi]"); await pg.wait_for_timeout(800)
    await pg.evaluate("window.__sanelu = 'Pintakosteuskartoitus pesuhuone 126 lattiakaivon ympäristössä 45, vertailu kuivasta kohdasta 12'")
    await pg.click("[data-mic]"); await pg.wait_for_timeout(1800)
    r=await pg.evaluate("(()=>{const h=App.S.havainnot[0]; return h && {m:h.menetelma, tila:App.Model.tilaNimi(App.Model.tila(h.sijainti.tilaId)), k:h.kentat, hash:location.hash}})()")
    print(json.dumps(r,ensure_ascii=False))
    check("sanelu: menetelmä pintakosteus", r and r["m"]=="pintakosteus", r)
    check("sanelu: tila 126", r and r["tila"].startswith("126"), r)
    check("sanelu: lomake avautui", r and "/h/" in r["hash"], r)
    await shot("30_pk_sanelusta")
    # 2. Kamera + sanelu uuteen kirjaukseen (Kuva ensin)
    await pg.click("#tbBack"); await pg.wait_for_timeout(800)
    await pg.click("[data-f=kuva]"); await pg.wait_for_timeout(1500)
    await pg.click("[data-c=shot]"); await pg.wait_for_timeout(800)
    await pg.evaluate("window.__sanelu = 'Paine-eromittaus luokka 110 miinus 3,2 pascalia ulkoilmaan nähden'")
    await pg.click("[data-mic]"); await pg.wait_for_timeout(1500)
    await shot("31_kamera_sanelu", False)
    await pg.click("[data-c=valmis]"); await pg.wait_for_timeout(1500)
    r=await pg.evaluate("(()=>{const h=App.S.havainnot.find(x=>x.menetelma==='paine'); return h && {tila:App.Model.tilaNimi(App.Model.tila(h.sijainti.tilaId)), k:h.kentat, kuvat:h.kuvat.length, hash:location.hash}})()")
    print(json.dumps(r,ensure_ascii=False))
    check("kamera+sanelu: paine-ero, tila 110, kuva", r and r["tila"].startswith("110") and r["kuvat"]==1 and "/h/" in r["hash"], r)
    await shot("32_paine")
    # 3. Sanelu lomakkeella täydentää kentän
    await pg.evaluate("window.__sanelu = 'mittalaite TSI 9565'")
    await pg.click("[data-mic]"); await pg.wait_for_timeout(1500)
    print(await pg.evaluate("JSON.stringify(App.S.havainnot.find(x=>x.menetelma==='paine').kentat)"))
    check("ei JS-virheitä", not errs, errs[:3])
    await b.close()
  srv.terminate(); print("FAILS", fails)
asyncio.run(main())
