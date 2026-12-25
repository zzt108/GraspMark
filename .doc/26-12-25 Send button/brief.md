# Küldés gomb a formázott nézetben

**Mi a gond?** Claude egy fájlba írja a kérdéseit, te ott válaszolsz. Kétszer is elakadhat a dolog: nem látszik, hogy a fájl még rád vár-e, és ha elfelejted elmenteni, Claude a régi, előre bejelölt válaszokat olvassa.

**Mi változik?** A kérdésfájl alján egy sáv jelenik meg. Kiírja, hogy a fájl el van-e küldve, és van rajta egy „Send” gomb. Megnyomod, öt másodpercig visszaszámol, közben az „Undo” gombbal meggondolhatod magad. Utána kipipálja a „Kész” dobozt és ment. A „Sent” felirat csak akkor jelenik meg, ha a fájl tényleg mentve van.

```
 Not sent yet                [ Send ]
 Sending in 3                [ Undo ]
 Sent
```

Ha küldés után módosítasz, a „Kész” doboz kiürül, és újra küldened kell. Ha Claude a visszaszámlálás alatt új kérdéseket ír a fájlba, a válaszod nem megy el, és a sáv ezt kiírja.

**Mi nem változik?** Más Markdown-fájlokban nincs sáv. A „Kész” dobozt továbbra is kipipálhatod kézzel, és a Ctrl+S is működik.

**Mibe kerül, és mi mehet rosszul?** A sáv egy sornyi helyet foglal. A „Sent” annyit jelent, hogy a fájl mentve van; ha Claude már nem fut, a chatben kell szólnod neki. Ha a visszaszámlálás alatt bezárod a nézetet, a fájl nem megy el. A „Kész” doboz pipáját a Ctrl+Z nem vonja vissza, csak egy újabb kattintás.

**Mit kérünk tőled?** A terv és a példák jóváhagyását.
