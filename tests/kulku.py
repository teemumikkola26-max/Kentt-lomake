import asyncio, subprocess, sys, time, os, json, zipfile, io
from playwright.async_api import async_playwright
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),"kuvat"); os.makedirs(OUT, exist_ok=True)
srv=subprocess.Popen([sys.executable,"-m","http.server","8910"],cwd=os.path.dirname(os.path.dirname(os.path.abspath(__file__))),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
U="http://localhost:8910/index.html"; fails=[]
def check(n,c,i=""):
  print(("OK   " if c else "FAIL ")+n, "" if c else i)
  if not c: fails.append(n)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"])
    ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,service_workers="block",permissions=["camera","microphone"],accept_downloads=True)
    await ctx.add_init_script("try{if(!sessionStorage.getItem('x')){localStorage.clear();sessionStorage.setItem('x','1')}}catch(e){}")
    pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: errs.append("c:"+m.text) if m.type=="error" else None)
    async def shot(n, full=True):
      await pg.wait_for_timeout(400)
      h=await pg.evaluate("document.documentElement.scrollHeight")
      if full and h>844: await pg.set_viewport_size({"width":390,"height":min(h,4000)}); await pg.wait_for_timeout(300)
      await pg.screenshot(path=f"{OUT}/{n}.png"); await pg.set_viewport_size({"width":390,"height":844})
    await pg.goto(U); await pg.wait_for_timeout(1000)
    await pg.evaluate("indexedDB.deleteDatabase('kenttalomake-demo')"); await pg.reload(); await pg.wait_for_timeout(1000)
    async with pg.expect_file_chooser() as fc: await pg.click("[data-paketti]")
    await (await fc.value).set_files("/home/claude/testi/lahtotiedot-HARJOITUS_PBM_1krs.zip"); await pg.wait_for_timeout(2500)
    await shot("10_tuotu_panel", False)
    await pg.click(".kl-panel [data-close]"); await pg.wait_for_timeout(1000)
    await pg.fill("#ktutkija","Testi Tutkija"); await pg.click("[data-a=kvalmis]"); await pg.wait_for_timeout(800)
    await shot("11_kohde")
    # Tarkistuslistan RH-rivi -> RH-lomake
    await pg.click(".sp-item:has-text('RH-mittaus')"); await pg.wait_for_timeout(1200)
    check("RH-lomake avautui", "RH-mittaus" in await pg.inner_text("#topTitle"), await pg.inner_text("#topTitle"))
    await shot("12_rh_lomake")
    # Kirjoitettu teksti tulkitaan kuten sanelu
    await pg.fill("[data-sanelu]", "Luokka 110 porareikä 30 mm suhteellinen kosteus 82 % lämpötila 20,5 astetta, tasaantumisaika 1 h")
    await pg.dispatch_event("[data-sanelu]","change"); await pg.wait_for_timeout(1200)
    r=await pg.evaluate("(()=>{const h=App.S.havainnot[0]; return h && {nro:h.nro, tila:App.Model.tilaNimi(App.Model.tila(h.sijainti.tilaId)), k:h.kentat, auto:h.auto}})()")
    print(json.dumps(r,ensure_ascii=False)[:600])
    check("tila 110 tunnistettiin tekstistä", r and r["tila"].startswith("110"), r)
    await shot("13_rh_taytetty")
    # Kamera: 2 kuvaa
    await pg.click("[data-f=kamera]"); await pg.wait_for_timeout(1800)
    await shot("14_kamera", False)
    await pg.click("[data-c=shot]"); await pg.wait_for_timeout(900); await pg.click("[data-c=shot]"); await pg.wait_for_timeout(900)
    await pg.click("[data-c=valmis]"); await pg.wait_for_timeout(1200)
    n=await pg.evaluate("App.S.havainnot[0].kuvat.length"); check("2 kuvaa kirjauksessa", n==2, n)
    # Tallenna + uusi
    await pg.click("[data-f=seuraava]"); await pg.wait_for_timeout(800)
    if await pg.locator(".aui-dialog").count(): 
      await shot("15_puuttuu", False); await pg.click(".aui-dialog button:has-text('Tallenna silti')"); await pg.wait_for_timeout(1000)
    r=await pg.evaluate("(()=>({hash:location.hash, t:document.getElementById('topTitle').textContent, tun:(document.querySelector('#fld_tunnus')||{}).value}))()")
    check("Tallenna + uusi: uusi RH-lomake, tunnus M2 (PBM:n mittauspiste)", "uusi" in r["hash"] and r["tun"]=="M2", r)
    await shot("16_seuraava")
    await pg.click("#tbBack"); await pg.wait_for_timeout(1000)
    # Uusi kirjaus -> menetelmä
    await pg.click("[data-f=uusi]"); await pg.wait_for_timeout(1000)
    await shot("17_menetelma")
    await pg.click(".method-tile:has-text('Rakenneavaus')"); await pg.wait_for_timeout(1000)
    await pg.click("[data-a=tila]"); await pg.wait_for_timeout(800)
    await shot("18_tila", False)
    # napautus pohjakuvaan tilan 129 kohdalle
    box=await pg.locator(".kl-pohja").bounding_box()
    await pg.mouse.click(box["x"]+0.328*box["width"], box["y"]+0.265*box["height"]); await pg.wait_for_timeout(900)
    t=await pg.inner_text(".kl-tilanappi"); check("pohjakuvan napautus valitsi 129", "129" in t, t)
    await pg.fill("[data-sanelu]","Ulkoseinän alaohjauspuu tummunut, mineraalivilla kostea. Kerrokset: kipsilevy 13, mineraalivilla 100, tuulensuoja.")
    await pg.dispatch_event("[data-sanelu]","change"); await pg.wait_for_timeout(1000)
    await shot("19_avaus")
    await pg.click("[data-ali=nayte]"); await pg.wait_for_timeout(1000)
    r=await pg.evaluate("(()=>({t:document.getElementById('topTitle').textContent, tun:(document.querySelector('#fld_tunnus')||{}).value, emo:(document.querySelector('.kl-kohtatieto')||{}).textContent}))()")
    print(r); check("näyte avauksesta: emo näkyy", r["emo"] and "Osa kirjausta" in "".join(await pg.locator(".kl-kohtatieto").all_inner_texts()), r)
    await shot("20_nayte")
    await pg.click("[data-f=tallenna]"); await pg.wait_for_timeout(700)
    if await pg.locator(".aui-dialog").count(): await pg.click(".aui-dialog button:has-text('Tallenna silti')"); await pg.wait_for_timeout(900)
    await shot("21_kohde_kirjaukset")
    # Kuva ensin
    await pg.click("[data-f=kuva]"); await pg.wait_for_timeout(1500)
    await pg.click("[data-c=shot]"); await pg.wait_for_timeout(900); await pg.click("[data-c=valmis]"); await pg.wait_for_timeout(1200)
    check("Kuva ensin -> menetelmävalinta", "/uusi" in await pg.evaluate("location.hash"))
    await shot("22_kuva_ensin")
    await pg.click(".method-tile:has-text('Aistinvarainen')"); await pg.wait_for_timeout(1200)
    n=await pg.evaluate("App.S.havainnot.find(h=>h.menetelma==='aisti').kuvat.length"); check("kuva siirtyi aistinvaraiseen", n==1, n)
    await pg.click("#tbBack"); await pg.wait_for_timeout(900)
    # Vienti
    await pg.click("[data-f=vie]"); await pg.wait_for_timeout(700)
    await shot("23_vie_puutteet", False)
    async with pg.expect_download() as dl:
      if await pg.locator(".aui-dialog").count(): await pg.click(".aui-dialog button:has-text('Vie silti')")
    d=await dl.value
    path=await d.path(); z=zipfile.ZipFile(path); names=z.namelist(); print(names[:20])
    j=json.loads(z.read("havainnot.json")); check("paketissa havainnot ja kuvat", len(j["havainnot"])>=4 and any(n.startswith("kuvat/") for n in names), len(j["havainnot"]))
    open(os.path.join(OUT,"paketti.zip"),"wb").write(open(path,"rb").read())
    print(errs[:10]); check("ei JS-virheitä", not errs, errs[:3])
    await b.close()
  srv.terminate(); print("FAILS", fails)
asyncio.run(main())
