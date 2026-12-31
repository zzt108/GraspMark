# No sound for a question file of another project

Request of the user, 2026-12-31 (translated from Hungarian):

> In my dev-wf-cli project there is no sound. The dialogue file is open, I get a new question, the Send button appears, but there is no sound.
>
> The base use case is that I work on several projects at the same time, but I only open the dialogue files from Claude Code. So I do not know which folder I am in. What can Graspmark do so that this is well supported? Is there no list of trusted folders? All of them shall ring!

## Cause (found 2026-12-31)

The extension watches question files of the opened folders only (`src/vsCodeQuestions.ts`). The formatted view shows the Send button for any file. VS Code had `GraspMark/.doc` open, so the file of `dev-wf-cli` was outside, and the memory of the bells had no entry for it.

VS Code gives an extension no list of trusted folders, only whether the current window is trusted.
