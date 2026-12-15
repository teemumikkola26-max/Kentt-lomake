/* Generoitu Kirjurin menetelmälistasta (Menetelmät ja kalusto, hyväksytty 19.11.2026): menetelmät, joita
   Kenttälomakkeen omissa menetelmissä ei ollut. Kenttälomakkeen omat menetelmät säilyvät sellaisinaan. */
window.KL_KIRJURIN_MENETELMAT = [
{
"id": "ilmamaara",
"name": "Ilmamäärämittaus",
"short": "IM",
"fields": [
{
"id": "laite",
"label": "Mittalaite",
"type": "select",
"options": [
"Paine-eromittari",
"Siipipyöräanemometri"
],
"allowCustom": true,
"req": true
},
{
"id": "paatelaite",
"label": "Päätelaitteen tunnus / tyyppi",
"type": "text",
"req": true
},
{
"id": "suunta",
"label": "Tulo / poisto",
"type": "select",
"options": [
"Tulo",
"Poisto"
],
"allowCustom": true,
"req": true
},
{
"id": "mitattu",
"label": "Mitattu ilmamäärä (l/s)",
"type": "number",
"step": "any",
"req": true
},
{
"id": "suunniteltu",
"label": "Suunniteltu ilmamäärä (l/s)",
"type": "number",
"step": "any"
}
],
"kirjurista": true
},
{
"id": "tiiviys",
"name": "Tiiveysmittaus",
"short": "Tiiviys",
"fields": [
{
"id": "alue",
"label": "Mitattu alue / tila",
"type": "text",
"req": true
},
{
"id": "q50",
"label": "Ilmanvuotoluku q50 (m³/(h·m²))",
"type": "number",
"step": "any",
"req": true
},
{
"id": "n50",
"label": "Ilmanvaihtuvuus n50 (1/h)",
"type": "number",
"step": "any",
"req": true
},
{
"id": "lattiaala",
"label": "Lattiapinta-ala (m²)",
"type": "number",
"step": "any",
"req": true
},
{
"id": "vaippa",
"label": "Rakennusvaipan ala (m²)",
"type": "number",
"step": "any",
"req": true
},
{
"id": "tilavuus",
"label": "Ilmatilavuus (m³)",
"type": "number",
"step": "any",
"req": true
}
],
"kirjurista": true
},
{
"id": "sisailma",
"name": "Sisäilman olosuhteiden kertamittaus",
"short": "Olosuhteet",
"fields": [
{
"id": "t",
"label": "Lämpötila (°C)",
"type": "number",
"step": "any",
"req": true
},
{
"id": "rh",
"label": "Suhteellinen kosteus (%)",
"type": "number",
"step": "any",
"req": true
},
{
"id": "co2",
"label": "Hiilidioksidi (ppm)",
"type": "number",
"step": "any"
},
{
"id": "ah",
"label": "Absoluuttinen kosteus (g/m³)",
"type": "number",
"step": "any"
}
],
"kirjurista": true
},
{
"id": "puukosteus",
"name": "Puun kosteusmittaus",
"short": "Puukost.",
"fields": [
{
"id": "arvo",
"label": "Kosteuspitoisuus (paino-%)",
"type": "number",
"step": "any",
"req": true
},
{
"id": "vertailu",
"label": "Vertailukohdan arvo (paino-%)",
"type": "number",
"step": "any"
}
],
"kirjurista": true
},
{
"id": "kalvopaksuus",
"name": "Kalvopaksuusmittaus",
"short": "Kalvo",
"fields": [
{
"id": "tuote",
"label": "Vedeneristetuote",
"type": "text",
"req": true,
"placeholder": "esim. valmistaja ja tuotenimi"
},
{
"id": "vaatimus",
"label": "Valmistajan vaatimus (mm)",
"type": "number",
"step": "any",
"req": true,
"placeholder": "esim. 0,4"
},
{
"id": "mitattu",
"label": "Mitattu kalvopaksuus (mm)",
"type": "number",
"step": "any",
"req": true
},
{
"id": "kohta",
"label": "Mittauskohta",
"type": "text",
"placeholder": "lattia / seinä / nurkka"
}
],
"kirjurista": true
},
{
"id": "viilto",
"name": "Viiltomittaus",
"short": "Viilto",
"fields": [
{
"id": "tunnus",
"label": "Mittauspisteen tunnus",
"type": "text",
"req": true
},
{
"id": "pinnoite",
"label": "Lattiapinnoite",
"type": "text",
"placeholder": "esim. muovimatto"
},
{
"id": "tasaantuminen",
"label": "Tasaantumisaika (min)",
"type": "number",
"step": "any"
},
{
"id": "rh",
"label": "RH (%)",
"type": "number",
"step": "any",
"req": true
},
{
"id": "t",
"label": "T (°C)",
"type": "number",
"step": "any",
"req": true
}
],
"kirjurista": true
},
{
"id": "hetkkost",
"name": "Hetkellinen rakenteen kosteusmittaus",
"short": "Hetk. RH",
"fields": [
{
"id": "tunnus",
"label": "Mittauspisteen tunnus",
"type": "text",
"req": true
},
{
"id": "kohta",
"label": "Mittauskohta",
"type": "select",
"options": [
"Eristetaso",
"Porareikä",
"Muu"
],
"allowCustom": true,
"req": true
},
{
"id": "rh",
"label": "RH (%)",
"type": "number",
"step": "any",
"req": true
},
{
"id": "t",
"label": "T (°C)",
"type": "number",
"step": "any",
"req": true
}
],
"kirjurista": true
},
{
"id": "melu",
"name": "Melumittaus",
"short": "Melu",
"fields": [
{
"id": "piste",
"label": "Mittauspiste",
"type": "text",
"req": true,
"placeholder": "esim. Mp1"
},
{
"id": "kesto",
"label": "Mittauksen kesto (min)",
"type": "number",
"step": "any",
"req": true
},
{
"id": "laeq",
"label": "LAeq (dB)",
"type": "number",
"step": "any",
"req": true
},
{
"id": "tausta",
"label": "Taustamelu",
"type": "select",
"options": [
"Analysoitu",
"Ei voitu analysoida"
],
"allowCustom": true
},
{
"id": "hairiot",
"label": "Häiriöt mittauksen aikana",
"type": "textarea",
"placeholder": "esim. ylilennot ja ajankohdat"
}
],
"kirjurista": true
},
{
"id": "radon_purkki",
"name": "Radonmittaus, pitkäaikainen (purkit)",
"short": "Radon",
"fields": [
{
"id": "purkki",
"label": "Radonpurkin numero",
"type": "text",
"req": true
},
{
"id": "huoneisto",
"label": "Huoneisto / tila",
"type": "text"
},
{
"id": "alku",
"label": "Mittaus alkoi",
"type": "date",
"req": true
},
{
"id": "loppu",
"label": "Mittaus päättyi",
"type": "date"
}
],
"kirjurista": true
},
{
"id": "radon_jatkuva",
"name": "Radonmittaus, lyhytaikainen seuranta",
"short": "Radon lyh.",
"fields": [
{
"id": "alku",
"label": "Mittaus alkoi",
"type": "date",
"req": true
},
{
"id": "jakso",
"label": "Mittausjakso (vrk)",
"type": "number",
"step": "any",
"req": true
},
{
"id": "max",
"label": "Korkein pitoisuus (Bq/m³)",
"type": "number",
"step": "any"
},
{
"id": "ka",
"label": "Keskiarvo (Bq/m³)",
"type": "number",
"step": "any"
}
],
"kirjurista": true
},
{
"id": "vss",
"name": "Väestönsuojan tarkastus (VSS)",
"short": "VSS",
"fields": [
{
"id": "muutokset",
"label": "Tiiveyskokeen ajaksi tehdyt muutokset",
"type": "textarea",
"placeholder": "esim. IV suljettu sulkulaipoilla, viemärien sulkuventtiilit, ylipaineventtiilit"
},
{
"id": "paine",
"label": "Koepaine (Pa)",
"type": "number",
"step": "any",
"req": true
},
{
"id": "putoaminen",
"label": "Paineen putoamisaika 200 → 50 Pa (s)",
"type": "number",
"step": "any",
"req": true
},
{
"id": "tiivis",
"label": "Väestönsuoja tiivis",
"type": "select",
"options": [
"Kyllä",
"Ei"
],
"allowCustom": true,
"req": true
},
{
"id": "vss01",
"label": "Sulkuteltta/huone",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss02",
"label": "Käymälä/-komero",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss03",
"label": "Ovet ja luukut",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss04",
"label": "Ilmanvaihdon sulkulaitteet/venttiilit",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss05",
"label": "Ilmanvaihtolaitteisto",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss06",
"label": "Ylipainemittari",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss07",
"label": "Vedensaanti ja varavesisäiliöt",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss08",
"label": "Viemäröinti",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss09",
"label": "Vuotoveden poisto",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss10",
"label": "Lämmitys",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss11",
"label": "Sähkölaitteet",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss12",
"label": "Viestilaitteet",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss13",
"label": "Ruosteensuojaus",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss14",
"label": "Suojan materiaali / suojahäkin lukitus",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss15",
"label": "Turvallisuushenkilöstön varusteet",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss16",
"label": "Huoltotyöt",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss17",
"label": "Suojapuhaltimen öljyn tarkistus",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss18",
"label": "Suojapuhaltimen norjistuskäyttö",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss19",
"label": "Erikoissuodattimen tiiviystarkistus",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss20",
"label": "Ylipainemittarin nestemäärä ja toiminta",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss21",
"label": "Vuotovesien poisto (laitteet ja käytävät)",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss22",
"label": "Vesi- ja viemäröintien toiminta",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
},
{
"id": "vss23",
"label": "Säteilymittarin toiminta",
"type": "select",
"options": [
"Kunnossa",
"Korjaustarve",
"Puuttuu",
"Ei koske"
],
"allowCustom": true
}
],
"kirjurista": true
},
{
"id": "vetokoe",
"name": "Vetokoe",
"short": "Veto",
"fields": [
{
"id": "tunnus",
"label": "Mittauspisteen tunnus",
"type": "text",
"req": true,
"placeholder": "Mp1"
},
{
"id": "halkaisija",
"label": "Tutkimuspisteen halkaisija (mm)",
"type": "number",
"step": "any",
"req": true
},
{
"id": "kuorma",
"label": "Murtokuorma (N)",
"type": "number",
"step": "any",
"req": true
},
{
"id": "syvyys",
"label": "Murtosyvyys (min–max) (mm)",
"type": "text",
"placeholder": "esim. 5–8 yläpinnasta"
},
{
"id": "murtotapa",
"label": "Murtotapa",
"type": "select",
"options": [
"Adheesiomurtuma",
"Koheesiomurtuma",
"Osittain liimauksesta"
],
"allowCustom": true,
"req": true
},
{
"id": "osuudet",
"label": "Murtotavan %-osuudet",
"type": "text",
"placeholder": "murtopinta / rajapinta / liimaus"
},
{
"id": "kiviaines",
"label": "Murtopinta suhteessa kiviainekseen",
"type": "text",
"placeholder": "rikkoo / myötäilee, esim. 20/80"
},
{
"id": "terakset",
"label": "Teräkset murtopinnassa",
"type": "text",
"placeholder": "halkaisijat"
},
{
"id": "kivirae",
"label": "Suuri kivirae (> 1/3 halkaisijasta)",
"type": "select",
"options": [
"Kyllä",
"Ei"
]
}
],
"kirjurista": true
},
{
"id": "pid",
"name": "VOC-kenttämittaus (PID)",
"short": "PID",
"fields": [
{
"id": "kohta",
"label": "Mittauskohta",
"type": "select",
"options": [
"Huoneilma",
"Porareikä",
"Pinta tai rako"
],
"allowCustom": true,
"req": true
},
{
"id": "lukema",
"label": "Lukema (ppb)",
"type": "number",
"step": "any",
"req": true
},
{
"id": "tausta",
"label": "Taustataso (huoneilma) (ppb)",
"type": "number",
"step": "any"
}
],
"kirjurista": true
},
{
"id": "savukoe",
"name": "Merkkisavukoe",
"short": "Savu",
"fields": [
{
"id": "tarkoitus",
"label": "Tarkoitus",
"type": "select",
"options": [
"Ilman vaihtuvuus",
"Ilman leviäminen",
"Epätiiveyskohdat"
],
"allowCustom": true,
"req": true
},
{
"id": "paine",
"label": "Paine-ero (Pa)",
"type": "number",
"step": "any"
},
{
"id": "havainto",
"label": "Havainto",
"type": "textarea"
}
],
"kirjurista": true
}
];
/* Sanelun avainsanat menetelmittäin (Kirjurin tunnuksilla; Kenttälomakkeen iv = Kirjurin paine) */
window.KL_SANASTO = {"aisti": [], "pintakosteus": [], "rh": [], "avaus": [], "nayte": [], "merkkiaine": [], "lampokuvaus": [], "paine": [], "mtk": [], "seuranta": [], "kuntoarvio": [], "ilmamaara": [], "tiiviys": [], "sisailma": [], "puukosteus": [], "asuntokauppa": [], "kalvopaksuus": [], "viilto": [], "hetkkost": [], "melu": [], "radon_purkki": [], "radon_jatkuva": [], "vss": [], "vetokoe": [], "pid": [], "savukoe": [], "muu": []};
