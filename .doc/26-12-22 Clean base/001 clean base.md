# Clean base (Milestone 0b)

User's request, 2026-12-22: "kezdjük a Milestone 0b Phase 1-et" (let's start Phase 1 of Milestone 0b).

Decided before: the rest of Milestone 0 is split again. 0b changes everything except CKEditor, 0c upgrades CKEditor.

Input:

- `.doc/project-starting-spec.md`, section "0. Clean base"
- `.doc/plans-issues.md`, notes under Milestone 0b and the two data loss bugs under Issues

## Decisions

- 2026-12-22, user: block all images from the web now. Loading them after a click comes with Milestone 1.
- 2026-12-22: Ctrl+Shift+E stays the key that switches the views. The original extension is uninstalled, so nothing competes for it.
- 2026-12-22, user: the page inside the real VS Code is checked automatically, with Playwright. No manual check instead of it.
- 2026-12-22, user: the feature uses Example Mapping.
- 2026-12-22, user: the rules and examples are approved. If VS Code refuses an edit, the user sees an error message and the text stays in the view.
- 2026-12-22: identity `zzt108.graspmark` 0.1.0, `GPL-3.0-or-later`. With a GitHub repository the version becomes `0.1.<number of the pull request>`.
