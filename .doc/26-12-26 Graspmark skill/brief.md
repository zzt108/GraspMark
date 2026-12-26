# A `graspmark` skill

**Mi a gond?** A Graspmark Send gombja csak akkor ér valamit, ha a Claude tudja, hogyan kérdezzen fájlban. Ma ezt egyetlen ember saját beállításai tartalmazzák. Aki most telepíti a Graspmarkot, kap egy gombot, amelyhez a Claude soha nem ír kérdésfájlt.

**Mi változik?** Lesz egy leírás (skill), amelyet bárki hozzáadhat a saját Claude Code-jához. Ettől kezdve, ha a Claude-nak több kérdése van, egy fájlba írja őket. Te kitöltöd, megnyomod a Send gombot, és a Claude folytatja, a chatbe nem kell írnod. A kérdésfájl projektenként mindig ugyanaz, ezért nyitva hagyhatod. (Kivétel: ha két Claude egyszerre kérdez ugyanabban a projektben, a második külön fájlt kap, és ezt a chatben megírja.)

A Graspmark eszköztárán lesz egy fogaskerék. Ez megnyitja a VS Code beállításait, ahol megadható, hogy mikor kérdezzen fájlban, hol legyen a fájl, és milyenek legyenek benne az ábrák.

**Mi nem változik?** A szerkesztés a Graspmarkban. A skill nélkül is ugyanúgy működik, és a kérdésfájlt más szerkesztőben is ki lehet tölteni.

**Mibe kerül, és mi mehet rosszul?**

- A Claude asztali appjában nincs leírt mód a telepítésre: terminál kell hozzá, vagy a mappa kézi bemásolása.
- A Claude csak addig figyeli a fájlt, amíg fut. Újraindítás után a chatbe kell írni, hogy „kész”.
- A PlantUML ábrák egyelőre forráskódként látszanak a Graspmarkban. Később rajzként fognak.

**Mit kérünk tőled?** Semmit, tájékoztatásul.
