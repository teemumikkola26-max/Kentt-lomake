"""Keksitty harjoituskohde Kirjurin testeihin ja näkymäkatselmukseen. Ei asiakastietoja.
Yksi kerros, 39 tilaa (101–139), pohjakuva PNG, tilojen alueet ja ovet, mittakaava.
Ajo: python3 tools/tee_harjoitus.py  (tulos /home/claude/testi tai HARJOITUS_HAKEMISTO)"""
import json, os, zipfile
HAK = os.environ.get("HARJOITUS_HAKEMISTO", "/home/claude/testi"); os.makedirs(HAK, exist_ok=True)
PK = os.path.join(HAK, "Pohjakuva_HARJOITUS_1krs.png")
from PIL import Image, ImageDraw, ImageFont
W, H = 2400, 1500
# (tunnus, nimi, x0, y0, x1, y1) 0–1 sivun koordinaateissa
Y = [(0.06, 0.30), (0.36, 0.58), (0.63, 0.80)]
top = [("125", "Varasto", .05, .11), ("126", "Pesuhuone", .11, .17), ("127", "WC", .17, .21), ("128", "Siivous", .21, .26),
       ("129", "Luokka 1", .26, .38), ("131", "Luokka 2", .38, .47), ("132", "Ryhmätila", .47, .56), ("133", "Luokka 3", .56, .65),
       ("134", "Luokka 4", .65, .74), ("135", "Opettajainhuone", .74, .83), ("136", "Työhuone", .83, .89), ("137", "Arkisto", .89, .95)]
mid = [("117", "Tekninen tila", .05, .12), ("116", "Pukuhuone", .12, .19), ("118", "Luokka 5", .19, .28), ("119", "Porrashuone", .28, .36),
       ("110", "Luokka 6", .36, .44), ("107", "Kirjasto", .44, .52), ("106", "Lämmönjakohuone", .52, .60), ("105", "Kuraattori", .60, .68),
       ("104", "Terveydenhoitaja", .68, .76), ("103", "Rehtori", .76, .84), ("102", "Kanslia", .84, .90), ("138", "Kopiohuone", .90, .95)]
bot = [("101", "Ulkovarasto", .05, .09), ("139", "Sähkötila", .09, .13), ("108", "Eteinen", .13, .21), ("109", "Tuulikaappi", .21, .27),
       ("111", "Ruokasali", .27, .35), ("113", "Keittiö", .35, .43), ("114", "Kylmiö", .43, .51), ("115", "Astianpesu", .51, .59),
       ("120", "Liikuntasali", .59, .75), ("121", "Välinevarasto", .75, .79), ("124", "Siivouskomero", .79, .83), ("122", "Pukuhuone 2", .83, .89), ("123", "Suihku", .89, .95)]
tilat = []
for rivi, (y0, y1) in zip([top, mid, bot], Y):
    for t, n, x0, x1 in rivi: tilat.append((t, n, x0, y0, x1, y1))
tilat.append(("130", "Aula", .05, .30, .95, .36))
tilat.append(("112", "Huoltokäytävä", .05, .58, .95, .63))
assert len(tilat) == 39 and len({t[0] for t in tilat}) == 39
# Nimen paikka: yläosaan (testit napauttavat kauempana nimestä)
ERIKSEEN = {"130": (.80, .32), "112": (.80, .605), "110": (.388, .405)}
def nimipaikka(t):
    _, _, x0, y0, x1, y1 = t
    if t[0] in ERIKSEEN: return ERIKSEEN[t[0]]
    if y0 == .06: return (round((x0 + x1) / 2, 3), .10)   # ylärivi: nimi ylhäällä (kohdesivun rajaus ulottuu rakennuksen ulkopuolelle)
    return (round((x0 + x1) / 2, 3), round(y0 + min(.045, (y1 - y0) * .3), 3))
ovet = []
for t in tilat:
    tu, _, x0, y0, x1, y1 = t
    xm = round((x0 + x1) / 2, 3)
    if tu in ("130", "112"): continue
    if y0 == .06: ovet.append({"a": tu, "b": "130", "x": xm, "y": .30})
    elif y0 == .36: ovet.append({"a": tu, "b": "130", "x": xm, "y": .36}); ovet.append({"a": tu, "b": "112", "x": xm, "y": .58}) if tu in ("119", "117", "106") else None
    else: ovet.append({"a": tu, "b": "112", "x": xm, "y": .63})
# Pohjakuva
im = Image.new("L", (W, H), 255); d = ImageDraw.Draw(im)
try:
    f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22); fb = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 26)
except Exception: f = fb = ImageFont.load_default()
P = lambda x, y: (x * W, y * H)
for tu, n, x0, y0, x1, y1 in tilat: d.rectangle([*P(x0, y0), *P(x1, y1)], outline=0, width=4)
d.rectangle([*P(.05, .06), *P(.95, .80)], outline=0, width=10)
for o in ovet:   # ovi: kaari huoneen puolella, seinä yhtenäinen (tilan tunnistus kuvasta ei vuoda)
    x, y = P(o["x"], o["y"]); sisaan = -1 if o["y"] in (.30, .58) else 1
    d.arc([x - 40, y - 40, x + 40, y + 40], 180 if sisaan < 0 else 0, 270 if sisaan < 0 else 90, fill=90, width=2)
for t in tilat:
    tu, n = t[0], t[1]; x, y = P(*nimipaikka(t))
    d.text((x, y), tu, font=fb, fill=0, anchor="mm")
    if t[4] - t[2] > .055: d.text((x, y + 28), n, font=f, fill=0, anchor="mm")
d.text(P(.05, .83), "HARJOITUSKOHDE (keksitty)  1. KERROS  1:200", font=fb, fill=0)
d.text(P(.05, .88), "Pohjakuva on piirretty Kirjurin harjoittelua ja testejä varten. Ei todellinen kohde.", font=f, fill=0)
im.save(PK)
L = lambda s, o: {"tiedosto": "Tarjous_HARJOITUS.pdf", "sivu": s, "ote": o}
paketti = {
  "muoto": "kuva-sanelu-lahtotiedot", "versio": 1, "luotu": "2026-12-14",
  "tiedostot": [{"nimi": "Tarjous_HARJOITUS.pdf", "laji": "Tarjous / tutkimussuunnitelma", "kuvaus": "Keksitty harjoitustarjous", "sivuja": 3},
                {"nimi": "Pohjakuva_HARJOITUS_1krs.png", "laji": "Pohjapiirustus", "kuvaus": "1. kerros, harjoituspohja", "sivuja": 1}],
  "kohde": {"nimi": {"arvo": "HARJOITUS PBM 1. krs", "lahde": L(1, "Harjoituskohde"), "varmuus": "varma"},
            "osoite": {"arvo": "Harjoituskatu 1, 96100 Rovaniemi", "lahde": L(1, "Harjoituskatu 1"), "varmuus": "varma"}},
  "raportti": {"arvo": "tutkimusseloste", "lahde": L(1, "kosteus- ja sisäilmatekninen kuntotutkimus"), "varmuus": "varma"},
  "suunnitelma": [
    {"menetelma": "aisti", "kuvaus": "kaikki tilat", "lahde": L(2, "Rakenteiden aistinvarainen tarkastelu kaikissa tiloissa")},
    {"menetelma": "pintakosteus", "kuvaus": "märkätilat 126, 127 ja 123", "lahde": L(2, "Pintakosteuskartoitus märkätiloissa")},
    {"menetelma": "rh", "maara": 4, "kuvaus": "alapohja, luokat 110 ja 118", "lahde": L(2, "RH-mittaukset porareikämenetelmällä 4 kpl")},
    {"menetelma": "avaus", "maara": 2, "naytteet": 2, "kuvaus": "ulkoseinän alaosa, luokat 129 ja 131; materiaalinäyte (mikrobi) avauksista", "lahde": L(2, "Rakenneavaukset 2 kpl, materiaalinäyte jokaisesta avauksesta")},
    {"menetelma": "sisailma", "kuvaus": "luokat 110 ja 129", "lahde": L(2, "Sisäilman olosuhteiden kertamittaus")},
    {"menetelma": "paine", "maara": 5, "kuvaus": "painesuhteet ulkovaipan yli", "lahde": L(2, "Painesuhteiden kertamittaus 5 pistettä")},
    {"menetelma": "nayte", "maara": 2, "kuvaus": "VOC-ilmanäyte, luokat 129 ja 118", "lahde": L(2, "VOC-ilmanäytteet 2 kpl")},
    {"menetelma": "lampokuvaus", "kuvaus": "ulkoseinät sisäpuolelta", "lahde": L(3, "Lämpökuvaus ulkoseinistä")},
    {"menetelma": "ilmamaara", "kuvaus": "luokkien tulo- ja poistoilmamäärät", "lahde": L(3, "Ilmamäärämittaukset luokissa")}],
  "kerrokset": [{"nimi": "1. kerros", "pohjakuva": {"tiedosto": "Pohjakuva_HARJOITUS_1krs.png", "sivu": 1, "leveys_m": 50.0, "pohjoinen": 0}, "mittakaava": "1:200",
    "tilat": [{"tunnus": t[0], "nimi": t[1], "sijainti": dict(zip(("x", "y"), nimipaikka(t))),
               "alue": [[t[2], t[3]], [t[4], t[3]], [t[4], t[5]], [t[2], t[5]]], "ala_m2": round((t[4] - t[2]) * 50 * (t[5] - t[3]) * 50 * H / W, 1)} for t in tilat],
    "ovet": ovet}],
  "huomiot": [
    {"teksti": "Luokassa 110 ja kirjastossa 107 on ilmoitettu tunkkaista ilmaa erityisesti maanantaisin.", "lahde": L(1, "tunkkaista ilmaa maanantaisin")},
    {"teksti": "Pesuhuoneessa 126 on ollut vesivahinko vuonna 2024; korjauksen laajuus ei ole tiedossa.", "lahde": L(1, "vesivahinko 2024")},
    {"teksti": "Ilmanvaihtokone käy arkisin klo 6–18, viikonloppuisin pois päältä.", "lahde": L(1, "IV-kone arkisin 6–18")},
    {"teksti": "Tilaaja toivoo, että rakenneavaukset tehdään koulupäivän jälkeen.", "lahde": L(1, "avaukset koulupäivän jälkeen")}],
  "aiemmat": [
    {"raportti": "Harjoitusraportti 1", "pvm": "3.2.2020", "aihe": "Sisäilmaselvitys", "teksti": "Luokassa 110 hiilidioksidipitoisuus nousi oppitunnin aikana yli suunnitteluarvon. Ilmamäärien säätöä suositeltiin.", "tilat": ["110"], "lahde": L(3, "CO2 nousi oppitunnin aikana")},
    {"raportti": "Harjoitusraportti 2", "pvm": "15.9.2022", "aihe": "Pintakosteuskartoitus", "teksti": "Pesuhuoneen 126 lattiakaivon ympäristössä kohonneita pintakosteuslukemia.", "tilat": ["126"], "lahde": L(3, "lattiakaivon ympäristössä kohonneita")}],
  "tarkistukset": [{"kuvaus": "Tilojen määrä pohjakuvassa 39 = tilaluettelo 39", "tulos": "ok"}],
  "puuttuu": ["Rakennetyyppipiirustukset", "Ilmanvaihdon suunnitteluarvot"]}
z = zipfile.ZipFile(os.path.join(HAK, "lahtotiedot-HARJOITUS_PBM_1krs.zip"), "w", zipfile.ZIP_DEFLATED)
z.writestr("paketti.json", json.dumps(paketti, ensure_ascii=False, indent=1)); z.write(PK, "Pohjakuva_HARJOITUS_1krs.png"); z.close()
# Testien pisteet oikeissa tiloissa?
KOHDAT = [("129", 0.328, 0.265), ("131", 0.444, 0.199), ("118", 0.225, 0.437), ("116", 0.1656, 0.517), ("107", 0.484, 0.510), ("110", 0.406, 0.517), ("132", 0.500, 0.199)]
for tu, x, y in KOHDAT:
    t = [t for t in tilat if t[0] == tu][0]; assert t[2] < x < t[4] and t[3] < y < t[5], tu
print("ok", len(tilat), len(ovet))
