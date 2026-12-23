# CKEditor upgrade (Milestone 0c)

User's request, 2026-12-23: "start Milestone 0c".

Input:

- `.doc/project-starting-spec.md`, section "0. Clean base"
- `.doc/plans-issues.md`, notes under Milestone 0c

## Decisions

- 2026-12-23, user: a throwaway trial (spike) of CKEditor 49 outside the repository comes first.
- 2026-12-23, user: the "Powered by CKEditor" logo is accepted.
- 2026-12-23, user: after the trial, upgrade fully to CKEditor 49.3.2.
- 2026-12-23, user: fix the line breaks, so that line wraps and hard breaks both survive. Accept that a bare web address becomes `[address](address)`: the rendered document stays the same. A new sample records it as a known change of style.
- 2026-12-23, user: only the source of the editor stays in git. It moves into the main project (one `package.json`, one lock file), and the finished file is built when it is missing or out of date. No critics for this decision: it is cheap to reverse.
- 2026-12-23, user: switch on task lists, start numbers of numbered lists and more code block labels (`plantuml`, `mermaid`, `json`, `js`). Titles of images and links wait for Milestone 1, because they need `GeneralHtmlSupport`.
- 2026-12-23, user: the feature uses Example Mapping, with the four rules in `spec.md` section 5. The broken shortcut for a quote (Ctrl+Shift+Alt+B) is repaired here.
- 2026-12-23, user: the lost underline goes to the backlog.
- 2026-12-23, user: spec and brief approved. Spec review by a sub-agent, and a test reader for the brief.
- 2026-12-23, user: all findings of the spec review (F1 to F7) and the new examples of the two rules are accepted. The licence notices of the bundled libraries go to the backlog.
- 2026-12-23, user: italics inside a word are kept, with our own Markdown writer instead of CKEditor's. New sample `italic-in-word` in `RoundTrip.MeaningKept`.
- 2026-12-23, user: front matter must stay closed; repaired now, with the new rule `File.FrontMatterClosed`. Footnotes stay a known failure until Milestone 1.
- 2026-12-23, user: has no time for the manual check; Claude does it.
- 2026-12-23, user: the logo stays at the bottom right, with a dark background in dark themes and room for it below the text; a rule checks that it is visible. The two small findings of the review (R4, R5) go to the backlog. No Phase 5 and 6.
