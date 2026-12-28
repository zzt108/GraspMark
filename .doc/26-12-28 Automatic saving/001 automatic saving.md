# Automatic saving can stop when another program writes at that moment

Chosen by the user on 2026-12-28 as the next work after PR 18, because it turns the full test run red from time to time. The report as it stood in `.doc/plans-issues.md`:

- **Actual:** the user types in the formatted view with `files.autoSave` set to `afterDelay`, and another program writes the file before the automatic save. In 4 of 108 tries in VS Code 1.151.1 the text of both was in the view, but the document stayed unsaved, without a message. In the 2 of them that were watched longer, nothing was saved in the next 25 seconds either.
- **Expected:** the text of both is saved (`File.SaveKeepsNewerText`).
- Measured again on 2026-12-28 with the steps of the test: 2 of 75 tries with version 0.2.17 and 3 of 75 with 0.2.18.
- The example "automatic saving" in `test/features/File.feature` turns red then, about once in 27 runs.

The report assumes a fault in Graspmark. `facts.md` shows that the fault is in the test.
