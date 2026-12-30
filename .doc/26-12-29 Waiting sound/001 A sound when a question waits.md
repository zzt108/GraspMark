# A sound when a question waits

Input for Phase 1, from the backlog (`.doc/plans-issues.md`, "A sound when a question waits").

- The user's wish (2026-12-27): Graspmark gives a sound when a question waits for the user.
- One sound is not enough for the user: their Bluetooth speaker needs time to wake up. So there are two different sounds, 10 to 15 seconds apart: a short one that wakes the speaker (`chimes.wav`), then the signal (`Ring01.wav`).
- Decided (user, 2026-12-29): the scripts of the `graspmark` skill play the sound, because they run for every round, also when the question file is not open in VS Code. Replaced on 2026-12-30: the extension gives the sound for new questions, see `spec.md`.
- To decide in Phase 1: `written` or `watch`, a setting to turn it off, which sound, macOS and Linux.

## Facts (checked on 2026-12-29)

- `watch` runs in the background. It also starts again after each `take` and after a pause, when no new question waits. `written` runs once for each round, but Claude waits for its end.
- `watch` knows only the path of the question file, not the folder of the project. The settings are read from `.vscode/settings.json` of the project, then from those of the user.
- Lengths: `chimes.wav` 1.2 seconds, `Ring01.wav` 5.7 seconds. Both belong to Windows.
- The tests run both scripts many times, on Windows only. They must stay silent.
- The rule in the user-level `CLAUDE.md` also covers another pair of sounds, for a handoff file. That one is not part of this wish.
