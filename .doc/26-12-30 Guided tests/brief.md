# Ellenőrzés gombokkal, és oldalak, amik maguktól megnyílnak

## Mi a gond?

Elkészül egy új funkció, és valakinek ki kell próbálnia. Ma Claude egy táblázatot ír a lépésekkel. Te megkeresed a fájlt, megnyitod, végigmész a lépéseken, és szavakban leírod, mi történt. A hangjelzésből azt sem tudod, melyik projekt vár rád.

Claude a kérdéseit egy szövegfájlba írja, ez a **kérdésfájl**. Egy **kör** egy adag kérdés: Claude megírja, te válaszolsz és elküldöd.

## Mi változik?

- **A hang megmondja, ki vár:** a jelzés kimondja a projekt nevét és a kérdésfájl számát, például „GraspMark 2”. Második fájl akkor van, ha egy projektben két munka fut egyszerre. Mindkettő a saját fájljában folytatódik, amíg kész nem lesz.
- **A fájl megmondja, hol tartunk:** a címében a pull request (PR) száma és a kör száma áll, például „PR 25, 3. kör”. A körök minden PR-nél 1-től indulnak.
- **Az oldal magától megnyílik:** ha Claude megírta a kérdésfájlt, az megjelenik a VS Code-ban. Ha épp írsz, melletted nyílik meg.
- **Minden lépésnek gombja van:** „OK” vagy „Valami más”, alatta hely a megjegyzésnek. Amihez nem kell emberi szem vagy fül, azt Claude előre kipróbálja, és odaírja, mit talált. Te megismételheted.
- **A „kész” tényleg kész:** a fájl tetején csak akkor áll ez, ha már nincs mit eldöntened. Ilyenkor a régi kérdések eltűnnek, és az olvasható ott, hogyan zárult a munka.

## Mi nem változik?

- A válaszokat továbbra is a **Send** gombbal küldöd el, és utána is megállíthatod Claude-ot, ha javítanál valamin.
- Minden sima szövegfájlban van, a Graspmark nélkül is olvasható.
- Semmi nem hagyja el a gépedet a Graspmark miatt.

## Mibe kerül, és mi romolhat el?

- A Claude Code-ot egyszer össze kell kötni a Graspmarkkal. A Graspmark megmutatja a parancsot, és ha beleegyezel, le is futtatja.
- Eggyel több kis program fut: ez nyitja meg az oldalt, és ez szól Claude-nak, ha válaszoltál. Ha nem működik, minden úgy megy, mint ma.
- A nevet a Windows angol hangja mondja ki, ezért egy magyar név furcsán szólhat. Vissza lehet állítani hangfájlra.
- Még ki kell próbálni, hogy Claude magától folytatja-e a munkát a **Send** után. Ha nem, te döntöd el, hogyan tovább. A kiút megvan: a várakozás a mai módon marad, a többi elkészül.

## Mit kérünk tőled?

A részletes terv, a [specifikáció](spec.md) jóváhagyását. Ez az oldal annak a rövid összefoglalója.
