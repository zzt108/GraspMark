# Egy oldal, amin látszik, melyik munka hol tart

## Mi a gond?

A Graspmark egy bővítmény a VS Code szerkesztőhöz. Claude, az AI-segéd, ezen keresztül kérdez: a kérdéseit egy fájlba írja, te ott válaszolsz, és a **Send** gombbal elküldöd.

Claude egyszerre több projekten is dolgozhat. Az egyikben kérdez, és rád vár. A másikban órákig dolgozik egyedül. Ma sehol sem látszik egyben, mi hol tart: fejben kell tartanod, vagy egyenként megnyitni a fájlokat.

## Mi változik?

Kapsz egy **áttekintő oldalt**, a címe „Work”. **Munkának** azt hívjuk, amit Claude egy projektben éppen csinál, például „Export PDF-be”. A nevét Claude adja. Egy projektben több munka is futhat egyszerre. Az oldalon három lista van:

1. **Rád vár:** Claude kérdezett, és a válaszodra vár. Itt marad, akármilyen régi, amíg nem válaszolsz, vagy amíg nem törlöd a kérdések fájlját.
2. **Claude dolgozik:** most nincs dolgod vele.
3. **7 napja áll:** Claude következne, de 7 napja semmit sem csinált benne, például mert közben bezártad a beszélgetést. Ha 30 napja nem történt semmi, a munka lekerül az oldalról. A fájljaid megmaradnak, és ha Claude folytatja, a munka visszakerül.

Amelyik munkával Claude elkészült, az azonnal lekerül az oldalról.

Az oldal tetején egy **színes kép** foglalja össze, mi vár rád, min dolgozik Claude, és mi hol tart. Alatta ugyanez áll szöveggel, linkekkel.

Minden munkánál ez látszik:

- **Hol tart,** Claude egy rövid mondatával, például „Tervezés” vagy „Megvalósítás”.
- **Hány lépés van kész,** például „4 a 11-ből”, és mi a következő lépés. Ez akkor látszik, ha Claude listát vezet a lépésekről.
- **Link** a kérdések fájljához, és a lépések listájában a következő sorhoz.

A VS Code alján egy kis szöveg mutatja, hány munka vár rád. Ha rákattintasz, megnyílik az oldal. Amíg az oldal nyitva van, pár másodpercenként magától frissül.

## Mi nem változik?

- Ugyanúgy kapod a kérdéseket, és ugyanúgy válaszolsz.
- Az oldalt csak olvasni lehet. A projektjeidbe nem kerül tőle új fájl: a Graspmark a saját mappájában, a gépeden jegyzi meg, amit Claude mond.
- A Graspmark ehhez semmit sem küld az internetre.

## Mibe kerül, és mi romolhat el?

- **Régi adat állhat az oldalon.** Claude mondja meg, hol tart. Ha elfelejti, a régi mondat marad ott. Ezért az oldal azt is kiírja, mikor mondta.
- **A már futó Claude-beszélgetések ezt még nem tudják.** Amelyik a Graspmark frissítése előtt indult, annál nem látszik, hol tart a munka, csak az, hogy kérdezett-e. Egy új beszélgetés már mindent tud, beállítani nem kell semmit.
- **Az oldal feliratai angolok,** mint a Graspmark többi felirata.
- A VS Code alján lévő szöveg kikapcsolható.

## Mit kérünk tőled?

Döntsd el, hogy így elkészüljön-e. A részletes terv itt van: [specifikáció](spec.md). Ha valamin változtatnál, írd meg a kérdésfájlban, és átírjuk, mielőtt bármi elkészül.
