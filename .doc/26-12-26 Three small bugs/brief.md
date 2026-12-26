# Három kis hiba javítása

**Mi a gond?**

- Egy mentetlen fájlnál nézetet váltasz, de a mentési kérdésnél meggondolod magad, és a "Cancel" gombot nyomod. A másik nézet mégis megnyílik egy második tabon.
- A kurzor egy rövid kódrészletben áll a mondat közepén, és megnyomod a link vagy a kép gombját. A gomb jeleket ír a kódba, és elrontja. A félkövér, a dőlt és az áthúzott gomb is elrontja, ha a kijelölés a kód közepén ér véget.
- A Graspmark tesztjei elindítanak egy külön VS Code-ot. Utána a `vscode://` linkek a Windowsban ezt nyithatják meg a sajátod helyett.

**Mi változik?**

- "Cancel" után minden marad, ahogy volt: ugyanaz a tab, ugyanaz a nézet, a változások mentetlenül megvannak.
- A kódrészleten belül ez az öt gomb nem csinál semmit. Közvetlenül mellette, vagy az egész kódrészletet kijelölve mind működik.
- A tesztek VS Code-ja nem jegyzi be magát a linkekhez.

**Mi nem változik?** A "Save" és a "Don't Save", a többi gomb és a billentyűk.

**Mibe kerül, és mi mehet rosszul?** Kevés munka. A linkek javítása a VS Code kódja szerint működik, de még nem bizonyított. A lassú tesztek után ellenőrizzük.

**Mit kérünk tőled?** A terv jóváhagyását.
