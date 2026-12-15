# Kenttälomake 2

PBM Rakennustutkimuksen kenttälomake kuntotutkimuksiin ja katselmuksiin. Näkymät ja kulku ovat alkuperäisen Kenttälomakkeen mukaiset. Kirjaus on nopeampi, koska alla on Kirjurin moottori: tallennus puhelimeen ilman odottelua, sanelun ja kirjoitetun tekstin tulkinta, mittarin lukeminen kuvasta, pohjakuva, purku ja raportointipaketti.

Versio 2.0 (K6), 15.12.2026. Osa RTA-opinnäytetyön kehitystyötä (Teemu Mikkola).

## Käyttöönotto

Kamera ja mikrofoni toimivat vain https-osoitteessa. Helpoin tapa on GitHub Pages:

1. Kopioi kansion sisältö repoon, esim. `kenttalomake2/` (kansiota `testit/` ei tarvita).
2. Avaa puhelimella `https://<käyttäjä>.github.io/<repo>/kenttalomake2/` ja lisää aloitusnäytölle.

Sovellus toimii ilman verkkoa ensimmäisen avauksen jälkeen. Tiedot ovat puhelimen selaimessa, kunnes ne viedään raportointipakettina. Jos Kirjuri on samassa osoitteessa, sovellukset eivät sekoitu: Kenttälomakkeella on oma tietokanta (`kenttalomake2`) ja välimuisti.

Kokeiluun: `testit/lahtotiedot-HARJOITUS_PBM_1krs.zip` (kuvitteellinen koulu, 39 tilaa, 9 tarkistuslistan kohtaa).

## Kulku

**Aloitussivu.** Kesken olevat kohteet, Uusi kohde, arkisto ja Asetukset ja ylläpito. Valmis kohde arkistoidaan ⋯-valikosta, jolloin se poistuu aloitussivulta. Arkistosta sen voi palauttaa.

**Uusi kohde.** Ensin lähtötietopaketti, jos sellainen on. Sen jälkeen kohteen tiedot ovat auki: raporttityyppi (valikko), perustiedot, tarkistuslista ja liitteet. Paketin varmat tiedot täyttyvät valmiiksi, ja niitä voi muokata. Epävarmat tiedot näytetään erikseen, ja ne voi ottaa käyttöön yhdellä napautuksella. Ilman pakettia kaikki syötetään käsin, ja tarkistuslista kootaan valitsemalla menetelmät ja määrät. Lisää toimintoja: Poista kohde ja Muokkaa menetelmiä.

**Kohdesivu.** Kohde-kortti (Muokkaa), tarkistuslista, liitteet, pohjakuva, tehdyt kirjaukset, Purku ja raportti sekä Lisää toimintoja (Pohjakuvan merkinnät, Lämpökuvaus, Poista kohde ja pääkäyttäjälle Muokkaa menetelmiä). Alapalkissa Muistiinpanot ja Uusi kirjaus.
- Pohjakuvassa tilan napautus aloittaa uuden kirjauksen siihen kohtaan. *Piirrä ja merkitse* avaa merkintäeditorin.
- Kirjauskortissa on menetelmä, tunnus ja tila sekä alla tarkennus: rakenneavauksessa tutkittu rakenne, näytteenotossa näytetyyppi.
- Tarkistuslistan rivi avaa kameran suoraan sen kohdan menetelmällä.

**Valitse menetelmä.** Tulee jokaisessa uudessa kirjauksessa: ylimpänä Yleiskuva, sitten tutkimussuunnitelman menetelmät ja lopuksi haku, jonka alle päivittyy hakua vastaava lista.

**Kamera.** Kuvia otetaan peräkkäin, eikä kuvan jälkeen kysytä Yritä uudelleen / OK.
- Zoom painikkeilla tai nipistämällä. Salama ja jatkuva valo, jos puhelimen selain sallii. Napautus tarkentaa.
- Kuvia voi lisätä myös galleriasta.
- Kirjoita tai sanele: menetelmän kentät, tila ja lukemat tunnistetaan tekstistä, ja tunnistetut näkyvät keltaisina siruina.
- Mittarin lukemat luetaan kuvasta: RH-mittauksessa mittausriviksi, sisäilman ja hetkellisen mittauksen kenttiin T ja RH.
- Tärähdysten vähentäminen: laukaisu odottaa hetken, kunnes puhelin on paikallaan. Lisäksi painalluksen hetken kuvasta ja täyden tarkkuuden kuvasta tallennetaan terävämpi.

**Kirjauksen tiedot.** Ylimpänä sijainti: *Valitse sijainti pohjakuvasta* ja tilatunnus (ilman pohjakuvaa vain tilatunnus). Uusi tunnus luo tilan, esim. "104 Makuuhuone". Sen alla menetelmän kentät, lisähuomiot (kirjoitettu tai saneltu teksti tulkitaan) ja valokuvat pikkukuvina. Kuvan napautus suurentaa sen, ja siihen voi piirtää merkintöjä tai sen voi poistaa. Tallenna muistuttaa puuttuvista pakollisista tiedoista. *Tallenna + uusi* avaa menetelmän valinnan samalla tilalla.

## Käyttäjät ja ylläpito

Käyttäjät lisätään Asetukset ja ylläpito -kohdassa. Valittu käyttäjä tulee uusien kohteiden tutkijaksi. Pääkäyttäjä näkee Muokkaa menetelmiä -toiminnon. Jos pääkäyttäjiä ei ole valittu, kaikki näkevät sen. Kirjautumista ei ole, joten tämä selkeyttää näkymää mutta ei ole tietoturvaratkaisu.

## SharePoint

Supabase on poistettu. SharePoint-tallennus on valmiina Kirjurin moduuleissa (`js/pilvi.js`, `js/sharepoint.js`, `js/sync.js`) ja otetaan käyttöön `js/config.js`:n asetuksella `pilvi: "sharepoint"`, kun IT on tehnyt rekisteröinnin. Ohje: [KAYTTOONOTTO-SHAREPOINT.md](KAYTTOONOTTO-SHAREPOINT.md). Silloin pääkäyttäjän rooli voidaan ottaa Microsoft-tililtä.

## Raportointi

Purku ja raportti tekee raportointipaketin samassa muodossa kuin Kirjuri (`kuva-sanelu/1`), joten raporttiluonnos ja kuvakansio tehdään kuten ennenkin. Word-vienti on poistettu.

## Tiedostot

- `js/kl-*.js`: Kenttälomakkeen näkymät (aloitussivu, kohde, menetelmän valinta, kamera, kirjauksen tiedot, käyttäjät)
- `css/kl-pohja.css`: alkuperäisen Kenttälomakkeen tyylit `.kl`-elementin sisällä (`tools/scope_css.py`)
- `css/kl.css`: Kenttälomake 2:n omat tyylit
- muut `js/`-tiedostot: Kirjurin moottori ja näkymät (pohjakuva, purku, muistiinpanot, lämpökuvaus, menetelmäeditori, asetukset)

Julkaisun yhteydessä: `python3 tools/paivita_sw.py` (välimuistin versio).

## Testit

`testit/kulku.py`, `testit/sanelu.py`, `testit/reitit.py` ja `testit/savu.py` ajavat sovelluksen Playwrightilla: tuonti, käyttäjät, tarkistuslista, kamera, mittarin luku kuvasta, sanelu, pohjakuva, lomake, piirto, vienti, arkistointi ja pääkäyttäjä.
