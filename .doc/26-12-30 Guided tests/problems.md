# Problems while the user helped with the trial (2026-12-31)

The user asked for this list, so that the causes can be repaired as soon as possible. One small task, "start the trial in the terminal", took the user four attempts and four questions.

## What happened

| # | What the user met | Mistake of Claude | Cause |
| --- | --- | --- | --- |
| P1 | The question file said "answered, nothing for you to do", while Claude waited for the user in the chat. The user calls it a serious bug. | Did not update the first line when it began to wait elsewhere. | The example in `SKILL.md` promises "Nothing for you to do". No script and no part of the planned bridge has the state "Claude needs you, outside of this file". |
| P2 | Ticked "yes, start the trial", then had to ask for it again in the chat. | Promised in the file to start the session itself. | The app starts a session only after a message in the chat. A tick in the file reaches Claude as an automatic event. The skill does not know this limit. |
| P3 | The first command for the terminal ended with an error. | Did not try the command before handing it over: `--allowedTools` took the prompt as its value. | No rule says that a command for the user is tried first. |
| P4 | The second command started, but the trial could not run. | Repaired only the visible error, and again did not try it: the trial server was not loaded. | The same as P3. |
| P5 | Did not know whether to do something in the terminal, and had to ask twice. | Gave the steps in the middle of other news. The message did not say how the user sees that it worked. | A task for the user has no fixed form: what to do, what you will see, what comes after. |
| P6 | Was asked to choose without knowing that the terminal program was already there. | Wrote "not found, it would have to be installed" after looking only at the PATH. The VS Code extension brings the program along. | Claimed more than it had checked. |

## Repairs

R2, R3, R4 and R6 are done in the text of the skill (approved by the user, 2026-12-31), in the repository and in the installed copy. R1 and R5 are approved by the user (round 13, 2026-12-31): R1 is task 10 of [todo.md](todo.md), R5 is task 6.

- **R1 (P1), bridge:** a state "Claude needs you elsewhere", with the place and the task in one sentence. The bridge writes it and gives the sound. The state "in progress" never promises that there is nothing to do.
- **R2 (P1), skill, at once:** the example says only that the answers were read. When Claude begins to wait for the user in another place, and when that ends, it changes the first line with `take`.
- **R3 (P2), skill:** before a question promises a new session, say that the user has to ask for it in the chat.
- **R4 (P3, P4), skill:** a command for the user is tried first, in the same folder and with the same parameters as far as possible. If it cannot be tried, the text says so.
- **R5 (P5), guided steps:** each task for the user has three parts: what to do, what you see when it worked, and what comes next. One step at a time. This is what part 3 of this feature is for, so these events are examples for its manual check.
- **R6 (P6), skill:** "not found" names where Claude has looked.

