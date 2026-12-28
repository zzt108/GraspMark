# Facts: why the text was not saved

Measured on 2026-12-28 with the installed package in VS Code 1.151.1, on the hidden desktop.

## The question

The test changes the settings file of its VS Code to switch automatic saving on, with a delay of 1 second, and waits 2 seconds. It does this right after VS Code has started. Then it types a letter, and another program writes the file. Why does the example turn red from time to time?

There are two causes. Both are in the test.

## First measurement: tries that stay unsaved

400 tries: 25 rounds, each with 16 copies of VS Code side by side. The log of VS Code was set to `trace`, so it names each automatic save that VS Code plans. These log lines hold the path of the file, not its text.

| Automatic saving switched on | Tries | Stays unsaved | Typed letter is missing |
| --- | --- | --- | --- |
| after the start, as in the test | 300 | 6 | 1 |
| before the start | 100 | 0 | 1 |

In all 6 tries that stayed unsaved:

- VS Code had planned no automatic save.
- The view showed the text of both, and VS Code showed no message.
- The settings file was then written once more, with a delay of 1001 instead of 1000. After that the file on the disk held the text of both.

**Cause 1:** automatic saving was not on, most likely because VS Code missed the change of its settings file. Graspmark was never asked to save. Why VS Code misses the change is not known. A comment at `WindowPlan` in `test/window/realVsCode.ts` already names this behaviour.

The spec review found the 2 tries in which the letter is missing. Their log was not kept, so a second measurement followed.

## Second measurement: tries in which the letter is missing

400 tries in the same way, automatic saving always on before the start, and no change of the settings later. The script read the file directly before the other program wrote it.

| Delay of automatic saving | Extra wait before the other program writes | Tries | Stays unsaved | Letter already saved before the write | Letter missing at the end |
| --- | --- | --- | --- | --- | --- |
| 3 seconds | none | 200 | 0 | 0 | 0 |
| 1 second | none | 100 | 0 | 0 | 0 |
| 1 second | 0 to 1.2 seconds, by chance | 100 | 0 | 25 | the same 25 |

- The letter was missing exactly when it had already been saved: in 25 of 25 tries. In the other 375 tries the file held the text of both.
- Without an extra wait, 61 to 1087 ms passed between the typing and the write. So on a busy computer the test alone can need more than 1 second.

**Cause 2:** the automatic save came first, and the other program then wrote over a file without unsaved changes. Its text counts then, and Graspmark is right to show it. The example wants to test the other order. The 2 tries of the first measurement look the same, but for them this was not seen directly.

## What was not measured

Whether text can be lost when the other program writes within the few milliseconds in which VS Code writes the file. No try showed it, but none was aimed at it.

## Other places with the same fault

Only two steps write the settings file after the start:

- `joinUnsaved`: the fault described here.
- `hideToolbar`: takes the last brace out of the file, to see that VS Code refuses to write into it. It puts the last brace back at the end. This needs the broken file itself, and no value of a setting changes. It should therefore not depend on whether VS Code noticed the change. This was read, not measured.
