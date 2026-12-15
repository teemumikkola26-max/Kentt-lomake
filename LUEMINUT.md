# Kenttälomake, demoversio

Alkuperäisen Kenttälomakkeen näkymät ja kulku, mutta Kirjurin nopeusominaisuuksilla. Sovellus toimii kokonaan puhelimessa ilman kirjautumista ja ilman verkkoyhteyttä. Tiedot pysyvät laitteen selaimessa (IndexedDB), kunnes ne viedään ZIP-pakettina.

## Käyttöönotto

Kamera ja mikrofoni toimivat vain https-osoitteessa. Helpoin tapa on GitHub Pages:

1. Luo uusi repo tai uusi kansio nykyiseen Aloitussivu-repoon, esim. `kenttalomake-demo/`.
2. Kopioi tämän kansion sisältö sinne (`tests/`-kansiota ei tarvita).
3. Avaa puhelimella `https://<käyttäjä>.github.io/<repo>/kenttalomake-demo/` ja lisää aloitusnäytölle.

Paikallinen kokeilu tietokoneella: `python3 -m http.server` tässä kansiossa ja selaimella `http://localhost:8000`. Kamera ja sanelu toimivat localhostissa, mutta eivät puhelimelta saman verkon IP-osoitteella.

Kokeiluun voi käyttää harjoituspakettia `tests/lahtotiedot-HARJOITUS_PBM_1krs.zip` (kuvitteellinen koulu, 39 tilaa, 9 tarkistuslistan kohtaa).

## Kulku

Etusivu → Kohde → Uusi kirjaus (menetelmäruudukko) → Kirjauslomake → Tallenna. Sama kuin alkuperäisessä.

Nopeat oikopolut:

- Tarkistuslistan rivi avaa suoraan oikean menetelmän lomakkeen.
- Iso mikrofoni menetelmänäkymässä: sanele esim. "pintakosteus pesuhuone 126 lattiakaivon ympäristössä 45, vertailu 12". Menetelmä, tila ja lukemat täyttyvät, ja lomake aukeaa.
- Kamerapainike lomakkeen alapalkissa: jatkuva kuvaus, ja samalla voi sanella kameranäkymän mikrofonipainikkeella.
- Kohdesivun kamerapainike (Kuva ensin): kuvaa ensin, valitse menetelmä sanelusta tai jälkikäteen.
- Tallenna + uusi: sama menetelmä ja tila, seuraava tunnus (M1, M2 …).
- Tee samassa kohdassa: näyte tai RH-mittaus rakenneavaukseen, avauksen tunnus siirtyy.
- Tila valitaan viimeisistä, haulla tai napauttamalla pohjakuvaa.
- Puuttuvat pakolliset tiedot näytetään tallennettaessa ja vietäessä, mutta tallennusta ei estetä.

## Vienti

Kohdesivun Vie-painike tekee raportointipaketin `kuva-sanelu/1`, eli saman muodon kuin Kirjuri:

- `havainnot.json`, `havainnot.md`, `LUE_MINUT.txt`
- `kuvat/`, `yleiskuvat/`, `aanitteet/`
- `pohjapiirrokset/` (kirjausten pisteet numeroituna)

Paketti käy suoraan raporttiluonnoksen pohjaksi.

## Mitä demosta puuttuu

- Word-vienti alkuperäisillä raporttipohjilla
- pohjakuvan piirtotyökalut
- mittarin lukeminen kameralla taulukkokenttiin
- menetelmäeditori
- pilvitallennus ja kirjautuminen (Supabase)
- Osio-kenttä
- VSS-, seuranta-, kuntoarvio- ja asuntokauppamenetelmät (piilotettu valikosta)

## Testit

`tests/kulku.py` ja `tests/sanelu.py` ajavat sovelluksen Playwrightilla ja tarkistavat kulun tuonnista vientiin. Ajo: `python3 tests/kulku.py`.
