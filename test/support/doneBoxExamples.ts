import { SEND_SIGN as S } from '../../src/doneBox.ts';

/**
 * What a done box is, for all who look for one: `src/doneBox.ts` and the scripts of the skill
 * (`QuestionFile.SameDoneBox`).
 */
export const WITH_DONE_BOX: [text: string, ticked: boolean][] = [
	[`- [ ] done ${S}`, false],
	[`* [x] done ${S}`, true],
	[`+ [X] done ${S}`, true],
	[`   - [ ] three spaces before it ${S}`, false],
	[`- [ ] ${S} text behind it`, false],
	[`- [ ] ${S}`, false],
	[`a\n- [x] done ${S}\nb`, true],
	// The last one counts.
	[`- [ ] ${S}\n- [x] ${S}`, true],
	[`- [x] ${S}\n- [ ] ${S}`, false],
	// Closed blocks before it, one of them inside a longer fence.
	[`\`\`\`\n- [ ] ${S}\n\`\`\`\n- [x] done ${S}`, true],
	[`\`\`\`\`\n\`\`\`\n- [ ] ${S}\n\`\`\`\`\n- [x] done ${S}`, true],
	[`~~~\n\`\`\`\n~~~\n- [x] done ${S}`, true],
	// No fence: a sign of its kind stands behind it in the line.
	[`\`\`\`a\`\`\`\n- [x] done ${S}`, true],
];

export const WITHOUT_DONE_BOX: string[] = [
	'',
	'- [ ] done',
	`done ${S}`,
	`- done ${S}`,
	`1. [ ] done ${S}`,
	`-[ ] done ${S}`,
	`- [ ]${S}`,
	`- [y] done ${S}`,
	`    - [ ] four spaces ${S}`,
	`\`\`\`\n- [ ] done ${S}\n\`\`\``,
	`~~~ md\n- [ ] done ${S}\n~~~`,
	// A line separator is no line end here.
	`\`\`\`a\u2028b\n- [ ] done ${S}`,
	// Not closed, or closed by the wrong fence only.
	`\`\`\`\n- [ ] done ${S}`,
	`\`\`\`\`\n\`\`\`\n- [ ] done ${S}`,
	`\`\`\`\n\`\`\` md\n- [ ] done ${S}`,
	// Only spaces and tabs may follow the closing fence.
	`\`\`\`\n\`\`\`\u00a0\n- [x] done ${S}`,
];
