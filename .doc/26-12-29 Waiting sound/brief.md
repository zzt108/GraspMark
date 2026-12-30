# Hang, ha Claude rád vár

## Mi a gond?

Claude egy fájlban teszi fel a kérdéseit, te pedig közben mással foglalkozol. Ha nem nézel rá a képernyőre, nem tudod, hogy Claude már vár. Ma csak akkor szól hang, ha Claude-ot erre külön megkérted, és nem felejti el. Jobb, ha a jelzés nem az AI figyelmén múlik.

## Mi változik?

Új kérdésnél maga a Graspmark jelez a VS Code-ban. Az AI-nak csak a kérdésfájlt kell megírnia, és a fájlnak nem kell nyitva lennie. Összesen három esetben szól hang:

| Mi történt? | Ma | Ezután |
| --- | --- | --- |
| Új kérdések várnak | csak külön kérésre szól | csengés |
| Claude befejezte a munkát | csend | ugyanaz a csengés |
| A munka új sessionben folytatódik | csak külön kérésre szól | másik hang |

- **Ha a VS Code nem futott,** amikor a kérdés érkezett: a következő indításkor szól, egyszer.
- **Egy vagy két hang:** alapból egy hang szól. A Bluetooth hangszóró elalszik, és lemaradhat róla. Ilyenkor beállíthatsz két hangot: az első felébreszti a hangszórót, a második, 12 másodperc szünet után, a jelzés. Ha közben válaszolsz, a második elmarad.
- **Kikapcsolás:** a hang teljesen kikapcsolható.
- **Saját hang:** mindegyik hang lecserélhető egy saját `.wav` fájlra.

## Mi nem változik?

A kérdésfájl, a válaszadás és a Send gomb ugyanúgy működik, mint eddig. Ha elküldöd a válaszod vagy szünetet kérsz, nincs hang.

## Mibe kerül, és mi romolhat el?

- A frissítés után mindenkinél megszólal a gép, aki nem kapcsolja ki.
- Az új kérdés hangjához futnia kell a VS Code-nak, benne a projekttel. Különben csend van.
- A Graspmark ezentúl a VS Code-dal együtt indul, nem csak az első megnyitott nézetnél.
- Csak Windowson van hang. macOS-en és Linuxon csend marad.
- Ha egy saját hangfájl hiányzik vagy hibás, a megszokott hang szól helyette.
- A munka végén és az új sessionnél Claude-nak kell elindítania a hangot. Ha elfelejti, csend van. Az új kérdés hangja nem függ tőle.

## Mit kérünk tőled?

Semmit, ez csak tájékoztatás.
