# Szövegméret a formázott nézetben

## Mi a gond?

Egy Markdown fájlt olvasol a formázott nézetben, és a betű túl kicsi. Ma csak a teljes VS Code ablakot tudod nagyítani.

## Mi változik?

- `Ctrl` + egérgörgő, vagy az eszköztár `A-` / `A+` gombja 1 pixellel kisebbre vagy nagyobbra állítja a szöveget (8 és 40 pixel között). A diagramok is vele változnak.
- Alapból a nézet a kódszerkesztő betűméretét használja. Beállításban kérhetsz saját méretet.
- A „Graspmark: Reset text size” parancs visszaállítja az alapméretet.

## Mi nem változik?

A fájlok tartalma, a képek mérete, az eszköztár és a sávok.

## Mibe kerül, mi mehet félre?

- Frissítés után a betű a kódszerkesztőéhez igazodik (alapból 14 pixel a mai 13 helyett).
- Alapbeállítással a görgő a kódszerkesztők betűjét is átírja, a Reset pedig törli a beállított `editor.fontSize` értéket.
- Még nincs kipróbálva, hogy a VS Code átadja-e a `Ctrl` + görgőt a nézetnek.

## Mit kérünk tőled?

A specifikáció jóváhagyását.
