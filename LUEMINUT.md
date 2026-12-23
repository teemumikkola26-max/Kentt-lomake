# PBM Kenttälomake 2.9 (23.12.2026)

## Muutokset versioon 2.9: PBM:n menetelmät oletuksiksi

- **Oletusmenetelmät ovat PBM:n menetelmät** (10 kpl, vanhasta Kenttälomakkeesta): Aistinvarainen tarkastelu, Pintakosteuskartoitus, Rakenteen suht. kosteus (RH), Merkkiainekoe, Näytteenotto, Rakenneavaus, Ilmamäärämittaus, Vetokoe, Muu menetelmä ja Märkätilakartoitus. Niiden perään tulevat Kirjurin menetelmät, joille ei ole samannimistä PBM:n menetelmää (12 kpl). Uusi laite saa listan suoraan, eikä menetelmiä tarvitse tuoda.
- **Laitteet, joilla on aiemman version lista, päivittyvät kerran käynnistyksessä.** Muokkaamattomat vanhat oletukset vaihdetaan PBM:n versioihin ja puuttuvat PBM:n menetelmät lisätään. Tutkijan itse muokkaamiin menetelmiin ei kosketa. Vanha Lämpökuvaus- ja Muu-menetelmä sekä Kirjurin Ilmamäärämittaus ja Vetokoe poistetaan vain, jos niitä ei ole käytetty yhdessäkään kohteessa.
- **Menetelmien ohje-PDF:t sovelluksen mukana** (kansio `ohjeet/`, luettelo `ohjeet/LUEMINUT.txt`). Ohjepainike näkyy kentällä vasta, kun PDF on lisätty. Ohje tallentuu laitteelle ensimmäisellä käynnistyksellä, joten se aukeaa myös ilman verkkoa.
- Oletukset rakennetaan tiedostosta `tyokalut/pbm-menetelmat.json` komennolla `node tyokalut/oletukset.js` (tulos `kl-oletukset.js`).
- Muu menetelmä, Vetokoe ja Ilmamäärämittaus tunnistetaan lähtötietopaketista ja haussa nimen perusteella. Paine-eromittaus menee lähtötietopaketista Muu menetelmä -kohdaksi nimellä Paine-eromittaus.


## Muutokset versioon 2.8.2: menetelmien siirto laitteelta toiselle

- **Oma menetelmä voittaa Kirjurin version.** Kirjurin menetelmää ei lisätä, jos laitteella on jo saman niminen Kenttälomakkeen menetelmä.
- **Menetelmät-sivulla Vie menetelmät ja Tuo menetelmät.** Menetelmät tallentuvat vain laitteelle, joten ne siirretään tiedostona. Tuonnissa tiedoston menetelmä korvaa saman tunnisteen tai saman nimisen menetelmän (myös Kirjurista lisätyn), uudet lisätään ja laitteen muut menetelmät säilyvät. Korvattavan menetelmän tunniste säilyy, joten vanhat kirjaukset aukeavat. Ennen tuontia näytetään, mitä korvataan ja mitä lisätään. Tuonti hyväksyy myös aloitussivun lomakepohjien varmuuskopion.


## Muutokset versioon 2.8

- **Kohdesivun pohjakuvassa näkyvät kaikki merkinnät:** kirjausten numerot, lämpökuvien LK-merkit kuvaussuuntineen ja olosuhdeseurannan mittalaitteet (MIR). Sama myös *Suurenna*-näkymässä. LK-merkin napautus avaa lämpökuvauksen ja MIR-merkin napautus kyseisen mittalaitteen.

## Muutokset versioon 2.7: lämpökuvaus ja olosuhdeseuranta Uusi kirjaus -valintaan

- **Uusi kirjaus → Lämpökuvaus ja Olosuhdeseuranta:** menetelmän valinnassa Yleiskuvan alla on kaksi uutta valintaa. Lämpökuvaus avaa tutun LK-näkymän (kuvausolosuhteet, kohta ja suunta pohjakuvaan). Lämpökuvaus on poistettu *Lisää toimintoja* -valikosta.
- **Olosuhdeseuranta kuten Kirjurissa:** jokaisesta mittalaitteesta kirjataan tunnus (MIR1–MIR99, sama numero ei kahdesti), tila ja kohta pohjakuvassa, mitä laite mittaa (olosuhteet T, RH, CO₂ tai paine-ero), paine-erossa verrattava tila (ulkoilma tai viereinen tila pohjakuvalta) sekä kuva sijoittelusta poishakua varten. Paine-eron suunta kerrotaan selkokielisenä lauseena. Seurantajakso: *Seuranta päättyi, laite noudettu* laitteittain tai kaikille kerralla. *＋ Seuraava laite* jatkaa suoraan seuraavaan.
- **Laitteet pohjakuvassa:** seurantanäkymässä laitteet sinisinä merkkeinä (MIR12 → ulko, MIR30 → 107); napautus avaa laitteen, tyhjän kohdan napautus lisää uuden laitteen siihen. Jos Uusi kirjaus aloitetaan napauttamalla pohjakuvaa, kohta ja tila tulevat laitteelle valmiiksi.
- **Kohdesivulla** Tehdyt kirjaukset -kortissa rivit *🌡 Lämpökuvaus* ja *📟 Olosuhdeseuranta* (käynnissä olevat laitteet ja puuttuvat tiedot).
- **Tutkimussuunnitelma:** lämpökuvauksen kohta lasketaan LK-merkinnöistä ja olosuhdeseurannan kohta mittalaitteista. Lähtötietopaketin olosuhdeseuranta (myös "seurantamittaus", "pitkäaikaisseuranta") tunnistetaan omaksi kohdakseen.
- **Raportointipaketti:** havainnot.json kenttä *olosuhdeseuranta* (Kirjurin muoto, myös seurantajakso ja raporttiin valmis paine-erorivi), havainnot.md-osio, pohjapiirroksissa ja pohjakuvan PDF:ssä MIR-merkit. Sijoittelukuvat ovat vain varmuuskopiossa (kenttalomake/seuranta/), eivät raportin aineistoa; kohteen palautus palauttaa myös ne. Pohjakuvan kääntö kääntää myös laitteiden kohdat.

## Muutokset versioon 2.6: taidot ja opit (sovellus paranee käytössä)

- **Opit:** sovellus seuraa kirjauksia ja ehdottaa parannuksia kohdesivun kortissa *💡 Kenttälomake oppi* (Ota käyttöön / Ei kiitos). Hyväksytyt kertyvät taitoon *Omat opit*:
  - sama valinta neljässä peräkkäisessä kirjauksessa → täytetään valmiiksi
  - kenttä tyhjänä kuudessa peräkkäisessä kirjauksessa → piilotetaan
  - sama pakollinen tieto puuttunut kahdesti → muistutus kameraan ja kirjaukseen
  - luku kirjoitettu käsin, vaikka se oli sanelussa sanan jälkeen (kahdesti) → sana tunnistetaan jatkossa tämän kentän tiedoksi
  - ilman hyväksyntää vain menetelmien järjestys: *Usein käytetyt* eri kohteista menetelmän valinnassa
- **Taidot** samassa muodossa kuin Kirjurissa (`kirjuri-taito` v1): oletukset, kysy (Purku-vaiheen puutelistalle), älä kysy (piilotus), muistutus, lyhenteet (laajennetaan vain tulkintaa varten), puhekomennot (seuraava, kumoa, valmis) ja ohje raportille (raportointipaketin LUE_MINUT.txt ja havainnot.json). Laajennukset: `muistutukset` menetelmittäin ja `sanat` (kentän tunnistussanat).
- **Taidot ja opit -sivu** (`taidot.html`, aloitussivulla Asetukset ja ylläpito → 🧠 Taidot ja opit): odottavat opit, Omat opit sääntöineen (jokaisen voi poistaa), taidot (päälle/pois, vie tiedostoksi, kopioi, poista), liitä taito tekstinä, tuo tiedosto, uusi taito -lomake ja käytön yhteenveto (pelkät luvut) kopioitavaksi Claudelle kehitysehdotuksia varten.
- **Tietosuoja:** opit ja taidot tallentuvat vain puhelimeen. Vapaatekstikenttien sisältöä ei tallenneta; mukana ovat vain valintakenttien arvot, kenttien nimet ja sanelun yksittäiset avainsanat.

## Muutokset versioon 2.5

- **Pohjakuva valokuvasta**, kun PDF-pohjakuvaa ei ole: kohdesivulla ja kohteen Liitteet-kortissa painikkeet *📷 Ota kuva pohjakuvasta* ja *🖼 Valitse kuva tai PDF*. Rajausnäkymässä neljä kulmaa vedetään pohjakuvan kulmiin, jolloin vinosta otettu kuva myös suoristuu. Kääntö 90° (↺ ↻), *Koko kuva* ja *Tehosta* (harmaasävy, varjojen ja epätasaisen valaistuksen tasoitus, kontrasti; oletuksena päällä). Tulos tallennetaan PDF:nä (pidempi sivu A3:n mitoissa), joten se toimii kuten muutkin pohjakuvat.

## Muutokset versioon 2.4

- **Lämpökuvaus:** kuvausolosuhteet tiivinä korttina (neljä kenttää rinnakkain, vaihe pieninä valintoina); kortti menee kiinni, kun sisä- ja ulkolämpötila on kirjattu, ja yhteenveto näkyy otsikossa. Pohjakuva-alue on noin 60 % näytön korkeudesta, ja pohjakuva alkaa suurennettuna alueen korkeuteen.
- **Useampi lämpökuva samasta kohdasta** (Kirjurin K3.17): ohjeessa painike *＋ Samasta kohdasta kuin LKn*, merkin napautuksesta valinta *Uusi kuva samasta kohdasta*, myös LK-merkinnän muokkauksessa. Samasta kohdasta otetut kuvat näkyvät yhtenä merkkinä (LK1–3), jokaisella kuvalla oma nuoli ja nuolen kärjessä kuvan numero. Tila koskee koko ryhmää. Raportointipaketissa kenttä *samasta_kohdasta*, pohjapiirroksessa ja PDF:ssä sama esitys.
- **LK-nuolet pysyvät samankokoisina zoomattaessa** (aiemmin nuolen kärki kasvoi zoomin mukana).
- Raportointipaketin voi viedä myös, kun kohteessa on vain lämpökuvauksen merkintöjä.

## Muutokset versioon 2.3

- **Pohjakuvan merkintöjä ei voi siirtää vahingossa** (kuten Kirjurissa). Napautus vain valitsee merkinnän. Siirto ja muodon muuttaminen kahvoista onnistuvat vasta, kun valitun merkinnän alta painetaan ✥ Siirrä. Ennen tätä avausta tehdyt merkinnät ovat lukittuina (🔒) eivätkä edes valikoidu; yläpalkin 🔒-painike avaa lukon (🔓). Uudet, samalla kerralla tehdyt merkinnät ovat valittavissa heti.
- **Pohjakuva merkintöineen PDF:nä kohdesivulta:** pohjakuvan alla painike ⬇ Pohjakuva merkintöineen (PDF) tallentaa laitteelle PDF:n, jossa ovat kirjausten numerot, piirretyt merkinnät ja lämpökuvien LK-merkit suuntineen muokattavina PDF-merkintöinä. Käännetty pohjakuva tallentuu oikein päin, ja merkintöjen tekstit ovat pystyssä.

## Muutokset versioon 2.2

- **Tutkittu rakenne poistettu** kirjauksen Sijainti-kortista. Tarvittaessa menetelmään lisätään oma kenttä (esim. "Tutkittu rakenne" tai "Rakenneosa"); sen arvo näkyy kirjauslistassa tarkennuksena ja raportointipaketissa rakenneosana. Vanhojen kirjausten arvo säilyy.
- **Tila kerran:** jos menetelmässä on oma tilakenttä (Tila, Tilatunnus, Huone …), se täyttyy Sijainti-kortin tilasta eikä näy lomakkeella toista kertaa. Pakollisuus täyttyy samalla.
- **Menetelmät-sivu:** Osiot-kortti ja Palauta oletusmenetelmät poistettu, samoin menetelmän Oletusosio-valinta.

## Muutokset versioon 2.1

- **Pohjakuvan kääntö:** kohdesivun pohjakuvan otsikossa ↻ Käännä sekä Liitteet- ja Pohjakuvan merkinnät -korteissa ↻ Käännä pohjakuvaa. Valinnat 90° myötäpäivään, 90° vastapäivään ja ylösalaisin. Kääntö koskee näkyvää sivua (kerrosta). Kirjausten kohdat, tilat ja niiden alueet, lämpökuvien merkit ja suunnat sekä piirretyt merkinnät kääntyvät mukana, ja kääntö säilyy raportointipaketin pohjapiirroksissa ja PDF:ssä. Pohjakuva pysyy vektorina (PDF:n kiertotieto), joten tarkkuus ei heikkene.

## Muutokset versioon 2.0

- **Pohjakuvan zoomaus** kohdesivulla, koko näytön pohjakuvassa, kirjauksen sijainnin valinnassa ja lämpökuvauksessa: nipistys kahdella sormella, zoomattuna siirto yhdellä sormella, painikkeet ＋, − ja koko kuva. Tilojen nimet ja kirjausten numerot pysyvät samankokoisina, ja pohjakuva piirretään zoomattaessa uudelleen tarkaksi. Veto tai nipistys ei aloita kirjausta vahingossa. Koko näytön pohjakuva avautuu pystyasennossa valmiiksi suurennettuna.
- **Sivun päivitys palaa samaan kohtaan.** Kamera ja kirjaus avautuvat kirjauksen tietoihin kuvineen, ja kamerassa kirjoitettu mutta vahvistamaton teksti tulkitaan kirjaukseen. Muut näkymät (menetelmän valinta, muistiinpanot, lämpökuvaus, purku jne.) palautuvat sellaisinaan. Ilmoitus kertoo, että tiedot ovat tallessa.
- **Pysyvä tallennus:** selainta pyydetään olemaan poistamatta sovelluksen tietoja, kun puhelimen tila vähenee.
- **Vientimuistutus:** kohteesta poistuttaessa sovellus muistuttaa, jos uusia kirjauksia, kuvia tai muistiinpanoja ei ole viety raportointipakettiin (Vie nyt, Poistu viemättä, Peruuta).
- **Kohteen palautus raportointipaketista:** paketissa on kansio `kenttalomake/` (kohteen koko tila, pohjakuva ja tutkimussuunnitelma). Aloitussivulla Asetukset ja ylläpito → Palauta kohde raportointipaketista tekee kohteesta kopion puhelimeen. Toimii myös kohteen siirtona toiseen puhelimeen. Yhteyshenkilö ei ole mukana.
- **Kamera:** Kumoa kuva -painike 6 sekunnin ajan kuvan jälkeen, puhekomennot "kumoa" ja "valmis", näyttö pysyy päällä kameran ajan.
- **Lämpökuvaus:** lämpökameran kuvan numero juoksee edellisestä (IR_0100 → IR_0101).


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
- `kl-zoom.js`: pohjakuvan zoomaus
- `kl-varmistus.js`: sivun päivitys, pysyvä tallennus ja vientimuistutus
- `kl-palautus.js`: kohteen palautus raportointipaketista (aloitussivu)
- `kl-pohjakuva.js`: pohjakuva valokuvasta (rajaus, suoristus, tehostus)
- `kl-taidot.js`, `taidot.html`: taidot ja opit
- `kl-menetelmat.js`: Kirjurin menetelmät
- `kl-silta.js`: yhteys Kirjurin moduuleihin
- `kl2.css`: tyylit
- `kirjuri/`: Kirjurin kamera, sanelu, kenttätäyttö ja mittarin luku muuttamattomina
- `lib/`: kirjastot (ei CDN-latauksia)
- `lomakepohjat-oletus.js`: kuntoarvion ja kuntotarkastuksen pohjat, jotka tuodaan laitteelle automaattisesti
- `testit/`: Playwright-testit (`savu2.py`, `savu3.py`, `savu4.py`, `paivitys.py`, `nipistys.py`, `kaanto.py`, `k63.py`, `merkinnat.py`, `pohjapdf.py`, `lampo.py`, `pohjakuvasta.py`, `opit.py`)

## Poistettu

Supabase-yhteydet ja kirjautuminen, Word-raportti, raporttipohjat ja osiot Kenttälomakkeesta, lomakkeiden siirtotyökalu asetuksista ja sijainti pohjakuvalla -kortti kirjauksen lopusta. Muiden lomakkeiden Word-vienti on ennallaan.
