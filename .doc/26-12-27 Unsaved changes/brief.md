# Ha más is ír a fájlba, amíg te gépelsz

**Mi a gond?** Válaszolsz Claude kérdéseire, de még nem mentettél. Közben Claude új kérdéseket ír ugyanabba a fájlba. Ma ezt nem látod, és a VS Code nem engedi a mentést. A válaszaidat kézzel kell átmásolnod. Ritkán még rosszabb: a Ctrl+S szó nélkül felülírja az új kérdéseket.

**Mi változik?**

- Az új szöveg magától megjelenik a formázott nézetben, a te szöveged mellett. Utána a mentés működik.
- Ha mindketten ugyanazt a sort írtátok át, mindkét sor megmarad. Felül van a másik program sora, alatta a tiéd.
- A Ctrl+S és az automatikus mentés sem írja felül a másik program szövegét. A fájlba mindkettő bekerül.
- Ha küldés közben új kérdés érkezik, a Graspmark nem küld el semmit. A sáv ezt írja: „The file has changed. Not sent.” Elolvasod az új kérdést, és újra megnyomod a „Send” gombot.
- Ha a fájl már a formázott nézet megnyitása előtt mentetlen volt, a program nem tudja, melyik sort ki változtatta meg. Ilyenkor a szöveg alatti sávban megjelenik egy „Merge” gomb. Megnyomod, és mindkét szöveg minden sora megmarad. Ha előbb mentesz, a Graspmark magától így fésül össze.

**Mi nem változik?** Ha nincs mentetlen szöveged, minden úgy működik, mint eddig. Az a fájl sem kap védelmet, amelyik csak a sima szövegszerkesztőben van nyitva. A „File: Save without Formatting” parancs és az ablak bezárásakor kért mentés is úgy működik, mint eddig.

**Mibe kerül, és mi mehet rosszul?**

- A Ctrl+S olyan új sort is elmenthet, amelyet még nem olvastál. Elküldeni viszont nem küldi el.
- Mentés előtt a Graspmark egy pillanatra régebbire állítja a fájl idejét, mert a VS Code csak így enged menteni. Egy biztonsági mentő program ezt észreveheti.
- A „Merge” gomb után egy megváltoztatott sor kétszer is szerepelhet, és egy törölt sor visszajöhet. Ezeket kézzel kell kitörölnöd, mert a formázott nézetben a Ctrl+Z nem vonja vissza az összefésülést.
- Egy ritka eset megmarad: ha a másik program még a formázott nézet megnyitása előtt írt a mentetlen fájlba, és a VS Code ezt nem vette észre, a Ctrl+S felülírja a szövegét.
- Ha az új szöveg a fájl karakterkódolásával nem olvasható, nincs összefésülés. A sáv megmondja, mit tehetsz.
- Hálózati meghajtón nem próbáltuk ki.

**Mit kérünk tőled?** A terv jóváhagyását.
