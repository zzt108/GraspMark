# Színek a kódblokkokban

**Mi a gond?** Megnyitsz egy fájlt, amelyben Claude kódot mutat. A szöveg szépen formázott, de a kód egyszínű. Nehéz ránézésre látni, hol kezdődik egy megjegyzés, vagy melyik szó utasítás.

**Mi változik?**

- **A kódblokkok színesek lesznek,** több mint kétszáz nyelven. A színek azok, amelyeket a VS Code témád a terminálnak ad.
- **Ha egy szín alig látszana, Graspmark olvashatóvá teszi.** Ami eleve jól olvasható, az nem változik.
- **A Gherkin saját színeket kap.** A `Given`, a `When` és a `Then` erősen eltérő színű, így látszik, hol kezdődik az előkészítés, a művelet és az ellenőrzés.
- **A commit- és PR-üzenetek is színesek lesznek** a kérdésfájlokban. Kiemelkedik a cím, a listajelek, a fájlnevek, és ami idézőjelben vagy zárójelben áll.
- **Egy beállítással választhatsz,** hogy a legfontosabb szavaknak a betűje vagy a háttere legyen színes. Ez a Gherkin lépéseire és az üzenetek címkéire érvényes.
- **Ha nincs megadva a nyelv, Graspmark megpróbálja kitalálni.** Csak akkor színez, ha biztos jeleket talál. A próbán ez húsz blokkból egynél történt, a többi egyszínű maradt.
- **Szüneteltetheted Claude-ot.** Ha a küldés után kiveszed a pipát egy kérdésfájl utolsó dobozából, Claude megáll, és a következő küldésig vár. A doboz felirata mutatja, melyik állapotban van.

**Mi nem változik?** A fájl szövege. A "Run" gomb sem: kitalált nyelvnél nem jelenik meg. A PlantUML, a Mermaid, a CSV és a sima szöveg forrása egyszínű marad.

**Mibe kerül, és mi mehet rosszul?**

- A telepítő kb. 2 MB-ról kb. 3,5 MB-ra nő, telepítve kb. 10 MB-tal foglal többet.
- Egy nyelv első blokkja egy pillanatig egyszínű, amíg a nyelv betöltődik. A C++ lassabb a többinél, ott gépeléskor akadozhat.
- A kitalált nyelv néha téves. A próbán száz válaszból három-négy volt rossz. Ilyenkor rossz helyen vannak a színek, más baj nem történik.
- A régebben írt commit-üzenetek egyszínűek maradnak, mert sima szövegként vannak megjelölve.
- Tíz ritka nyelv kimarad, többnyire azért, mert nem találtunk engedélyt a továbbadására.

**Mit kérünk tőled?** A terv jóváhagyását.
