# Élő állapot a „Work” oldalon

## Mi a gond?

Claude órákig dolgozik egy projekten. A „Work” oldalon látod, hogy ő van soron, de nem látod, mikor végez, és hogy halad-e még.

## Mi változik?

- A Claude soros munkáknál megjelenik a becsült befejezés és az addigi jelentések listája, időponttal.
- 7 perc csend után: „No news for 7 minutes”. Lejárt becslésnél: „Overdue”.

## Mi nem változik?

A Claude beállításai (nincs hook), és a rád váró munkák megjelenése.

## Mibe kerül, mi mehet félre?

- Claude elfelejtheti a jelentést, és hosszú parancs alatt nem is tud jelenteni. Ilyenkor a csend látszik.
- Minden jelentés egy kevés tokenbe kerül.
- Hosszú munkánál a lista hosszú lesz.

## Mit kérünk tőled?

A specifikáció jóváhagyását.
