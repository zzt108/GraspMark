# Diagramok a formázott nézetben

**Mi a gond?** Claude egy ábrával magyaráz el valamit a Markdown fájlban. A formázott nézetben viszont nem az ábrát látod, hanem a leírását, például ezt: `Anna -> Béla: Szia`. Fejben kell megrajzolnod, vagy át kell másolnod egy másik programba.

**Mi változik?**

- A PlantUML-ábrák helyén a rajz látszik. Ehhez nem kell internet, és nem kell mást telepíteni.
- Belekattintasz a rajzba, és megjelenik a forrása. Átírod, kilépsz belőle, és ott az új rajz. A táblázatok ma ugyanígy működnek.
- Szerkesztés közben a „Check” gomb megmondja, hogy hibátlan-e a forrás. Ehhez nem kell kilépned belőle.
- Hibás forrásnál a forrást látod, alatta a hibaüzenetet és a hibás sor számát. A „Copy error and source” gomb mindkettőt a vágólapra teszi, így beillesztheted egy AI-chatbe.
- Az ábra behúzhat egy másik fájlt, például közös színeket (`!include`). Csak a dokumentum mappájából és a megnyitott projektből olvashat, ahogy a képek is. Teljes elérési utat (`C:\...`) vagy egy másik gép mappáját nem fogad el.

**Mi nem változik?** A fájl szövege. A rajz csak a nézetben létezik, a fájlba nem kerül bele semmi. A listában vagy idézetben álló ábra továbbra is forrásként látszik. A Mermaid-ábrák is, azok a következő részben jönnek.

**Mibe kerül, és mi mehet rosszul?**

- A telepítőfájl 0,2 MB-ról nagyjából 1,9 MB-ra nő.
- Gépelés közben nem látod a rajzot, csak miután kiléptél a forrásból.
- Az első rajz a VS Code indítása után nagyjából egy másodpercet késhet. Addig a forrás látszik, és a szöveg egyszer elcsúszhat.
- Ha egy ábra 10 másodperc alatt sem készül el, hibaüzenetet kapsz helyette. A gépelést ez nem akasztja meg, de az utána álló ábrák addig várnak.
- A széles ábra az ablak szélességére kicsinyül, és apró lehet. Nagyítani egyelőre nem lehet.
- A PlantUML egyik részének licence nem fér össze a Graspmarkéval. Amíg csak te használod, ez nem gond. Mielőtt bárki másnak odaadod, meg kell oldani.

**Mit kérünk tőled?** Most semmit: a tervet 2026. december 27-én jóváhagytad.
