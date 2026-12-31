# Hang a mappán kívüli kérdés-fájlokra is

## Mi a gond?

Több projekten dolgozol egy VS Code ablakban. A `dev-wf-cli` kérdés-fájlja nyitva van, új kérdés jön, a Send gomb megjelenik, de nincs hang.

## Mi változik?

- Ma: csak a VS Code-ban megnyitott mappa kérdés-fájljai szólnak.
- Utána: szól az is, ami tabon van, amit a Graspmark egyszer már látott, és a Claude Code megbízott projektjeinek kérdés-fájljai is, már az első kérdésnél. Az AI-nak semmit nem kell csinálnia.

## Mi nem változik?

A hang maga, a beállítások, és hogy egy kör csak egyszer szól. A bemondott projektnév külön, ezután jön.

## Mibe kerül, mi mehet félre?

- A látott kérdés-fájlok elérési útja a VS Code extension tárhelyén marad. A Graspmark olvassa a Claude Code `.claude.json` fájlját, de csak a projektek útját veszi ki belőle.
- A Claude Code fájlja nem hivatalos felület: ha megváltozik, az új projektek első kérdése néma, a többi szól. Más AI-eszközök támogatása backlog tétel.
- Az első indításkor a most váró körök (ma 3 fájl) egyszer mind megszólalnak.
- A megnyitott mappán kívüli fájlnál a saját (user) hangbeállításod számít, a projekté nem.
- Több ablaknál `twice` mellett a rövid ébresztő hang ablakonként megszólalhat. A jelzés egyszer.
- VS Code nélkül továbbra sincs hang.

## Mit kérünk tőled?

A spec jóváhagyását.
