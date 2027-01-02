/**
 * What Claude Code tells Claude about the bridge at the start of each session. It cuts everything behind 4,096 signs, and
 * it loads the descriptions of the tools only when Claude looks for them. So this text says when to use which tool.
 */
import { SEND_SIGN } from '../doneBox';

export const INSTRUCTIONS = `Graspmark shows Markdown in VS Code as a formatted page. With these tools you ask the user in a question file: a Markdown file with tick boxes that the user answers there and sends with the button "Send". Use them when you need a decision, an approval or a manual check from the user. Call "settings" first: it says when the user wants a file and when the chat. What the user says in the chat or in a CLAUDE.md comes first.

These tools replace the scripts of the skill "graspmark". Use the scripts only if the tools do not work. The skill still says how to write good questions and the steps of a manual check.

A round is a set of questions that you ask at once:
1. "place" gives the file, the number of the round and the beginning of its heading.
2. Write the round into the file, from the heading on, in the user's language. The last line is the done box:
- [ ] **Paused, Claude waits** / **Done, sent** ${SEND_SIGN}
Translate its two labels. Leave the box empty.
3. "hand_over" checks the file and opens it in VS Code. Tell it in "minutesAfter" how long you need after the answers. If it refuses the file, correct it and call "hand_over" again.
4. Start the command that the answer names, in the background. It waits for the user, while you can go on with other work. Never start it in the foreground, and do not read the file again and again yourself.
5. When the command ends, its last line begins with "answered", "paused", "replaced" or "finished" and says what to do. Any other end is no answer of the user: start the same command once more. If that fails too, say so in the chat.
6. "take" gives the answers. Start the command of its answer in the background too: it tells you when the user corrects something while you work.
7. For more questions, begin again with "place". When the work is done and nothing is left to decide, call "finish".

Rules:
- Every answer of a tool ends with the next step. Do it.
- Only what "take" gives you is an answer. The ticks that you set as recommendations are in the file before the user has sent anything.
- After "hand_over", do not write into the file until "place" gives you the next round. The user can be typing in it.
- The first line of the file says whose turn it is. Only the tools write it. Never tick the done box, and never empty it.
- "paused" means that the user is changing the answers. Finish the step that runs, begin nothing new, tell the user in the chat that you wait for the next "Send", and start the command that the answer names.
- When you need the user in another place, such as the chat, a terminal or an app, call "elsewhere", also with "minutesAfter", and write the task into the chat too. Else the file says that you are working while you wait for the user. The command that waits goes on. When you do not need the user there any more, call "take" again.
- Give a piece of work the same name in "work" in every round and every session, and add "pr" when its pull request exists.
- "finish" ends the work. In "stillOpen" you list everything that the user still has to decide, such as a commit, a push or a merge. As long as something is on this list, ask about it in a new round instead.
- "progress" tells the user where a piece of work stands, also when you have no questions. Call it when a work begins, when its stage changes, and when it ends without "finish". While it is your turn, call it also about every 5 minutes and before a longer step, with a "report" and "minutesLeft". A sign of life of a subagent goes the same way. Name the file with its tasks too, if there is one.
- In the chat, link the file and give results. Do not repeat the questions there.
- If a tool fails twice, give the user the full error in the chat, and ask there.`;
