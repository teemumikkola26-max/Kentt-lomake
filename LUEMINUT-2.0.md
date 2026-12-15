# PBM Kenttälomake 2.0 (15.12.2026)

Alkuperäinen Kenttälomake (Aloitussivu-main), johon on tuotu Kirjurin pääominaisuudet. Pohjana on Kenttälomakkeen oma koodi ja sen menetelmät, lomakemoottori, käyttäjät ja muut lomakkeet.

## Käyttöönotto

1. Vie kansion sisältö samaan osoitteeseen kuin nykyinen Kenttälomake (esim. GitHub Pages). Puhelimeen jo tallennetut kohteet näkyvät silloin edelleen.
2. Avaa aloitussivu kerran verkossa. Sovellus tallentuu puhelimeen ja toimii sen jälkeen ilman verkkoa.
3. Mittarin lukeminen kuvasta lataa tekstintunnistuksen kielidatan (noin 25 Mt) ensimmäisellä kerralla. Tee se wifissä.

Kaikki tiedot ovat vain puhelimessa. Pilviyhteys (Supabase) on poistettu kokonaan. Kohteen tiedot siirretään toimistolle raportointipaketilla (Purku ja raportti), jonka muoto on sama kuin Kirjurissa. SharePoint-tallennus voidaan lisätä myöhemmin tiedostoon `auth-gate.js` (paikallinen tietokanta, jolla on sama rajapinta kuin aiemmalla pilvellä).

## Näkymät

- **Aloitussivu:** Uusi kohde, kesken olevat kohteet ja Arkisto. Kohteen ⋯-valikossa ovat Avaa, Arkistoi, Palauta ja Poista. Arkistoinnissa varoitetaan, jos raportointipakettia ei ole viety. Muut lomakkeet, käyttäjät ja lomake-editori ovat kohdassa Asetukset ja ylläpito.
- **Uusi kohde:** lähtötietopaketti, raporttityyppi, kohteen tiedot, tarkistuslista ja liitteet. Tutkijan voi lisätä suoraan valikosta.
- **Kohdesivu:** yläosa kuten ennen, pohjakuva (Suurenna, Piirrä ja merkitse), tehdyt kirjaukset, Purku ja raportti sekä Lisää toimintoja (Pohjakuvan merkinnät, Lämpökuvaus, Poista kohde ja ylläpitäjälle Muokkaa menetelmiä). Alapalkissa ovat Muistiinpanot ja Uusi kirjaus. Tilan napautus pohjakuvassa aloittaa kirjauksen siihen kohtaan.
- **Valitse menetelmä:** Yleiskuva, suunnitelman menetelmät, viimeksi käytetyt ja haku.
- **Kamera:** kuvasarja, zoom, salama tai valo, kuvat galleriasta, sanelu ja kirjoitus. Teksti täyttää kentät (esim. "tila 104 makuuhuone, 30 mm syvyydellä RH 78 %"). Mittarin lukema luetaan kuvasta RH- ja lämpötilakenttiin. Heilahduksen vähentämiseksi kamera odottaa hetken, että puhelin on paikallaan, ja valitsee kahdesta kuvasta terävämmän.
- **Kirjauksen tiedot:** sijainti pohjakuvasta ja tilatunnus, tutkittu rakenne, menetelmän kentät, lisähuomiot ja valokuvat pikkukuvina. Kuvan napautus avaa sen, ja kuvaan voi piirtää tai sen voi poistaa.

## Menetelmät

Kenttälomakkeen omat menetelmät ja niiden lisäksi Kirjurin menetelmät, joita Kenttälomakkeessa ei ollut: ilmamäärä, tiiviys, sisäilman olosuhteet, puun kosteus, kalvopaksuus, viiltokoe, hetkellinen kosteus, melu, radon (purkki ja jatkuva), VSS, vetokoe, PID ja savukoe. Ylläpitäjä muokkaa niitä kuten ennenkin.

## Tiedostot

- `kl-nakymat.js`: uudet näkymät ja kohdesivu
- `kl-kamera.js`: kamera
- `kl-tiedot.js`: lähtötietopaketin tuonti, tilat ja tekstin tulkinta
- `kl-vienti.js`: raportointipaketti
- `kl-lampo.js`: lämpökuvauksen LK-merkinnät
- `kl-menetelmat.js`: Kirjurin menetelmät
- `kl-silta.js`: yhteys Kirjurin moduuleihin
- `kl2.css`: tyylit
- `kirjuri/`: Kirjurin kamera, sanelu, kenttätäyttö ja mittarin luku muuttamattomina
- `lib/`: kirjastot (ei CDN-latauksia)
- `lomakepohjat-oletus.js`: kuntoarvion ja kuntotarkastuksen pohjat, jotka tuodaan laitteelle automaattisesti
- `testit/`: Playwright-testit (`savu2.py`, `savu3.py`, `savu4.py`)

## Poistettu

Supabase-yhteydet ja kirjautuminen, Word-raportti, raporttipohjat ja osiot Kenttälomakkeesta, lomakkeiden siirtotyökalu asetuksista ja sijainti pohjakuvalla -kortti kirjauksen lopusta. Muiden lomakkeiden Word-vienti on ennallaan.
