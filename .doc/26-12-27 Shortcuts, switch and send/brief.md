# Négy hiba, ahol a formázott nézet és a VS Code találkozik

**Mi a gond?**

- Megnyomod a Ctrl+K, majd a Z billentyűt a Zen Mode-hoz. Elindul, de egy „z” is bekerül a szövegbe.
- Nézetet váltasz, és néha egy másik fájl tabja záródik be.
- Kettéosztott ablakban váltasz nézetet, és eltűnik az ablak egyik fele.
- Megnyomod a „Send” gombot, miközben egy másik program új kérdéseket írt a fájlba. Ritkán a gomb felülírja a fájlt a te szövegeddel, és az új kérdések üzenet nélkül elvesznek.

**Mi változik?**

- A Ctrl+K utáni billentyű nem kerül be a szövegbe.
- A váltás csak a saját fájlod tabját cseréli le, és az ablak felosztása megmarad.
- Ha a fájlban újabb szöveg van, a „Send” és a „Save” nem ment. A fájl és a te szöveged is megmarad, és a szöveg alatti sávban megjelenik, mit tehetsz.

**Mi nem változik?** Ha visszavonsz egy változást, a fájl továbbra is mentetlennek látszik. Ezt a javítást kihagytuk, mert ritkán eldobhatta volna egy másik fájl szövegét. Nem változik a Ctrl+S és az automatikus mentés sem. Ha egy másik program közben írt a fájlba, ezek ritkán továbbra is felülírhatják az új szöveget. A két szöveg összefésülése egy későbbi fejlesztés.

**Mibe kerül, és mi mehet rosszul?** Ha a Ctrl+K-t a saját beállításaidban másra használod, az utána 5 másodpercen belül leütött betű elvész. Ha a kettéosztott ablak egyik felében egyetlen fájl van, nézetváltáskor egy pillanatra egy üres tab is megjelenik mellette.

**Mit kérünk tőled?** A terv jóváhagyását.
