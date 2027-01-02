/** Works for the page of the Work Dashboard, as the host would tell them. */
import type { DashboardPage } from '../../src/dashboardMessages.ts';
import { dashboardPage } from '../../src/workPage.ts';
import type { Work } from '../../src/works.ts';

/** 2027-03-01 at 14:00. */
export const NOW = new Date(2027, 2, 1, 14, 0).getTime();
export const minutesAgo = (minutes: number) => NOW - minutes * 60_000;

export type WorkOf = Partial<Work> & { name: string };

/** The data of the page with these works. The key of a work is its name, if nothing else is said. */
export function pageOf(works: WorkOf[], leftOut = 0): DashboardPage {
	const list = works.map((work): Work => ({ key: work.name, project: 'Shop', section: 'claude', isOpened: true, activity: NOW, ...work }));
	return dashboardPage({ now: NOW, isBridgeUsed: true, hasFolder: true, list, leftOut });
}

const CLAUDE_CODE = { name: 'Claude Code', client: 'claude-code', session: 'local_1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed' };
const OPENCODE = { name: 'OpenCode', client: 'opencode', session: 'ses_d2f4a1' };
const CODEX = { name: 'Codex', client: 'codex-mcp-client', session: '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed' };

const report = (minutes: number, text: string) => ({ text, told: minutesAgo(minutes) });

/** Every part of the page is in use. */
export const EXAMPLES: WorkOf[] = [
	{
		name: 'Export to PDF', number: '1', section: 'you', harness: CLAUDE_CODE, folder: 'C:\\Git\\Shop', pr: 31, prAddress: 'https://github.com/a/b/pull/31',
		started: minutesAgo(290), waitingSince: minutesAgo(25), activity: minutesAgo(25),
		questions: { file: 'C:/Git/Shop/.doc/Shop-dialogue.md', is: 'waiting', round: 4, topic: 'the page size and the margins' },
		stage: { text: 'Phase 3, implementation', told: minutesAgo(70) }, estimate: { is: 'afterAnswers', minutes: 40 },
		tasks: { file: 'C:/Git/Shop/todo.md', count: { ticked: 7, all: 14, next: { title: '8. The data of the page', line: 30 } } },
		reports: [report(70, 'Task 5 is done, 41 tests are green'), report(52, 'Task 6 is done'), report(40, 'Task 7: the folder opens in the file manager'), report(28, 'Task 7 is done, all tests are green')],
	},
	{
		name: 'Opening book', project: 'Chess', number: '2', section: 'you', isOpened: false, harness: CODEX, folder: 'C:\\Git\\Chess',
		started: minutesAgo(200), waitingSince: minutesAgo(130), activity: minutesAgo(130),
		questions: { file: 'C:/Git/Chess/Chess-dialogue-2.md', is: 'elsewhere', task: 'WAITING FOR YOU ELSEWHERE: the terminal. One task: start the trial' },
		stage: { text: 'Trial of the engine', told: minutesAgo(140) },
	},
	{
		name: 'Icons', number: '3', harness: OPENCODE, folder: 'C:\\Git\\Shop', pr: 30, prAddress: 'https://github.com/a/b/pull/30',
		started: minutesAgo(175), activity: minutesAgo(3), questions: { file: 'C:/Git/Shop/.doc/Shop-dialogue-3.md', is: 'read' },
		stage: { text: 'Phase 4, review', told: minutesAgo(31) }, estimate: { is: 'end', at: NOW + 50 * 60_000 },
		tasks: { file: 'C:/Git/Shop/icons.md', count: { ticked: 9, all: 11, next: { title: '10. Draw the icons for the dark theme', line: 44 } } },
		reports: [report(30, 'The review has begun'), report(14, 'Two findings are fixed'), report(3, 'The third finding needs a new test')],
	},
	{
		name: 'Faster search', project: 'Library', isOpened: false, harness: CLAUDE_CODE, folder: 'C:\\Git\\Library', pr: 112,
		started: minutesAgo(1600), activity: minutesAgo(19), stage: { text: 'Measuring', told: minutesAgo(95) },
		estimate: { is: 'end', at: minutesAgo(10) }, reports: [report(19, 'The index is built, the long run goes on')],
	},
	{ name: 'Login page', project: 'Website', section: 'stopped', activity: minutesAgo(60 * 24 * 9) },
	{ name: 'Translation', project: 'Library', section: 'stopped', activity: minutesAgo(60 * 24 * 12) },
];
