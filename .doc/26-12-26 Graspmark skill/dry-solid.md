# DRY and SOLID analysis: a `graspmark` skill

Date: 2026-12-26. Looked at: the production code in `git diff main` on `feature/graspmark-skill`, including the changes that are not committed yet, the code it calls, and the texts that say the same things. The measure is [spec.md](spec.md). The reviewer did not write the code.

DRY means "Don't Repeat Yourself": each piece of knowledge has one place. SOLID stands for five design principles: Single Responsibility (SRP), Open/Closed (OCP), Liskov Substitution (LSP), Interface Segregation (ISP) and Dependency Inversion (DIP). YAGNI means "You Aren't Gonna Need It": do not build for a need that nobody has.

## Summary and verdict

**Good. Nothing has to change before the merge.** There are four findings: one medium, three low. All are about DRY. There is no SOLID finding.

The two scripts and the three definitions of the done box repeat knowledge on purpose. Tests keep most of it in step: the done box, the settings with their values and defaults, the signs allowed in a folder, the error cases. Two pieces are left that no test keeps in step: what the heading is (D1), and when two texts are different (D2). If only one thing is done, do D1 and D2 together: they need the same kind of example.

| Finding | Principle | Severity | Recommendation |
| --- | --- | --- | --- |
| D1: the heading is defined twice, without shared examples | DRY | medium | do it |
| D2: "the text differs" means two things | DRY | low | do it with D1 |
| D3: no test compares the settings in the texts | DRY | low | do it, it is cheap |
| D4: two skills say something about diagrams | DRY | low | one half sentence in `dev-workflow` |

## Findings

### D1 (medium): the heading is defined twice, without shared examples

- **Place:** `question-file.sh:32-34` (`heading_of`), `question-file.ps1:57-62` (`Get-Heading`), and in words `SKILL.md:68`.
- **Principle:** DRY. The done box has one list of examples for all its definitions. The heading has none.
- **Evidence:** both scripts skip the first line, take the first line that begins with `# `, and drop spaces and tabs at its end. The examples in `QuestionFile.feature` and `questionScripts.test.ts` use only plain headings (`# Round 1`, `# R`). No example has spaces behind the heading, a `## ` line before it, a second `# ` line, or a `# ` line in a code block before it.
- **Why it matters:** the heading decides between `answered` and `replaced`. If somebody changes the definition in one script only, all tests can stay green, and that script then takes a sent answer for another round. By reading, the two agree today.
- **Proposed change:** one more `Scenario Outline` in `QuestionFile.OnlyNewAnswers` with these four cases, run with both scripts like the others.
- **Cost:** about 15 lines, and a few more starts of the scripts in the fast tests. No production code.
- **Benefit:** the last definition that decides about an answer is kept in step.

### D2 (low): "the text differs" means two things

- **Place:** `question-file.sh:162` (`cmp`) and `:62`, against `question-file.ps1:182`, `:176` and `:106` (`-cne`).
- **Principle:** DRY. The same rule, "the text differs from the one that was written or taken last", has two meanings.
- **Evidence:** bash compares bytes. PowerShell's `-cne` compares by the rules of a language and skips some characters. I tried the operator alone, in 5.1 and in 7: a soft hyphen or a zero width joiner more or less, and `é` as one character or as `e` with an accent, all count as "not different". Different emojis do count as different. Elsewhere the same script compares exactly (`StringComparison::Ordinal`, lines 59 and 72).
- **Why it matters:** very little today. A correction that changes only such a character is not noticed by the PowerShell script. A heading that differs only in this way is `replaced` in bash and the same in PowerShell.
- **Proposed change:** `-not [string]::Equals($a, $b)` in the three places. It compares exactly and also accepts the missing remembered text (`$null`). Add one example, `é` written in the two ways, beside those of D1.
- **Cost:** three lines and one example.
- **Benefit:** both scripts follow the sentence in the head of `question-file.sh:10-11`.

### D3 (low): no test compares the settings in the texts

- **Place:** `SKILL.md:24-26` and `docs/user-guide.md:182-184`. The source is `package.json:59-96`.
- **Principle:** DRY.
- **Evidence:** `questionScripts.test.ts:22-34` compares the scripts with `package.json`. `plugin.test.ts` reads `SKILL.md`, but not its settings. All names and values agree today.
- **Why it matters:** `SKILL.md` is what gives a value its meaning. If a value is added or renamed in `package.json` and the scripts, the tests are green, and Claude gets a word that the skill does not explain.
- **Proposed change:** one test in `plugin.test.ts`: `SKILL.md` names each setting and each of its values in backticks, and the user guide each value. Do not compare the explanations: they are written for different readers.
- **Cost:** about 10 lines, no measurable time.
- **Benefit:** a new value cannot be forgotten in the two texts.

### D4 (low): two skills say something about diagrams

- **Place:** `dev-workflow/SKILL.md:60` in AiPrompts ("Diagrams: encouraged"), against `SKILL.md:26` and `:120` here (the setting `diagrams`).
- **Principle:** DRY. Two places decide the same thing.
- **Evidence:** `SKILL.md:10` says that another skill wins over the settings. `dev-workflow/SKILL.md:54` says for one setting that it is overruled, the one for when to ask. For `diagrams` it says nothing. With the setting `none`, it is therefore open whether a question in a phase may have a diagram.
- **Proposed change:** in `dev-workflow`, "encouraged, of the kind that the setting `diagrams` allows".
- **Cost:** half a sentence, in the other repository, with a commit of its own.
- **Benefit:** the setting does what its description says. With the default, `plantuml`, nothing changes.

## Looked at, and no finding

- **Two scripts, three definitions of the done box:** decided by the user. `doneBoxExamples.ts` covers all three, and the sign itself with them.
- **One script for watching and for the settings (SRP):** two topics in one file. Splitting it would give four files and more commands in the skill. YAGNI.
- **`Test-Replaced` and `Get-Setting` in PowerShell** use the script's parameters `$Heading` and `$File` directly, while bash passes them on. Fine in a file of 225 lines.
- **The special case for `folder` in `setting` / `Get-Setting` (OCP):** one setting without a list of values. A general solution would have one user.
- **Where the user's settings lie:** bash asks for the system, PowerShell for `%APPDATA%`. Only the Windows path is tested, and the user guide says that the scripts are tested on Windows only.
- **The `if` lines for messages in `markdownEditor.ts:167-178`:** a table of commands would be longer than the lines it replaces.
- **The gear:** the button, the menu entry and the command palette all end in the one command `graspmark.openSettings`. The toolbar gets a function and does not know the messages. Good.
- **The `when` condition, now four times in `package.json`:** VS Code has no way to share it there. `markdownFiles.test.ts` checks each one.
- **The allowed signs of the folder** stand in both scripts, the setting's description and the user guide. The examples of `QuestionFile.SettingsRead` keep the scripts in step, and the two texts are short.
- **What an approval shows,** in `graspmark` and in `dev-workflow`: needed twice, because `dev-workflow` also has to work without this skill.
- **The installation command** in `README.md` and the user guide, and the same description in `plugin.json` and `marketplace.json`: short, for different readers, and a mistake there does no harm to an answer.

## Not checked

No build and no test ran for this analysis, because another review used them at the same time. That the two scripts agree on the heading (D1) comes from reading only. For D2, only PowerShell's operator was tried, not the whole script.

## After the fixes (2026-12-26)

Checked by reading. No test ran in this check.

| Finding | Status | Note |
| --- | --- | --- |
| D1 heading without shared examples | Fixed | Outline "The heading tells one round from another", with the four cases, run with both scripts |
| D2 "the text differs" means two things | Fixed | `Test-Same` compares sign by sign in all three places. Examples: the soft hyphen and the two ways to write `é` |
| D3 settings in the texts | Fixed | Test in `plugin.test.ts` for `SKILL.md` and the user guide |
| D4 diagrams in two skills | Dropped | By the user |
