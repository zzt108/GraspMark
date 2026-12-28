# Másolás és futtatás gomb a kódblokkokon

**Mi a gond?** Egy fájlban, például Claude kérdései között, van egy parancs, amelyet le kell futtatnod. Kijelölöd, kimásolod, terminált nyitsz, a jó mappába lépsz, beilleszted. Többsoros scriptnél könnyű egy sort kihagyni.

**Mi változik?**

- **Minden kódblokk jobb felső sarkában van egy "Copy" gomb.** Pontosan a kódot másolja, a keretező jelek nélkül.
- **A PowerShell, Bash és cmd blokkokon van egy "Run" gomb is.** Az első kattintásra visszakérdez ("Run now?"), a másodikra futtat.
- **A script új terminálban fut,** a projekt főmappájában. A kimenetet ott látod, és a terminál utána is nyitva marad.
- **Claude is tudni fog a gombról,** ezért a parancsokat úgy írja majd a kérdésfájlba, hogy futtathatók legyenek.

**Mi nem változik?** A fájl szövege. A "Run" nem menti el a dokumentumot, és semmit nem ír bele. Magától semmi nem indul el.

**Mibe kerül, és mi mehet rosszul?**

- Minden futtatás új terminált nyit, ezeket te zárod be. Ha a VS Code újraindul vagy újratölt, a még futó script leáll. Az egyik blokk nem emlékszik arra, amit a másik csinált.
- Egy idegentől kapott fájlban a script ugyanolyan veszélyes, mintha te írnád be. Ha láthatatlan jel van benne, nincs "Run". Olyan mappában sincs, amelyet a VS Code-ban nem jelöltél megbízhatónak. Ha viszont egy megbízható projekt ablakában nyitsz meg egy máshonnan kapott fájlt, abban ott a gomb. Egy látható, de rossz szándékú parancstól viszont ez nem véd: azt neked kell elolvasnod.
- A PowerShell scriptre arra az egy futtatásra nem érvényes a Windows tiltása. A gép beállítása nem változik.

**Mit kérünk tőled?** A terv jóváhagyását.
