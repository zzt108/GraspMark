# Diagramok ellenőrzése, mielőtt te látnád őket

## Mi a gond?

Claude diagramot rajzol egy kérdéshez, de régi vagy hibás PlantUML szintaxissal. Megnyitod az oldalt, és rajz helyett hibaüzenetet vagy narancssárga figyelmeztetést látsz. Az ellenőrzés ma azon múlik, hogy Claude betölt-e egy leírást.

## Mi változik?

- Kérdésfájl hibás diagrammal nem nyílik meg. Claude megkapja a sort és a hibát, kijavítja, és csak utána látod.
- Ha Claude Code más Markdown fájlt ír, a Graspmark azt is ellenőrzi, és csak hiba esetén szól Claude-nak.
- A „Work” oldalon a projekt neve mögött ott a kérdésfájl száma, például `GraspMark-1`.

## Mi nem változik?

A diagramok kinézete, a formázott nézet és a kérdések megválaszolása. A Mermaid diagramokat még nem ellenőrzi.

## Mibe kerül, mi mehet félre?

- A „Graspmark: Set up Claude Code” parancsot egyszer újra kell futtatni. Ez egy bejegyzést ír a Claude Code beállításaiba. Legalább 2.1.139-es Claude Code kell hozzá.
- Claude minden fájlírása kb. 0,15 másodperccel lassabb, diagrammal várhatóan 0,5 másodperccel.
- A Graspmark kb. 5,5 MB-tal több helyet foglal a saját mappádban.
- Ha Claude parancssorból ír fájlt, azt csak a kérdésfájloknál vesszük észre.
- Ha az ellenőrzés elromlik, semmit sem állít meg, a fájl átmegy.

## Mit kérünk tőled?

A specifikáció jóváhagyását.
