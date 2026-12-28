# Spec review: the test of automatic saving switches it on before the start

Reviewed on 2026-12-28: `spec.md`, `facts.md`, the raw results in `test/out/trial.jsonl` and the code they name.

## Summary and verdict

**Needs changes** before Phase 2.

The main design is right. A window of its own with the settings written before the start removes the measured fault "stays unsaved, no automatic save planned". The trial data also holds a second way in which the example turns red. `facts.md` does not report it, one case of it happened with automatic saving on from the start, and the spec says the opposite.

What holds up:

- The counts 300 / 6 / 6 and 100 / 0 for "stays unsaved" match `trial.jsonl`. All 6 had no planned save, showed the text of both, showed no message, and held the text of both after the second write.
- Nothing depends on the order or the number of the cases. Each case closes its tabs (`test/window/realVsCode.ts:690`). The other 5 cases split into 3 and 2 (`:1902-1905`). The only rule about a window index is `WINDOWS[0]` (`:2033`), and the new entry does not come first. The results of all windows are merged (`:2088`), and `File.steps.ts:477-478` finds a case by text, kind of write and kind of save.
- The other cases of today's windows need automatic saving off, as §3 says.
- The lint rule works with ESLint 7.32.0 as an `overrides` entry for `test/window/**`. On a scratch copy of the config it reported `realVsCode.ts` lines 657, 688, 1164 and 1181 and nothing else. `eslint-disable-next-line ... -- reason` works. I know no simpler guard that does the same job.

## Findings

### H1 (high): a second red outcome is left out, and it also happens with the setting on from the start

`test/out/trial.jsonl` has 2 tries of 400 in which the typed letter is missing: the file and the view hold `one\ntwo\nnew three\n`, the tab is not unsaved, and only 2 saves were planned instead of 3.

| Round | Copy | Automatic saving switched on |
| --- | --- | --- |
| 6 | 2 | after the start |
| 20 | 3 | **before the start** (the control) |

The example expects `onex\ntwo\nnew three` (`test/features/File.feature:559`), and `test/window/realVsCode.ts:686` records the file as it is. So both tries would turn the example red.

This makes these statements wrong or too strong:

- `spec.md` §4: "The control of the measurement ran in this way 100 times without an error." One of the 100 had this error.
- `facts.md`, table: it counts "Not saved" only as "the tab stays unsaved". The 2 tries are not mentioned.
- `spec.md` §1: the goal does not say that a second cause of a red example stays.
- `spec.md` §5: "every try is saved". These 2 tries count as saved (not unsaved), so the check can pass while the example fails. And if the check asks for the right text, then at 1 in 200 per try, 200 tries have a chance of about 6 in 10 to show at least one. The rate rests on 2 cases only, so it is very uncertain.

The likely cause is the edge case that §4 names: the automatic save (1 second) comes before the other program writes, the program then overwrites the letter, and VS Code loads the file again. **This is not proven.** The trial kept log lines only for unsaved tries (`test/out/trial.ts`, the `lines:` field). So the data cannot exclude that the letter was lost in another way, which would be a fault in the product.

Proposal:

1. Give the new window a longer delay, for example `files.autoSaveDelay` 3000. The save still fits into the time the step waits: up to 4000 ms (`realVsCode.ts:626`) plus 1500 ms (`:502`). The expected value does not change. This was not measured.
2. In the repeat of §5, read the file just before the other program writes. If it already has the letter, the save came too early. Keep the result of every try that does not end with the text of both.

### M1 (medium): `facts.md` says the second write had the same content, but it did not

`facts.md`: "The settings file was then written once more with the same content." The trial wrote `files.autoSaveDelay: 1001` instead of 1000 (`test/out/makeTrial.mjs`, the replacement of the restore line).

This matters for the conclusion. A changed value makes VS Code report a change of the setting even if it had read the first write. So the second write shows that automatic saving was not active. It does not show by itself that VS Code missed the change of the file. The fix (settings before the start) is right in both cases.

### L1 (low): the lint rule lets `window.settingsFile` pass

With the rule as described, `writeFileSync(window.settingsFile, ...)` and `fs.writeFileSync(settingsFile, ...)` are not reported (tried on a scratch file). The first is a natural way to write it, because every step gets a `Window` (`realVsCode.ts:1877-1888`, `:1949`). This selector reported both, and the same 4 lines of the real file:

```
CallExpression:matches([callee.name='writeFileSync'], [callee.property.name='writeFileSync'])
  :matches([arguments.0.name='settingsFile'], [arguments.0.property.name='settingsFile'])
```

(One line in the config.) `appendFileSync` and another name for the path still pass, which is acceptable.

### L2 (low): `hideToolbar` needs two exceptions, not one

It writes twice: the broken file (`realVsCode.ts:1164`) and the restore (`:1181`). The reason "needs a broken file" fits only the first.

### L3 (low): the control was not the planned design

`makeTrial.mjs` keeps the writes of `joinUnsaved` and the wait of 2 seconds in the control windows too. So "before the start, no write and no wait" was not measured. The repeat in §5 covers it, if it runs the changed step. Note that `makeTrial.mjs` cannot be used as it is: it looks for the restore line (`realVsCode.ts:688`) that the change removes.

## Proposed changes

`spec.md`, §1:

```diff
 The goal: the example runs in a VS Code in which automatic saving is on from the start, and no later test can bring the same fault back unnoticed.
+
+The measurement also showed a second, rarer way to a red example (2 of 400 tries): the typed letter is missing and nothing is unsaved. Most likely the automatic save came before the other program wrote. A longer delay of automatic saving makes this unlikely.
```

`spec.md`, §3:

```diff
-- The automatic case leaves the two halves of `JOIN_CASES` and gets an entry of its own, with `files.autoSave` set to `afterDelay` and `files.autoSaveDelay` set to 1000. The other cases keep automatic saving off, because they press Ctrl+S or answer the question at closing.
+- The automatic case leaves the two halves of `JOIN_CASES` and gets an entry of its own, with `files.autoSave` set to `afterDelay` and `files.autoSaveDelay` set to 3000. The other cases keep automatic saving off, because they press Ctrl+S or answer the question at closing.
```

```diff
-**The lint rule** (`no-restricted-syntax`, only for `test/window/`) refuses `writeFileSync(settingsFile, ...)` and names `WindowPlan.settings` as the way to go. `hideToolbar` gets an exception with its reason, because it needs a broken file while VS Code runs.
+**The lint rule** (`no-restricted-syntax`, only for `test/window/`) refuses `writeFileSync` of `settingsFile` or `window.settingsFile` and names `WindowPlan.settings` as the way to go. `hideToolbar` gets two exceptions with their reasons: it needs a broken file while VS Code runs, and it puts the old file back.
```

`spec.md`, §4:

```diff
-- **Automatic saving is on while the file opens.** Nothing is unsaved then, so nothing is saved. The control of the measurement ran in this way 100 times without an error.
-- **The automatic save comes before the other program writes.** Possible as before, if the test needs more than 1 second between the typed letter and the write. The change does not make this more likely.
+- **Automatic saving is on while the file opens.** Nothing is unsaved then, so nothing is saved. In the control of the measurement no try of 100 stayed unsaved.
+- **The automatic save comes before the other program writes.** Then the program overwrites the typed letter and the example turns red. With a delay of 1 second the measurement had 2 such cases of 400 (cause not proven), one of them in the control. The delay is now 3 seconds.
```

`spec.md`, §5:

```diff
-| Repeat the changed step 200 times in the test copies (about 8 minutes) | every try is saved. With the old fault about 4 would not be |
+| Repeat the changed step 200 times in the test copies (about 8 minutes), and read the file just before the other program writes | every try ends with the text of both in the file and nothing unsaved. The file never has the typed letter before the other program writes. With the old fault about 4 tries would stay unsaved |
```

`facts.md`:

```diff
-- The settings file was then written once more with the same content. After that the file on the disk held the text of both.
+- The settings file was then written once more, with a delay of 1001 instead of 1000. After that the file on the disk held the text of both.
+
+In 2 other tries (one after the start, one before the start) the typed letter was missing from the file and from the view, and the tab was not unsaved. These would turn the test red too. Their log was not kept, so their cause is not known.
```

```diff
-VS Code missed the change of its settings file, so automatic saving was not on. VS Code had nothing to do, and Graspmark was never asked to save. When VS Code noticed the setting, the save was right.
+In the 6 unsaved tries automatic saving was not on, most likely because VS Code missed the change of its settings file. VS Code had nothing to do, and Graspmark was never asked to save. When the setting took effect, the save was right.
```

## What was not checked

- VS Code was not started. `test:all`, `probe`, `webpack` and `package` were not run. `npm test` and the type check were not run.
- The trial was not repeated. The VS Code logs of the 2 cases in H1 no longer exist in the results.
- A delay of 3000 was not measured.
- The statement about `hideToolbar` and a missed change of the broken file stays read, not measured.
- The code for saving (`src/`) was not reviewed again.

Commands run: `npm run lint` (green), and `npx eslint` with a copy of the config in the scratchpad, on the repository and on a scratch probe. No file of the repository was changed except this one.

## Notes of the main session (2026-12-28)

- **H1:** holds. A second measurement of 400 tries proved the likely cause: the letter was missing in 25 tries, and in all 25 it had been saved before the other program wrote. With a delay of 3 seconds all 200 tries were right. See `facts.md`.
- **M1, L1, L2:** hold. `facts.md` and `spec.md` are corrected.
- **L3:** holds. The second measurement ran the planned design: settings before the start, no later write and no wait.
- The repeat of 200 tries in `spec.md` section 5 is replaced by these 200 tries.
