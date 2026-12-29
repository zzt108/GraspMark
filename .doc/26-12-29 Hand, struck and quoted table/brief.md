# Három kis hiba a formázott nézetben

**Mi a gond?** Négy apróság zavarja azt, aki a formázott nézetben dolgozik.

- Egy link fölött az egérmutató nem jelzi, hogy a linket meg lehet nyitni.
- Ha egy sor elején megnyomod a "Struck" (áthúzás) gombot, az alatta lévő szöveg hirtelen kódként látszik, amíg be nem írsz egy betűt.
- Ha a kurzor egy listajel elé kerül, a formázó gombok elrontják a listát.
- Ha egy idézetben táblázat van, az idézet függőleges csíkja az első sor után megszakad, és `>` jelek látszanak a sorok elején.

**Mi változik?**

- **Link:** ha nyomva tartod a Ctrl-t (Macen a Cmd-t), a mutató a link fölött kézzé válik. Ilyenkor a kattintás megnyitja a linket. A billentyű nélkül marad a szövegkurzor, mert akkor a kattintás csak a kurzort teszi oda.
- **Struck:** sor elején a gomb egy kijelölt szóközt tesz az áthúzás jelei közé. Az első betűd ennek a helyére kerül. Az alatta lévő szöveg közben nem változik. Ha a jelek közül mindent kitörölsz, a jelek is eltűnnek.
- **Formázó gombok:** ha a kurzor egy listajel, idézetjel, címsorjel vagy táblázat elején áll, a Bold, az Italic, a Struck és a Code a jel mögé ír. Ma elé ír, és a listaelemből sima szöveg lesz.
- **Idézet:** a csík végigfut minden soron, és a `>` csak ott látszik, ahol a kurzor vagy a kijelölés van. A táblázat betűi az idézetben és a listában is egyenlő szélesek lesznek, így az igazított oszlopok egymás alá kerülnek.

**Mi nem változik?** A meglévő fájlok szövege. Az idézetben lévő táblázat továbbra is a Markdown forrásával látszik, nem kirajzolva.

**Mibe kerül, és mi mehet rosszul?**

- Ha a "Struck" után nem írsz semmit, a `~~ ~~` ott marad a szövegben. Ma ugyanígy ott marad a `~~~~`, de az a többi sort is elrontja.
- Ha a Ctrl-t egy másik ablakban nyomod le, a kéz csak akkor jelenik meg, amikor megmozdítod az egeret.

**Mit kérünk tőled?** A terv jóváhagyását.
