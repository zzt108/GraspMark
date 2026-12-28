# Manual check: opening links

What the tests cannot show: whether the hint is noticed, whether the jump is easy to follow, and whether a website really opens in the browser with the same address. Specification section 5.

Setup (2026-12-28): the test copy of VS Code 1.151.1 in portable mode, the package `graspmark-0.2.17.vsix` built from the commit fc93eb7, generated files in a temporary folder: `kerdesek.md` (a question file with the links), `terv.md` (long, with headings), `koltseg.ts`. Claude prepares it, the user does the steps.

| # | Do | Expected | Outcome |
| --- | --- | --- | --- |
| 1 | Rest the mouse on the link `https://example.com` whose address is `terv.md` | A hint with `terv.md` and "Ctrl+click to open" | OK |
| 2 | Click "a kirándulás terve" without Ctrl | Nothing opens, the Markdown of the link shows | OK |
| 3 | Ctrl+click the same link | `terv.md` opens in the formatted view, in a new tab | OK |
| 4 | Back in `kerdesek.md`, Ctrl+click "nyitott kockázatok" | The open tab of `terv.md` comes to the front, with the heading "Nyitott kockázatok" at the top | OK, but **not easy to follow** |
| 5 | Back in `kerdesek.md`, Ctrl+click "koltseg.ts, 20. sor" | `koltseg.ts` opens, with the cursor in line 20 | OK |
| 6 | Back in `kerdesek.md`, Ctrl+click "próbaoldal", then "Open" | VS Code asks first; the browser shows `https://example.com/?q=a%26b` | OK |
| 7 | Ctrl+click "ablak bezárása" | The window stays open, a message says that Graspmark does not open this kind of link | OK |

## Result

Done by the user on 2026-12-28: all seven steps did what was expected, also the website in the real browser with `%26` unchanged. The log of the test copy holds no text and no address of the links.

**Step 4, a finding:** the link led to the right heading, but the user did not see at first where they had got to. Repaired in task 13: the line is coloured for two seconds.

**Step 4, repeated with the repaired package:** OK, now easy to follow (user, 2026-12-28).
