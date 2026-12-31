# Manual check: the signal for question files outside the opened folder

**What it shows:** the sound comes from the installed package for a file of another project, and the user can hear it. No test can show that.

**Setup:** a test copy of VS Code in portable mode, in a temporary folder, with `sound` = `twice`, one opened project and a `.claude.json` of its own. The user's own VS Code and files are not touched.

| Step | What Claude does | What the user should hear | Result |
| --- | --- | --- | --- |
| 1 | starts the test copy; the question file of `other-project` is on a tab; writes a round into it | wake-up sound, about 12 seconds later the signal | heard (user, 2026-12-31); signal started 13:33:14, 17 s after the write |
| 2 | writes a first round into `listed-project/.doc`, which is not open | the same, about 3 seconds later than in step 1 | heard (user, 2026-12-31); signal started 13:33:56, 17 s after the write |
