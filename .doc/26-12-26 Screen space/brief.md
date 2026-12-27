# Több hely a szövegnek

**Mi a gond?** Megnyitsz egy kérdésfájlt, és válaszolsz. Fent végig ott az eszköztár, lent végig ott a Send sáv, akkor is, ha egyik sem kell. Ha pedig a mentés nem sikerül, a sáv csak ennyit mond: „Not saved yet”. Nem derül ki, miért, és mit tehetsz.

**Mi változik?**

- **Send gomb:** az eszköztár jobb szélére kerül. Ha az eszköztár el van rejtve, a szöveg jobb alsó sarkában lebeg.
- **Alsó sáv:** csak küldés közben jelenik meg, vagy ha tenned kell valamit. Sikeres küldés után 3 másodpercig azt írja, hogy „Sent”, aztán eltűnik.
- **Eszköztár:** a végén lévő gombbal elrejthető. Ilyenkor egy kis lebegő gomb hozza vissza a jobb alsó sarokban. A parancspalettáról is megy. A választásod minden fájlra érvényes, és megmarad.
- **Sikertelen mentés:** ha közben egy másik program új szöveget írt a fájlba, a sáv ezt megmondja, és azt is, hogyan láthatod az új szöveget. Ha nem tudjuk, miért nem sikerült, a sáv a VS Code üzenetéhez küld.

**Mi nem változik?** Az 5 másodperces visszaszámlálás, az „Undo” és az Escape. A „Sent” továbbra is csak akkor jelenik meg, ha a fájlban minden benne van.

**Mibe kerül, és mi mehet rosszul?**

- Elrejtett eszköztárnál a lebegő gomb minden Markdown-fájlban eltakar egy kis szöveget, amíg nem görgetsz. Kérdésfájlban a Send is mellette van.
- Keskeny ablakban a Send az eszköztár második sorába kerülhet.
- Ha a fájlban közben új szöveg van, a válaszaidat még kézzel kell átmásolnod. Az összefésülés egy későbbi verzióban jön.

**Mit kérünk tőled?** Semmit, ez tájékoztatás. A tervet 2026. december 26-án jóváhagytad.
