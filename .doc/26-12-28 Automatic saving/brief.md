# Az automatikus mentés tesztje

**Mi a gond?** A teljes tesztfutás körülbelül minden 27. alkalommal piros lesz. Úgy látszott, hogy a Graspmark néha nem menti el a szöveget, ha közben egy másik program is írja a fájlt. A mérések szerint a teszt hibás, két okból:

- **Későn kapcsolja be az automatikus mentést.** A VS Code ezt indulás közben néha nem veszi észre, és akkor nem ment.
- **Túl rövid a mentés késleltetése.** Lassú gépen a mentés megelőzi a másik programot, az pedig felülírja a már elmentett betűt.

**Mi változik?**

- **A teszt már bekapcsolt automatikus mentéssel indítja a VS Code-ot.** Így nincs mit elszalasztani.
- **A mentés 1 helyett 3 másodpercet vár.** Így a másik program biztosabban előbb ír.
- **Egy új ellenőrzés jelez,** ha később valaki megint futás közben írná át ezt a beállítást egy tesztben.

**Mi nem változik?** Maga a Graspmark. A teszt is ugyanazt várja el, mint eddig: mindkét szöveg legyen a fájlban.

**Mibe kerül, és mi mehet rosszul?** A teljes tesztfutás eggyel több VS Code-ot indít, ezért kicsit több memória kell hozzá, és lassabb lehet.

**Mit kérünk tőled?** A terv jóváhagyását.
